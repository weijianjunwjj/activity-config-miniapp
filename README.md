# Activity Config Miniapp

> 一个面向运营活动的 **schema-driven（配置驱动）** 活动页系统。重点不在堆功能，而在验证：
> 活动字段配置、服务端校验、小程序渲染、reason 追踪、schemaHash 稳定性与 AI 协作约束，
> 如何**形成一条可治理的链路**。

本 README 以中文为主，保留必要英文技术词并附中文解释，目标是让中文读者快速看懂项目价值。

---

## 1. 一句话定位

Activity Config Miniapp 是一个面向运营活动的 schema-driven 配置系统，重点验证活动字段配置、服务端校验、小程序渲染、reason 追踪、schemaHash 稳定性与 AI 协作约束如何形成一条可治理链路。

## 2. 解决什么问题

活动页是典型的「高频变化、低代码复杂度、强运营驱动」场景：运营今天加一个字段、明天改一个选项。
如果每次都改代码，前端就被运营节奏拖死。

配置驱动的本质，是把"变化的部分"从代码里抽到 **schema（数据契约）** 里——运营自助配置，前端只维护渲染引擎。
这套系统要回答的真问题是：**当 schema 频繁变化时，如何保证数据语义不漂移、历史数据可解释、统计口径稳定、协作不失控。**

## 3. 当前实现状态

| 模块 | 状态 | 说明 |
|---|---|---|
| `server/`（NestJS） | ✅ 接口面完整 | 活动 CRUD、apply（snapshot + schemaHash）、track、funnel 聚合、applications 列表，核心测试已覆盖 |
| `miniapp/`（uni-app） | ✅ 动态渲染已落地 | DynamicForm 按字段 type 分发到各 renderer，apply 报名链路打通，apply 页接入 vue-page-scope |
| `spike/`（vue-page-scope） | ✅ Spike 通过 | 自研页面级状态容器在 Vue3 / uni-app 双运行时的适用性验证，结论 Pass |
| `admin/`（运营后台 Vue3） | ✅ 四页已实现 | 活动列表 / 编辑 / 报名记录 / 漏斗；其中编辑·报名记录·漏斗三页接入自研 vue-page-scope，范式见 [`docs/admin-scope.md`](docs/admin-scope.md) |
| 云部署 | ⏳ **后置** | 见第 13 节，本阶段不做 |

## 4. 工程结构（重要：不是 monorepo）

```
activity-config-miniapp/
├── package.json        ← 极简轻根包，仅承载 arch-lint 脚本，不声明 workspaces、不加 deps
├── server/             ← 独立 npm 包（NestJS + Prisma）
├── admin/              ← 独立 npm 包（Vue3 + Vite + Element Plus，运营后台四页）
├── miniapp/            ← 独立 npm 包（uni-app + Vite）
├── spike/              ← vue-page-scope 验证目录
├── .claude/skills/     ← 项目级 AI Skill（提交到 GitHub，面试官可见）
├── scripts/arch-lint.mjs
├── docs/               ← schema 契约、决策日志、协作红线
├── SPEC.md             ← 唯一规格信源
├── CLAUDE.md / AGENTS.md
```

- **root package 是极简轻根包**，不是 pnpm monorepo。它只承载项目级工具脚本（arch-lint），不声明 workspaces、不加任何依赖。
- `server/`、`admin/`、`miniapp/` 是**各自独立的 npm 包**，各自 `package.json`、各自 `node_modules`，三端类型独立维护（不抽 shared，协议见 `docs/schema.md`）。
- **命令一律用 `npm`，不要用 `pnpm`。**
- `admin/` 经本地 npm link / junction 接入自研 `vue-page-scope`（不写进 package.json，与 miniapp 一致）；换机需重建链接，详见 `docs/handoff.md`。

## 5. schema-driven 主链路

