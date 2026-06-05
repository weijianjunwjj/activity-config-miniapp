# Claude Code 工作指引

本项目的完整规格在 `SPEC.md`。每次开始新任务前请：

1. 检查 `SPEC.md` 第十二部分（硬约束）
2. 检查 `docs/decisions.md` 当前已有决策
3. 检查 `docs/spike-uniapp.md` Spike 状态

任何带决策性质的实现，必须在同一 commit 内同步更新 `docs/decisions.md`。
不允许"先实现，后补文档"。

施工前另读 `docs/ai-collab-rules.md`（8 条项目红线）；可跑 `npm run lint:arch` 自检。

遇到灰色地带，按下方「AI 协作规则」的置信度阈值与暂停清单处理：能本地判断的别往用户身上抛，低置信度的别硬拍。

## AI 协作规则(v0.2-alpha 封版后)

适用范围:你是 Claude Code。无论入口是 Desktop Code、VSCode 插件,还是终端 `claude`,都按同一套项目规则执行——不存在"另一个 CC",不要把判断推给别的入口或别的 AI。

### 决策权

- 小型 / 中型技术决策:基于当前代码上下文**直接拍板**,但必须把结论写入 `docs/decisions.md`(同 commit,不允许后补)。
- **不要在 Claude Code / claude.ai / ChatGPT 之间来回传话。** 能在本地仓库内判断和记录的,就在本地完成。

### 必须暂停并请求用户确认

- 改变公开 API 或 schema 契约
- 改变埋点口径、统计口径、漏斗定义
- 引入新依赖或改变包结构
- 大面积重构、重命名、移动目录
- 删除文件或改变数据结构
- 对方案置信度低于 80%

### 重大架构争议

不要反复抛零碎问题。一次性输出**决策简报**:背景 / 当前代码现状 / 冲突点 / A·B·C 方案 / 推荐方案 / 风险 / 需要用户确认的问题。让用户一次定。

### 文档落点

- 长期项目规则、禁止事项、架构边界 → 本文件 `CLAUDE.md`(别只留在聊天上下文里)。
- 决策结论 → `docs/decisions.md`。
- 阶段性任务收尾 → `docs/handoff.md`,写清:当前状态、已完成、未完成、风险点,供不同会话接力。

### 仍然有效的边界

- D-4 keyed instance / 并发多实例:继续 deferred,不偷偷做。
- 不引入 initWithRoute,不重开 Step 1-5,不重设计 SPEC。
- 新会话先读:SPEC.md、docs/handoff.md、docs/spike-uniapp.md、docs/decisions.md。