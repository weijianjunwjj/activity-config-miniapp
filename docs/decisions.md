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

## 决策原文 (SPEC §10.1) — 护栏门禁

- **护栏停在检测层（半门禁）** — 是什么：AI 护栏只落检测层（`arch-lint` 可跑、能抓违规、违规 exit 1），未落强制层（无 git hook、无 CI 自动触发）；触发靠 CC 工作流规程（见 `ai-collab-rules.md`）+ 人工，非机械拦截。为什么：强制层（husky 本地 hook / GitHub Actions）要么新增依赖、要么从零搭 CI 基建，属架构性决策点，按项目硬约束须停下交用户定，不在护栏 MVP 范围内；且本项目提交结构（用户拍板 + CC 主施工 + Codex 二审）下"改完跑 lint"已可由工作流规程覆盖，强制层边际收益偏低。牺牲了：lint 不会在 commit/push 时自动拦截，违规可被绕过——现状只要不跑 lint 即可绕，即便日后加 pre-commit hook 也能用 `--no-verify` 跳过；换取零新增依赖、不改工程结构、不踩架构决策红线，升全门禁路径（pre-commit 快反馈 / CI 主干强制）留作独立决策、与护栏 MVP 解耦。