```
后台配置（admin 活动编辑页）
  → server 落库 + 二次校验（fieldsJson / schemaHash）
  → 小程序拉取 schema 动态渲染（DynamicForm + renderers）
  → 用户报名（apply，按 fieldsSnapshotJson 冻结快照）
  → 数据回流 + 行为埋点（track）
  → 后台回看：报名记录（按 snapshot 分组）+ 漏斗统计（funnel，failureReasons 分组）
```

```mermaid
flowchart LR
  subgraph admin["admin 运营后台 (Vue3 + Element Plus)"]
    A1["活动列表"]
    A2["活动编辑<br/>useActivityEditScope"]
    A3["报名记录<br/>useApplicationsScope"]
    A4["漏斗分析<br/>useFunnelScope"]
  end
  subgraph server["server (NestJS + Prisma + SQLite)"]
    direction TB
    S["活动 CRUD · apply(+snapshot+hash)<br/>track · funnel · applications"]
    DB[("SQLite")]
    S --- DB
  end
  subgraph miniapp["miniapp (uni-app)"]
    M1["活动首页"]
    M2["DynamicForm 报名<br/>useApplyScope"]
  end

  A2 -- "配置 schema" --> S
  S -- "GET 活动 schema" --> M1 --> M2
  M2 -- "apply / track" --> S
  S -- "报名(按 snapshot 分组)" --> A3
  S -- "漏斗(UV 去重 + 转化率)" --> A4
```

代码真源是 `server/src/common/activity-schema.types.ts`；契约锚点文档是 [`docs/schema.md`](docs/schema.md)
（定位为"契约锚点，不是凌驾代码的圣经"）。

### 小程序端（schema 动态渲染）

C 端按拉取的 schema 动态渲染，无硬编码表单——同一套 `DynamicForm` 按字段 `type` 分发到各 renderer。

<p>
  <img src="docs/images/miniapp-index.png" alt="小程序活动首页" width="300" />
  <img src="docs/images/miniapp-apply-form.png" alt="小程序 DynamicForm 报名表单" width="300" />
</p>

> 左：活动首页，展示后台配置出的标题、状态、报名信息摘要与按钮文案。右：报名表单，姓名 / 手机号 / 城市 / 备注 四类字段由 input / phone / select / textarea 四个 renderer 动态渲染。

## 6. 设计价值：schemaHash / reason / validation / tracking

这几块是项目"数据治理味儿"最浓的部分（详见 [`docs/schema.md`](docs/schema.md)）：

- **schemaHash** — schema 的稳定身份指纹。用 `stableStringify`（canonical 四要素：fields 原序、字段内键字典序、options 原序、省略 undefined）算 sha256 取前 16 位。**禁止裸 `JSON.stringify` 喂 hash**，否则书写顺序不同会产生不同 hash、导致分组聚合失效。报名记录按 schemaHash 分组，schema 变了历史数据也不串味。
- **reason（低基数稳定枚举）** — 刻意分两层且口径不统一：字段校验层 `missing_required` / `invalid_type` / `invalid_option`，状态准入层 `activity_offline`。`apply 400 body` 带 reason，`track submit_failed` payload 带 reason（喂漏斗分组），但 `track 400 body` **故意不带** reason——避免污染漏斗分组源。这种"不对称是设计而非疏漏"的取舍有完整记录。
- **validation（服务端二次校验）** — schema 不仅前端用来渲染，server 端会用**当前 schema** 二次校验提交值，校验失败返回对应 reason + fieldKey。
- **tracking（埋点 / 漏斗）** — view 不在 `enter()` 双计、apply 页不重复打点，护栏强制约束。

## 7. arch-lint 最小护栏

不造 ESLint 宇宙，只做 3 条硬规则（[`scripts/arch-lint.mjs`](scripts/arch-lint.mjs)，纯 Node 无依赖）：

- **P0** — `server/src` 禁止裸 `JSON.stringify` 喂 hash（白名单 `schema-hash.ts`）。
- **P1-b** — `miniapp/src` 业务层禁直连 `uni.request`（白名单 `request.ts`）。
- **P1-c** — apply / page-scope 禁打 `track('view')` / `click_apply`。

