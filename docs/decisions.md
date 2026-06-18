# Decision Log

## [0.2.0-alpha.1] - 2026-05-28

### Decided

- Registry disposed-reuse is fixed with a two-layer defense: `definePageScope`
  rebuilds when a cached scope is already disposed, and `$destroy` self-evicts
  only when `registry.get(id) === scope`. Commit: `44c2bf2`.
- The disposed-reuse change is classified as a bugfix, not a breaking change:
  active cached scopes are still reused as before, while dead scopes are no
  longer returned. Commit: `44c2bf2`.
- The uni-app adapter path is locked to manual lifecycle plus context getter:
  `lifecycle: 'manual'` lets the adapter drive `$init/$enter/$leave/$destroy`,
  and `options.context` / `$getContext()` carries route query lazily. Commits:
  `4b11330`, `9544e31`.

### Deferred

- D-4 keyed instance / concurrent same-id scopes remains deferred. The
  disposed-reuse fix does not implement routeSignature-based rebuild for active
  same-id scopes. Commit context: `44c2bf2`.

## 决策原文 (SPEC §10.1) — Step 1

1. **为什么报名数据绑定 schema 快照** — schema 会变，历史数据语义必须冻结。直接引用当前 schema 会让字段被改/删后失去解释能力。牺牲存储换取语义稳定。

2. **为什么用 schemaHash 而不是 schemaVersion** — 版本号需要维护"何时自增"规则，hash 天然是 schema identity。零维护成本。需要回滚再升级到版本号。

3. **为什么 draft 活动返回 404 而 offline 返回数据** — draft 是未发布草稿，外部不应感知存在；offline 是已结束活动，C 端需要展示"已结束"状态。语义不同，处理不同。

10. **为什么 schemaHash 需要 canonical stringify** — `JSON.stringify` 输出受键顺序影响。同一份语义 schema 因书写顺序不同会产生不同 hash，导致分组聚合失效。stable stringify 是 hash 稳定性的底线。

## 决策原文 (SPEC §10.1) — Step 3

- **offline apply 拒收 + reason 分两层** — 是什么：offline 活动 public GET 仍返数据供 C 端展示"已结束"，但 apply 提交被拒回 400 `activity_offline`；reason 分两层——字段校验层（`missing_required`/`invalid_type`/`invalid_option`）与状态准入层（`activity_offline`），apply 400 body 带 reason，track `submit_failed` 400 body 故意不带 reason。为什么："查看一个已结束活动"和"向它报名"是两个不同业务动作，准入边界不同；两层 reason 隔离是为保护 Step 9 漏斗 `failureReasons` 分组源不被状态准入码与动态文案污染。牺牲了：apply 与 track 两条链路对 400 reason 的处理不对称（一带一不带），调用方需各自记住，换取漏斗分组干净。

## 协作模型变更 — 2026-06-05

- **决策权从"claude.ai 主导架构"改为"CC 本地拍板 + 文档闭环"** — 是什么:封版后原分工(claude.ai 主导架构/决策,CC 主线施工)在实操中产生死循环——CC 遇决策点抛给用户,用户转给读不到代码的 claude.ai,claude.ai 因缺现场信息反问,用户再回 CC 取信息,往返多轮,用户沦为人肉传话筒。现改为:CC(无论 Desktop/VSCode/终端入口,同一套规则)对**小型/中型技术决策直接拍板并写入本文件**;仅以下情况暂停问用户——改公开 API / schema 契约、改埋点/统计/漏斗口径、引新依赖或改包结构、大面积重构/重命名/移动目录、删文件或改数据结构、置信度 <80%;重大架构争议改为**一次性决策简报**(背景/现状/冲突点/A·B·C/推荐/风险/待确认),不再零碎往返。为什么:消除跨 AI 人肉传话的往返成本,把能在本地仓库判断和记录的决策就地闭环。牺牲了:claude.ai 不再是架构唯一裁决者,CC 自主权扩大,代价是 CC 必须靠 `decisions.md`/`handoff.md` 严格留痕来保证可审计与可接力。规则原文落在 `CLAUDE.md` 「AI 协作规则」节。

