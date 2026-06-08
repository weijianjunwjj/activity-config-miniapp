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
| **9** | **漏斗聚合接口 GET /api/admin/activities/:id/funnel** | ✅ 完成（server 端） |
| **7** | **admin 活动列表页 + admin 脚手架** | ✅ **本轮完成（第一刀）** |
| 6 | admin 活动编辑页（useActivityEditScope） | ❌ 下一刀，首个 scope 页 |
| 8 | admin 报名记录页（按 snapshot 渲染） | ❌ |
| 10 | admin 漏斗页 + 埋点流水 | ❌ |
| 11 | 基础设施补丁（userId / 防重复 / 分页） | ◻ 部分（miniapp 内已有 userId/track/request） |
| 12–13 | docs/schema.md / README / 截图 / 架构图 | ◻ README 已重写，schema.md 待补 |

**当前结论**：server 后端 API 面已 **100% 完整**（step 1–4 + step 9）。admin 前端已起脚手架 + 活动列表页（step 7）。下一刀是 admin 活动编辑页（step 6，首个 vue-page-scope 接入页）。

## 近两轮做了什么
**Step 9（server 漏斗）**
- 新增 `server/src/track/funnel.{service,controller,types}.ts` + `funnel.service.spec.ts`，注册进 `track.module.ts`。
- UV 去重键固定 `activityId + mockUserId + eventType`（§20.4），用 Prisma `groupBy` 走既有索引；失败原因按事件计数 Top5，读侧防御性解析。
- 验证：`cd server && npm run build && npm test`（6 suites / 49 tests）+ `npm run lint:arch` 通过。决策见 decisions「Step 9」节。

**admin 第一刀（脚手架 + 活动列表页，step 7）**
- 新建独立子工程 `admin/`：Vite + Vue3 + TS + Element Plus + vue-router + axios（用户已批准依赖集；非 monorepo，与 server/miniapp 平行）。
- 落地 activity-list 只读页（普通 composable `useActivityList`，§6.1 不用 page-scope），api 客户端 `src/api/`，路由 `src/router/`，类型 `src/types/activity.ts`。
- edit/applications/funnel/新建 按钮当前为占位提示（ElMessage），不接死路由。
- 验证：`cd admin && npm install && npm run build`（vue-tsc 类型检查 + vite build 全过）+ 根 `npm run lint:arch` 通过。决策见 decisions「admin 模块起步」节。

## 锁死的决策（别重开）
- SPEC 不重设计，Step 1–5 不重开。
- D-4 keyed instance / 并发多实例：继续 deferred，别偷偷做。
- 云部署后置：不做域名/HTTPS/CI/CD/DB 迁移（见 decisions「云部署后置」）。
- vue-page-scope 经 npm link → `D:/VSCode/vue-page-scope`（miniapp 已用）；admin 待 edit 页增量再接。

## 下一步候选
1. **admin 活动编辑页（step 6，首个 scope 页）** —— 接 vue-page-scope（npm link）+ useActivityEditScope；需用 GET/POST/PUT 活动接口；含字段配置表单。是 admin 主线下一刀。
2. **admin 活动列表→编辑/新建 跳转打通** —— 随 step 6 一并把列表页占位按钮接真路由。
3. docs/schema.md 补全（step 12）—— 低风险纯文档，可穿插。

推荐：继续 admin 主线，下一刀 step 6 活动编辑页（注意：接 vue-page-scope 属库接入，按既有 npm link 方式即可，非新决策点）。
