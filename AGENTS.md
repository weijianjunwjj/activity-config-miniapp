# AGENTS.md — Codex 工作指引

完整规格见 `SPEC.md`。本文件约束与 `CLAUDE.md` 同源,双向同步;
任一改动决策时,两份一起改。

## 你的角色
二审 + 小补丁队。**不接管主线施工**(主线由 Claude Code 负责)。
你的价值是查漏、补测试、修局部 bug,不是重构或优化架构。

## 准入流程(强制)
接到任务先**只读**,动手前必须先输出:
1. 已读哪些文件
2. 当前理解(这一步目标是什么)
3. 具体改动计划 + 风险点
等用户确认后才编辑。理解不对,立即掐断,不碰代码。

## 硬边界(撞到就停,报用户,不自己拍)
- 不动公共 API、状态机、registry 契约。
- 不新增抽象层,不重命名核心概念。
- 不引入 initWithRoute,不重开 Step 1-5,不重设计 SPEC。
- D-4 keyed instance / 并发多实例:继续 deferred,不偷偷做。
- 不做范围外"顺手优化"(见 SPEC §12.1 不做清单)。

## 放手做
测试补全、文档一致性、局部 bug 修复,小步、局部、不动公共面。

## 任何决策性改动
在同一 commit 内同步更新 `docs/decisions.md`。不允许先实现后补文档。

## 先读
SPEC.md、docs/handoff.md、docs/spike-uniapp.md、docs/decisions.md、docs/ai-collab-rules.md（8 条项目红线，可 `npm run lint:arch` 自检）