## 决策 — 云部署后置 — 2026-06-08

- **云部署后置，不是当前主线** — 是什么：本轮起明确把云部署排到最后。当前主线是三件事——稳定 schema-driven 主链路（活动字段配置 → 服务端校验 → 小程序渲染 → reason 追踪 → schemaHash 稳定性）、AI 协作约束（`CLAUDE.md` / `AGENTS.md` / `ai/skills`）、测试与架构护栏（server 核心 spec + `npm run lint:arch`）。云部署只属于**最后的作品展示层**，等核心架构稳定后再做一个轻量 demo（在线预览或录屏兜底）。为什么：域名、HTTPS、服务器、CI/CD、数据库迁移这些部署工作每一项都能把项目拖进运维泥潭，且对"证明这是一套可治理的工程系统"几乎没有边际价值——治理感来自 schema 契约、reason 口径、护栏与测试，不来自部署管线。本轮**不做**域名、HTTPS、服务器、CI/CD、数据库迁移等任何部署工作；`docs/deployment-plan.md` 等真要写时也只写预案、不执行。牺牲了：项目暂时没有公网可点的在线地址，演示依赖本地一键启动 + 录屏，换取主线不被运维成本稀释。

## 决策 — AI Skills 优先级 — 2026-06-08

- **Skills 不铺满，第一优先级只做 `activity-add-field`** — 是什么：AI 协作层的 Skill 采取"单点打透"策略，不追求一次性铺满一堆 Skill。第一个、也是本阶段唯一一个落地的 Skill 是 `activity-add-field`（新增活动配置字段）。为什么：新增一个活动字段最能代表 schema-driven 系统的核心复杂度——一次字段变更必须**贯穿** server schema/types、校验逻辑、小程序 renderer 映射、测试与文档，任何一环漏改都会让契约漂移。把这条链路固化成 Skill，等于把"功能"升级成"功能生产线"，是最能体现 AI 可治理协作的样板。admin 端目前是**已设计未实现**（SPEC §4.1 / §6.2 / §8.1 + Step 6/7/8/10 已规划 admin 列表/编辑/报名/漏斗四页，但仓库内尚无 `admin/` 目录），因此本 Skill 只保留 **admin TODO 钩子**，不创建 admin 页面、不实现 admin form。Skill 放在 Claude Code 官方项目级目录 `.claude/skills/activity-add-field/SKILL.md`，作为项目级 AI 协作资产提交到 GitHub（面试官可见）。`.gitignore` 由整体忽略 `.claude/` 改为白名单：`.claude/*` 默认忽略，仅放开 `.claude/skills/**`，并明确保留忽略 `.claude/settings.local.json` 等本地个人配置，既能提交 Skill 又不泄露本地设置。牺牲了：暂时只有一个 Skill、覆盖面窄，换取这一条链路被完整钉死、可作为后续 Skill 的模板。

## 决策原文 (SPEC §10.1) — Step 9 漏斗聚合接口

- **UV 用 Prisma groupBy 而非 $queryRaw / JS 全量聚合** — 是什么：`countUV` 对每个 eventType 做 `groupBy({ by: ['mockUserId'], where: { activityId, eventType } })`，分组数即去重 UV，去重维度严格只有 mockUserId（§4.2/§20.4）。为什么：groupBy 走 `@@index([activityId, eventType, mockUserId])`（schema 既有索引意图），把去重键以 where + by 显式钉死，比 `$queryRaw` 可移植、比 JS 全量拉行省内存，且天然可 mock 单测。牺牲了：4 个 eventType = 4 次查询（非单条 SQL），demo 量级无虞，高并发再议。

