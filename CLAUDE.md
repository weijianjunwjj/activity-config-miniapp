# Claude Code 工作指引

本项目的完整规格在 `SPEC.md`。每次开始新任务前请：

1. 检查 `SPEC.md` 第十二部分（硬约束）
2. 检查 `docs/decisions.md` 当前已有决策
3. 检查 `docs/spike-uniapp.md` Spike 状态

任何带决策性质的实现，必须在同一 commit 内同步更新 `docs/decisions.md`。
不允许"先实现，后补文档"。

施工前另读 `docs/ai-collab-rules.md`（8 条项目红线）；可跑 `npm run lint:arch` 自检。

遇到 SPEC 中没有明确规定的灰色地带，停下来询问用户，不要自行决定。

## 接力与边界(v0.2-alpha 封版后)

- 角色:claude.ai 主导架构/决策,你(Claude Code)主线施工,Codex/GPT 二审+小补丁。
- 架构性改动 = 决策点,停下问用户,不自己拍:动公共 API、状态机、registry 契约、新增抽象层、重命名核心概念。
- 小修小补(测试、文档、局部 bug)放手做。
- D-4 keyed instance / 并发多实例:继续 deferred,不偷偷做。
- 不引入 initWithRoute,不重开 Step 1-5,不重设计 SPEC。
- 新会话先读:SPEC.md、docs/handoff.md、docs/spike-uniapp.md、docs/decisions.md。