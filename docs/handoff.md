# Handoff — activity-config-miniapp 主线进度

> ⚠️ 2026-06-06 纠偏：本文件此前停留在「spike A/B 组 Pass、C–I 待开」，与实际严重脱节。
> spike 早已 `A–I 全跑完 → 最终结论 Pass`（commit `8c5425b`），server + miniapp 主线已大幅推进。
> 以下为按 SPEC §9 开发顺序的真实状态。

## 现在在哪（SPEC §9 进度）

| 步骤 | 内容 | 状态 |
|---|---|---|
| 0 | vue-page-scope uni-app spike | ✅ Pass（库可直接接入正式 miniapp/） |
| 1 | server schema（三表 + schemaHash + validator） | ✅ `34f01b5` |
| 2 | 活动 CRUD + public read（status 访问控制） | ✅ `2409363` |
| 3 | 报名提交 + fieldsSnapshot + schemaHash 写入 | ✅ `c0d008b` |
| 4 | 埋点上报 POST /api/track | ✅ `c74f337` |
| 5.1–5.4 | miniapp 首页 / DynamicForm / 提交 / page-scope 全量接入 | ✅ 全 done |
| **9** | **漏斗聚合接口 GET /api/admin/activities/:id/funnel** | ✅ **本轮完成（server 端）** |
| 6 | admin 活动编辑页（useActivityEditScope） | ❌ admin/ 目录尚未创建 |
| 7 | admin 活动列表页 | ❌ |
| 8 | admin 报名记录页（按 snapshot 渲染） | ❌ |
| 10 | admin 漏斗页 + 埋点流水 | ❌ |
| 11 | 基础设施补丁（userId / 防重复 / 分页） | ◻ 部分（miniapp 内已有 userId/track/request） |
| 12–13 | docs/schema.md / README / 截图 / 架构图 | ◻ README 已重写，schema.md 待补 |

**当前结论**：server 后端 API 面已 **100% 完整**（step 1–4 + step 9）。下一大块是 admin 前端整体（step 6/7/8/10），尚无 `admin/` 目录。

## 本轮（Step 9）做了什么
- 新增 `server/src/track/funnel.{service,controller,types}.ts` + `funnel.service.spec.ts`，注册进 `track.module.ts`。
- UV 去重键固定 `activityId + mockUserId + eventType`（§20.4），用 Prisma `groupBy` 走既有索引。
- 失败原因按事件计数分组 Top5，读侧对 payloadJson 防御性解析。
- 验证：`cd server && npm run build && npm test`（6 suites / 49 tests 全过）+ 根目录 `npm run lint:arch` 通过。
- 决策已写入 `docs/decisions.md`「Step 9 漏斗聚合接口」节（同 commit）。

## 锁死的决策（别重开）
- SPEC 不重设计，Step 1–5 不重开。
- D-4 keyed instance / 并发多实例：继续 deferred，别偷偷做。
- 云部署后置：本轮不做域名/HTTPS/CI/CD/DB 迁移（见 decisions「云部署后置」）。
- admin 端是「已设计未实现」：脚手架= 新子工程 + 新依赖 + 改包结构，命中暂停清单，须单独出决策简报让用户拍，不可顺手起。

## 下一步候选（需用户拍方向）
1. **admin 脚手架（step 6 起）** —— 触发暂停清单（新依赖/包结构），先出决策简报。
2. **docs/schema.md 补全（step 12）** —— 低风险、纯文档，可随时本地推进。
3. miniapp 基础设施补丁收口（分页等）—— 视实际缺口。

推荐：admin 是最大断层，但需用户先确认起脚手架；在那之前可先补 `docs/schema.md`。