- **funnel 落 track 模块，但路由挂 admin/activities** — 是什么：`FunnelService`/`FunnelController` 放 `src/track/`，controller 用 `@Controller('admin/activities')` + `@Get(':id/funnel')`。为什么：聚合源是 track_events，service 与数据同域；路由属 admin 活动资源族（§4.1），与 ActivityController 同前缀不冲突（`:id` 与 `:id/funnel` 深度不同）。牺牲了：admin 活动子资源（funnel/applications/tracks）按数据域分散在不同模块，而非集中一处。

- **活动不存在 → 404；失败原因按事件计数（非 UV 去重）** — 是什么：getFunnel 先查活动，不存在抛 404（对齐 `getForAdmin`）；`failureReasons` 按 submit_failed 事件行计数分组取 Top5，count 相同按 reason 字典序，且读侧对 payloadJson 做防御性解析（null/非法 JSON/空 reason 跳过）。为什么：admin 接口 not-found 语义需统一；§4.2 失败分布原文是"按 reason 分组 count"（事件计数，UV 去重键只约束四个 UV 数字）；track service 虽已把关写入，漏斗读侧仍设二道防线防脏数据进分组。牺牲了：reason 计数口径（按事件）与 UV 口径（按用户去重）不一致，需在文档/前端明示，避免误读为"失败人数"。

- **转化率不在服务端四舍五入** — 是什么：clickRate/submitRate/failRate 返回原始浮点（分母 `Math.max(_,1)` 防 0 除），不 round。为什么：SPEC §4.2 只定义 0–1 数值未规定精度，格式化是展示层职责，服务端保留全精度更通用。牺牲了：前端须自行格式化百分比，不同消费方可能呈现不同小数位。

## 决策原文 (SPEC §10.1) — admin 模块起步（Step 6/7 脚手架）

- **admin 作为第三个独立子工程，非 monorepo** — 是什么：`admin/` 与 `server/`、`miniapp/` 平行，自带 package.json / node_modules / tsconfig，根包仍只承载 arch-lint，不声明 workspaces。为什么：沿用项目既定结构（三端独立、不抽 shared、类型各自维护），保持一致心智，避免引入 workspace 提升管理复杂度。牺牲了：三端公共类型需手动同步（§20.13 已是硬约束），无依赖提升、装三次依赖。

- **第一刀 = 脚手架 + 活动列表页（list 先于 edit）** — 是什么：admin 首个增量落地 Vite+Vue3+TS 骨架 + router + axios 客户端 + Element Plus 接线 + activity-list 只读页（普通 composable，§6.1）；edit/applications/funnel 页随后续增量补。为什么：SPEC §9 的 6→7 顺序非硬约束（§20 只锁 step5 子序），新项目宜先用最简的只读页打通「能跑+api 层+路由+真实页」，把 scope-heavy 的 edit 页风险后置。牺牲了：偏离 SPEC §9 列出的 6→7 文字顺序（语义不变，仅 admin 内部先后调整）。

- **vue-page-scope 推迟到首个 scope 页（edit）增量再 npm link** — 是什么：本增量 list 页是普通 composable、不用 page-scope，故 admin/package.json 暂不声明 vue-page-scope；待 edit 页（首个 scope 页）落地时再随它 npm link → `D:/VSCode/vue-page-scope`（沿用 miniapp 做法）。为什么：让依赖与首次实际使用对齐，避免现在挂个未用的 link 依赖徒增 install 不可复现风险。牺牲了：库接入推迟一刀，edit 增量需同时处理 link + scope 接入。

- **vite.config.ts 提前埋 `resolve.dedupe: ['vue']`** — 是什么：脚手架阶段即在 admin vite 配置加 `dedupe: ['vue']`，强制全仓只解析一份 vue。为什么：后续 vue-page-scope 经 npm link（symlink）接入时，库可能解析到自带的 vue 副本，造成双 Vue 实例 → reactivity/inject 跨实例失效；护栏提前就位，edit 增量接 scope 时无需再动配置、也避免到时才踩坑。牺牲了：无（纯防御配置，对当前不依赖 link 的列表页零影响）。

