# Claude Code 工作指引

本项目的完整规格在 `SPEC.md`。每次开始新任务前请：

1. 检查 `SPEC.md` 第十二部分（硬约束）
2. 检查 `docs/decisions.md` 当前已有决策
3. 检查 `docs/spike-uniapp.md` Spike 状态

任何带决策性质的实现，必须在同一 commit 内同步更新 `docs/decisions.md`。
不允许"先实现，后补文档"。

遇到 SPEC 中没有明确规定的灰色地带，停下来询问用户，不要自行决定。