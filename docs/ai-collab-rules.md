# AI 协作红线

8 条项目级红线。**只列本项目的红线，不写通用方法论。**
每条标 provenance（来源：SPEC 条款 / 团队约定 + 证据）。撞到红线即停，按对应条款同步处理。

部分红线由 `scripts/arch-lint.mjs` 落为本地 lint guard——见文末「门禁现状」。

---

1. **schemaHash 禁止直接拿 `JSON.stringify` 喂 hash，必须经 `stableStringify`。**
   provenance: SPEC §3.3 / §20-3。证据：`schema-hash.ts` 用 `stableStringify`
   规范化（fields 原序 / field 内键字典序 / options 原序 / 空值省略）后才 `createHash`。
   裸 `JSON.stringify` 受键顺序影响会让同语义 schema 产生不同 hash，分组失效。
   → lint guard **P0** 强制（扫 `server/src`，匹配 `.update(JSON.stringify`，白名单 schema-hash.ts）。

2. **miniapp 所有请求只走 `utils/request.ts`，业务层禁止直连 `uni.request`。**
   provenance: 团队约定。证据：`uni.request` 单点收口在 `miniapp/src/utils/request.ts:18`，
   `track.ts` 也经 `request()` 上报。单点收口才能统一 baseURL / 错误处理 / 埋点。
   → lint guard **P1-b** 强制（扫 `miniapp/src`，匹配 `uni.request`，白名单 request.ts）。

3. **报名记录只按 `fieldsSnapshotJson` 渲染，绝不按活动当前 schema。**
   provenance: SPEC §3.2 / §6-3 / §8.1。snapshot 是报名那一刻冻结的字段定义，
   历史数据语义不随 schema 变化漂移；用当前 `fieldsJson` 渲染历史记录会语义错位。

4. **服务端二次校验不可跳过。**
   provenance: SPEC §5.5 原文「不允许跳过」。证据：`application.service.ts` 从
   `activity.fieldsJson` 解析当前 fields 跑 `validateFormData`，绝不信前端传的 schema。

5. **`view` / `click_apply` 埋点只在 index 页打，apply 页不打 `view`。**
   provenance: SPEC §8.2 / §9。证据：`miniapp/src/page-scope-uniapp/lifecycle.ts:112-114`
   现有裁定注释——apply `enter()` 显式不打 `track('view')`，否则漏斗 viewUV 双计、
   clickRate 失真。SPEC §6.3 示例里的 `track('view')` 是设计稿遗留，按 §8.2 职责归属砍掉。
   → lint guard **P1-c** 强制（扫 apply/** + page-scope-uniapp/**，剥注释后匹配）。

6. **reason 只能用低基数稳定码，不得用动态文案。**
   provenance: 见 `docs/schema.md §4`。reason 喂漏斗分组（§4.2），嵌入字段值/可变字符串
   会炸开基数、污染分组。三位置的带/不带 reason 行为以 schema.md §4 矩阵为准。

7. **apply 生命周期由 adapter 托管，不手写 `onLoad` / `onShow` / `onHide` / `onUnload`。**
   provenance: SPEC §6.4 / §20-6。page-scope adapter 通过 manual lifecycle 驱动
   `$init/$enter/$leave/$destroy`，业务层手写原生生命周期会与 adapter 抢生命周期、破坏 scope 契约。

8. **决策性改动必须同 commit 更新 `docs/decisions.md`。**
   provenance: SPEC §20-12。不允许"先实现，后补文档"。动公共 API / 状态机 / registry 契约 /
   新增抽象层 / 重命名核心概念属决策点，停下问用户，不自行扩张。

---

## 门禁现状

`scripts/arch-lint.mjs` 已落地三个 guard（P0 / P1-b / P1-c）。

- 本地可跑：`npm run lint:arch`（根 `package.json` 提供脚本）。
- **现状是半门禁**：无 git hook、未接 CI，靠人工/约定在提交前跑。CI 接入待定。

## arch-lint 工作流规程（何时跑 / 红了怎么办）

- 凡改动 `server/src/` 或 `miniapp/src/`，施工完成后**必须**跑 `npm run lint:arch`，并贴出结果。
- **红了（exit 1）**：停下，不 commit，报告违规，修完再跑。
- **绿了（exit 0）**：方可进入提交流程。
- 定位：这是把检测层接入 CC 施工规程的**约束**，不是 git hook / CI 级机械强制——
  触发靠规程 + 人工，违规理论上仍可绕过。为何停在此层级见 `docs/decisions.md` 对应「半门禁」决策条。

## 提交规约（commit message）

- **语言统一中文**：今后所有 commit message 一律中文（与仓库既有中文 conventional 风格一致）。
- **格式沿用 conventional 前缀**：`feat` / `fix` / `chore` / `docs` / `test` 等，带 scope，如 `feat(server):`、`docs(spike):`。
- **指令给英文也转中文**：即便上游指令给出英文 message 字面量，CC 也应转写为等义的中文 conventional message，不照搬英文。message 语言以本规约为准，不以单次指令的字面给法为准。
- 不要求改写既往 commit；既往中英混杂作为历史保留，本规约只约束今后。