运行：

```bash
npm run lint:arch
```

> 护栏目前停在**检测层**（能跑、能抓违规、违规 exit 1），未上 git hook / CI 强制层——这是刻意的半门禁决策（见 `docs/decisions.md`）。

## 8. server 核心测试覆盖

server 端核心链路已有测试（运行 `cd server; npm test`），覆盖：

- `schema-hash.spec.ts` — schemaHash 稳定性（键序不影响、字段序 / 选项序影响）。
- `schema-validator.spec.ts` — `missing_required` / `invalid_type` / `invalid_option`。
- `application.service.spec.ts` — apply 成功 / offline 拒收 / 各 reason 路径。
- `admin-applications.service.spec.ts` — 报名列表分页 / 404 / 每条 snapshot·hash 不串味 / currentSchemaHash。
- `track.service.spec.ts` — `submit_failed` 带 reason、track 400 不带 reason、view 不双计。
- `funnel.service.spec.ts` — UV 去重键、转化率防 0 除、失败原因 Top5、payload 防御性解析。
- `activity.mapper.spec.ts` — 实体映射。

## 9. AI 协作层

本项目把"让 AI 看代码"升级成"让 AI 按军规干活"：

- [`CLAUDE.md`](CLAUDE.md) — Claude Code 专用工作指引 + AI 协作规则（决策权、暂停清单、文档落点）。
- [`AGENTS.md`](AGENTS.md) — 通用 AI / Codex 协作说明（二审 + 小补丁队角色），与 CLAUDE.md 双向同步。
- [`.claude/skills/activity-add-field/SKILL.md`](.claude/skills/activity-add-field/SKILL.md) — 第一个 AI Skill：新增活动字段时，约束 AI 按固定流程贯穿 server schema、校验、小程序渲染、测试与文档，不允许绕过 schema、不允许散落硬编码。
- [`docs/ai-collab-rules.md`](docs/ai-collab-rules.md) — 8 条项目红线。

> Skill 放在 Claude Code 官方项目级目录 `.claude/skills/`，并通过 `.gitignore` 白名单提交到 GitHub（`.claude/` 其余本地配置仍忽略），既是可执行 Skill 也是公开协作资产。

## 10. admin 运营后台（已实现四页）

admin 已落地四页（独立 Vue3 + Vite + Element Plus 工程）：

- **活动列表** — 普通 composable（§6.1，不用 page-scope），列表 + 新建 / 编辑 / 报名 / 漏斗入口。
- **活动编辑** `useActivityEditScope` — 基础信息 + 字段配置（不做拖拽），新建 / 编辑合一路由，客户端 key 唯一 + select 必带 options 校验。
- **报名记录** `useApplicationsScope` — **按每条 `fieldsSnapshotJson` 渲染**、按 `schemaHash` 分组，标注「当前 / 历史 schema」，历史数据不被新 schema 串味。
- **漏斗分析** `useFunnelScope` — 四个 UV 数字 + 三转化率 + 失败原因 Top5，30s 周期刷新。

后三页是自研 `vue-page-scope` 的接入样板，接入范式（路由参数注入、防重复加载、router-view key 隔离等）见 [`docs/admin-scope.md`](docs/admin-scope.md)。漏斗页另含「埋点流水」tab（复用 `useFunnelScope`、不新增 scope），server `tracks` 接口经 Codex 二审通过后落地。

### 端到端截图导览

**1. 活动列表 · 运营入口** —— 后台总览活动状态、字段数与操作入口，活动编辑 / 报名记录 / 漏斗分析从这里进入。

![活动列表](docs/images/activity-list.webp)

**2. 活动编辑 · schema 源头** —— 字段 key / label / type / required / options 配置，是 schema-driven 链路的源头；右侧摘要面板把渲染端、路径和 snapshot 策略显式露出。

