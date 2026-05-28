# Handoff — vue-page-scope v0.2-alpha uni-app spike

## 现在在哪
v0.2-alpha 库改造已封版(tag v0.2.0-alpha.1)。
Step 1-5 全完成,registry disposed-reuse bug 已修。
下一步 = A–I 真机检查清单(需微信开发者工具+真机),尚未开始。

## 锁死的决策(别重开)
- SPEC 不重设计,Step 1-5 不重开。
- D-4 keyed instance / 并发多实例:继续 deferred,别偷偷做。
- 不引入 initWithRoute,不加新抽象层,不重命名核心概念。
- 架构性改动(动公共 API/状态机/registry 契约/新抽象)= 决策点,停下问人,不自己拍。

## 分工
- claude.ai:架构主导、评审、决策。
- Claude Code:主线施工(改代码/build/commit/docs)。
- Codex/GPT:二审 + 小补丁,不接管主线。

## 先读这几个
- SPEC.md
- docs/spike-uniapp.md(spike 全程记录 + 封版收口)
- 项目总览(跨会话上下文)

## 下一步
开 A–I 真机检查清单,产出 docs/spike-uniapp.md 的 Pass/Level 1/Level 2 结论。