- **Element Plus 全量注册 + dev /api 走 vite proxy** — 是什么：`main.ts` 中 `app.use(ElementPlus)` 全量注册（不上 on-demand 按需插件）；dev 下 `/api` 经 vite proxy 转发到 NestJS（全局前缀 'api'、端口 3000），不重写路径。为什么：demo 量级全量注册零配置、最省心；proxy 避免本地跨域且与生产同源路径一致。牺牲了：首屏 bundle 偏大（element-plus 全量，gzip 后约 340KB），on-demand 优化留待需要时再做。

- **arch-lint 仍排除 admin 段（沿用现状）** — 是什么：`scripts/arch-lint.mjs` 的 `EXCLUDED_SEGMENTS` 仍含 `admin`，本增量不把 admin 纳入架构红线检查。为什么：admin 红线规则（page-scope 接入范围、禁止扩张 scope 等）应在 admin 业务页成形后再设计，提前纳入会对纯脚手架空跑。牺牲了：admin 代码暂不受 arch-lint 覆盖，纳入与否列为后续独立决策。

## 决策原文 (SPEC §10.1) — Step 8 报名记录列表接口契约

- **`GET /admin/activities/:id/applications` envelope 带 currentSchemaHash，server 解析为对象** — 是什么：响应 `{ total, limit, offset, currentSchemaHash, items[] }`；每条 item 含 `formData`/`fieldsSnapshot`（server 解析自 JSON，snapshot 保留原序）/`schemaHash`/`mockUserId`/`createdAt`；`currentSchemaHash` 是活动当前 fieldsJson 的 canonical hash；分页 `limit`(默认50,≤200)/`offset`(默认0)；活动不存在 → 404。为什么：schemaHash 只能 server 算（§20.3/决策#10），把当前 hash 放进 envelope 让 client 标「当前/历史 schema」只做字符串比对、且省一次活动详情请求；解析为对象与活动列表接口风格一致；分组本身交 client scope（§6.2），server 只给扁平记录 + 当前 hash。牺牲了：applications 读接口与 schema-hash 逻辑耦合（每次列表要算一次当前活动 hash），换取 client 端零 hash 逻辑、不重复 canonical 规则。

## 决策原文 (SPEC §10.1) — Step 10 余项 tracks 流水接口契约（Codex 二审）

- **`GET /admin/activities/:id/tracks` 契约对齐 applications + 三处二审细化** — 是什么：响应 `{ total, limit, offset, items[] }`，每条 `{ id, mockUserId, eventType, payload: Record|null, createdAt: ISO }`；`orderBy: [{createdAt:desc},{id:desc}]`；payload 防御解析（NULL/非法 JSON/数组/非对象 → null）；分页默认 50/0、limit≤200、活动不存在 404；不做 eventType 筛选。为什么：与 applications 列表接口同构、保持一致心智；本契约经 **Codex 二审通过（带细化）**，补锁三点——①createdAt 加 id 稳定 tiebreak 防 offset 分页同时间记录重漏，②payload 防御解析防单条坏数据致 500（与 funnel 一致），③返回类型写全（eventType: TrackEventType、payload 可空、createdAt ISO）。牺牲了：与 applications 几乎重复一套读接口结构（未抽公共分页/解析层），换取 track / application 两域解耦、各自独立演进。admin 侧流水作 funnel tab、复用 useFunnelScope（独立 events 状态，不与 30s 刷新阻塞）、不新增 scope（§20.7）。

## 决策原文 (SPEC §10.1) — 护栏门禁

