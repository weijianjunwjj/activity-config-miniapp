# 二审任务：tracks 埋点流水接口契约

> 给 Codex 的评审指令。只做设计评审，**不写代码、不改文件**。

## 要评审什么

判断「tracks 埋点流水接口」契约提案能否实施。

## 先读

- `docs/handoff.md` 中「🔒 已锁契约（待 Codex 二审后实现）：tracks 流水接口」一节（契约原文）
- `SPEC.md` §3.2（track_events 表）、§4.1（接口清单）、§5.4（分页）、§20（硬约束，尤其 §20.7 tracks 不新增 scope）
- `server/src/application/admin-applications.{controller,service,types}.ts` 与 `dto/list-applications-query.dto.ts`
  （applications 列表接口，tracks 契约声称「对齐 applications 风格」，作参照基准）

## 评审点

1. 契约是否符合 SPEC §4.1/§5.4，字段齐全（id/mockUserId/eventType/payload/createdAt）。
2. 与 applications 接口风格是否真一致（envelope、分页默认 50/limit≤200、payload 解析为对象、404、createdAt desc）。
3. 硬约束合规：流水作 funnel tab 复用 useFunnelScope、不新增 scope（§20.7）。
4. 遗漏/风险：payload 为 null 的处理、eventType 不筛选是否合理、排序方向、分页边界。

## 输出

- 结论：**通过** / **有异议**
- 有异议则逐条列（问题 + 建议改法）
- 不要实现，只给意见