![活动编辑 - 字段配置](docs/images/activity-edit.webp)

**3. 报名记录 · schema 快照分组**（核心价值）—— 同一活动改字段后，历史报名按各自 snapshot 渲染：当前 schema 组有「邮箱」列、历史 schema 组没有，互不串味。

![报名记录 - schema 快照分组](docs/images/applications-schema-groups.webp)

**4. 漏斗分析 · 业务口径** —— UV 漏斗 + 纯 CSS 转化条 + 失败原因 Top5（数字 + 百分比，不引图表库），回答「哪里掉人」。

![漏斗分析](docs/images/funnel.webp)

**5. 埋点流水 · 原始证据** —— 漏斗页的「埋点流水」tab：事件时间线 + payload，按事件类型着色，回答「具体怎么掉」。

![埋点流水](docs/images/funnel-tracks.webp)

## 11. 本地启动

```bash
# server（NestJS）
cd server
npm install
npm run start:dev

# admin（运营后台，另开终端）
cd admin
npm install
# 首次需接入自研 vue-page-scope（本地 junction，详见 docs/handoff.md）：
#   cmd /c mklink /J admin\node_modules\vue-page-scope D:\VSCode\vue-page-scope
npm run dev               # 默认 http://localhost:5173；若端口被占用，Vite 会自动顺延

# miniapp（uni-app，另开终端）
cd miniapp
npm install
npm run dev:mp-weixin      # 产物用微信开发者工具打开 dist/dev/mp-weixin

# 架构护栏（项目根目录）
npm run lint:arch
```

## 12. 测试命令

```bash
cd server
npm test            # 跑 server 核心 spec
```

## 13. 云部署后置

云部署**不是当前主线**，本阶段不做域名、HTTPS、服务器、CI/CD、数据库迁移等工作。
它属于最后的作品展示层，等核心架构稳定后再做一个轻量在线 demo（或录屏兜底）。
详见 [`docs/decisions.md`](docs/decisions.md) 「决策 — 云部署后置」。

## 14. 演进路线：v0.1 → v0.2

**v0.1 Enhanced：主链路闭环**

- 后台配置活动 schema，服务端落库并做二次校验。
- 小程序按 schema 动态渲染活动首页与报名表单。
- 报名写入 `fieldsSnapshotJson + schemaHash`，历史数据按提交时 schema 解释。
- 行为埋点聚合为漏斗，失败原因用低基数 reason 分组。
- `vue-page-scope` 接入 admin 三个复杂页与 miniapp apply 页，uni-app spike 结论为 Pass。

**v0.1.1：展示层与可讲述性补强**

- admin 四页统一成浅灰工作台 + 深色 Hero + dashboard-card 的视觉系统。
- 报名记录页强化 schema 分组、diff chip、等宽 schemaHash，突出「历史数据不串味」。
- 漏斗页补齐埋点流水 tab，复用 `useFunnelScope`，不新增 scope。
- README 截图更新为当前 UI，按「配置 → 渲染 → 回流 → 分析」重排叙事。

**v0.2 Roadmap（记录方向，不在 v0.1 偷做）**

- schema editor registry：把 admin editor、miniapp renderer、server validator 演进成三端 contract。
- 字段拖拽排序、活动模板复用、后台预览模式。
- 报名审核流、真实微信登录、服务端幂等 `clientSubmitId`。
- page-scope keyed instance / 并发多实例、page-scope-uniapp adapter 独立发包。
- 沿 `activity-add-field` 模板沉淀更多 AI Skill，并视情况把护栏从检测层升到 git hook / CI 强制层。
- 主链路稳定后，再做轻量云部署 demo 或录屏兜底。

---

> 唯一规格信源是 [`SPEC.md`](SPEC.md)；决策日志是 [`docs/decisions.md`](docs/decisions.md)；契约锚点是 [`docs/schema.md`](docs/schema.md)。