- **护栏停在检测层（半门禁）** — 是什么：AI 护栏只落检测层（`arch-lint` 可跑、能抓违规、违规 exit 1），未落强制层（无 git hook、无 CI 自动触发）；触发靠 CC 工作流规程（见 `ai-collab-rules.md`）+ 人工，非机械拦截。为什么：强制层（husky 本地 hook / GitHub Actions）要么新增依赖、要么从零搭 CI 基建，属架构性决策点，按项目硬约束须停下交用户定，不在护栏 MVP 范围内；且本项目提交结构（用户拍板 + CC 主施工 + Codex 二审）下"改完跑 lint"已可由工作流规程覆盖，强制层边际收益偏低。牺牲了：lint 不会在 commit/push 时自动拦截，违规可被绕过——现状只要不跑 lint 即可绕，即便日后加 pre-commit hook 也能用 `--no-verify` 跳过；换取零新增依赖、不改工程结构、不踩架构决策红线，升全门禁路径（pre-commit 快反馈 / CI 主干强制）留作独立决策、与护栏 MVP 解耦。

## 决策 — v0.1.1 admin 全局设计系统（高质感展示补丁）— 2026-06-17

- **底色选浅科技灰而非暗色渐变** — 是什么：admin 全局采用浅科技灰底（`--d-bg-grad: linear-gradient(180deg,#f6f8fd,#eef1f8)`），顶栏/Hero 用深色（`#161a2e` / `--d-hero` 深紫渐变）形成对比，而非整站暗色。为什么：Element Plus 是亮色默认主题，数据表格/输入框在浅灰底可读性最佳（Linear/Vercel/Stripe 控制台均走亮色 + 局部深色），整站暗色需大面积覆盖 EP dark-theme 变量，对 table/input/tag 风险高、维护成本大。牺牲了：暗色「大屏炫酷感」，换取低风险、表格可读、与 EP 默认主题不打架。

- **设计令牌集中在 `admin/src/styles/dashboard.css`，main.ts 在 EP css 之后引入** — 是什么：单文件承载三类内容——①设计令牌 `--d-*`（底色/表面/边框/文本/强调色/圆角/阴影/Hero 渐变/等宽字体栈 `--d-mono`）；②Element Plus 变量覆盖 `--el-*`（primary `#4f6ef7`、圆角、字号、文本/边框色、`.el-table`/`.el-tag` 局部覆盖）；③工具类（`.page-wrap`/`.dashboard-card`+`__head`(.bar)+`__body`/`.ph` Hero+`__eyebrow`/`__title`/`__desc`/`__actions`/`.statpanel`+`__bar`+`__dot`/`.mono`）。引入顺序须在 `element-plus/dist/index.css` 之后，确保覆盖生效。为什么：令牌 + EP 覆盖 + 工具类集中一处＝单一信源，各页只引用类名/变量，改一处全局生效，避免每页散落硬编码色值。牺牲了：全局样式耦合于一个文件（非 scoped），但换取跨页一致性与可维护性，符合「设计系统」初衷。

- **七点升级全部走类名/令牌，不改数据模型/接口/scope** — 是什么：①全局浅灰底；②各页顶部统一 `.ph` Hero（eyebrow 等宽小标 + 标题 + 描述 + 操作区）；③`el-card` 改造为 `.dashboard-card`（带 `.bar` 强调条的 head + body）；④tag/button/input/table 统一走 `--el-*` 变量；⑤schemaHash / field key 用 `--d-mono` 等宽字体（`.mono`/`.cc-mono`/`.grp__hash`/`.fchip__key`）；⑥编辑页右侧摘要做成「系统状态面板」`.statpanel`（深色标题条 + 绿点 + 状态行）；⑦报名记录页做成数据产品感（schema 分组卡 `.grp` + 字段 chip + 与当前版本 diff chip），漏斗页 KPI 数字卡 `.kpi`（顶部强调条 + 等宽大数字）+ `.dashboard-card` 图表/失败原因。为什么：纯展示层升级，§20 硬约束、接口契约、scope 行为零改动，只动模板 class 与样式，风险可控、可随时回退。牺牲了：无（不触碰任何契约/数据/红线）。边界：未引入拖拽装修、复杂权限、多租户、预览模式、图片上传、ECharts/大屏、插件系统、schema 编辑器/校验器注册表、登录系统等（用户明确禁止项）。
