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
| **7** | **admin 活动列表页 + admin 脚手架** | ✅ 完成（第一刀） |
| **6** | **admin 活动编辑页（useActivityEditScope，首个 scope 页）** | ✅ 完成 |
| **8** | **admin 报名记录页（useApplicationsScope，按 snapshot 分组）** | ✅ 完成（含 server 接口） |
| **10** | **admin 漏斗页（useFunnelScope，仅数字）** | ✅ **本轮完成（流水 tab defer）** |
| 11 | 基础设施补丁（userId / 防重复 / 分页） | ◻ 部分（miniapp 内已有 userId/track/request） |
| 12–13 | docs/schema.md / README / 截图 / 架构图 | ◻ README 已重写，schema.md 待补 |

**当前结论**：server API 面 100% 完整；**admin 四页齐活**（列表 + 编辑 + 报名记录 + 漏斗），三个 scope 页（edit/applications/funnel）范式一致，见 `docs/admin-scope.md`。主线开发功能基本收口，剩**埋点流水 tab（需 server 补 tracks 接口）** 与 **docs/README 收尾（step 12–13）**。

## ⚠️ 环境前提（必读，否则 admin build 失败）
- **admin 也依赖本地 npm link / junction 接入 vue-page-scope**（symlink → `D:/VSCode/vue-page-scope`），**不写进 package.json**（与 miniapp 一致）。新克隆 / 换机需手动重建链接，否则 `cd admin && npm run build` 报找不到 `vue-page-scope`。
- 重建命令（admin 侧 junction，本轮实际采用，绕过损坏的全局 link）：
  `cmd /c mklink /J admin\node_modules\vue-page-scope D:\VSCode\vue-page-scope`
- **已知环境问题**：全局 `npm link` 入口 `C:\Users\Administrator\AppData\Roaming\npm\node_modules\vue-page-scope` 是**损坏的 reparse point**（rmdir/fsutil 均无法删除，解析即报 mount-point 错），可能同样影响 miniapp 的全局 link。本轮 admin 改用直接 junction 绕过；该全局损坏项留作独立环境清理，未处理。

## 近两轮做了什么
**Step 9（server 漏斗）**
- 新增 `server/src/track/funnel.{service,controller,types}.ts` + `funnel.service.spec.ts`，注册进 `track.module.ts`。
- UV 去重键固定 `activityId + mockUserId + eventType`（§20.4），用 Prisma `groupBy` 走既有索引；失败原因按事件计数 Top5，读侧防御性解析。
- 验证：`cd server && npm run build && npm test`（6 suites / 49 tests）+ `npm run lint:arch` 通过。决策见 decisions「Step 9」节。

**admin 第一刀（脚手架 + 活动列表页，step 7）**
- 新建独立子工程 `admin/`：Vite + Vue3 + TS + Element Plus + vue-router + axios（非 monorepo，与 server/miniapp 平行）。
- activity-list 只读页（普通 composable `useActivityList`，§6.1 不用 page-scope）+ api/router/types。
- 决策见 decisions「admin 模块起步」节。

**admin 第二刀（活动编辑页，step 6 —— 首个 vue-page-scope 接入页）**
- 接 vue-page-scope（本地 junction）；`src/scopes/activity-edit.scope.ts`（`definePageScope`，lifecycle 'auto'）+ `src/pages/activity-edit/index.vue`。
- `/activity-edit/:id?` 单路由兼容新建/编辑；api 补 get/create/update；列表页「新建」「编辑」接真路由。
- 5 条护栏全部落地（router-view :key、保存后跳转、防重复加载、客户端 UX 校验、字段简单编辑）——详见 `docs/admin-scope.md`。
- 决策点 1–4（npm link 不入 package.json / defer schemaVersion 等 / 客户端校验 / 路由形态）+ scope 范式 → 写入 `docs/admin-scope.md`，**未新增 decisions.md 条目**（按要求）。
- 验证：`cd admin && npm run build`（vue-tsc + vite build 全过）+ 根 `npm run lint:arch` 通过。
- ✅ **运行时冒烟通过**（server:3000 + admin dev:5173，浏览器实跑）：列表加载 → 新建填表保存(POST/已创建) → router.replace 到 :id 转编辑态 → 整页刷新冷加载重 loadActivity → 改字段保存(PUT/已保存/留页) → 回列表见更新 → 点编辑进对应活动 → key 重复 & select 无 options 前端拦截(warning，server 无脏数据漏存) → 控制台零错误(无双 Vue/scope/proxy)。顶层代理读写、auto 生命周期、:key 重挂载均运行时为真。
- 冒烟工具：`.claude/launch.json`（admin dev，gitignore 排除）+ Claude Preview MCP（preview_click 合成 click 不触发 Vue 监听器，改用 preview_eval 派发真实 click/输入）。dev.db 残留一条测试活动「冒烟测试活动改」（无 delete 接口、dev.db gitignore，未清）。

## 锁死的决策（别重开）
- SPEC 不重设计，Step 1–5 不重开。
- D-4 keyed instance / 并发多实例：继续 deferred，别偷偷做。
- 云部署后置：不做域名/HTTPS/CI/CD/DB 迁移（见 decisions「云部署后置」）。
- vue-page-scope 经本地 link/junction → `D:/VSCode/vue-page-scope`（miniapp + admin 均用，不入 package.json）。

**Step 8（报名记录页，两段，本轮完成）**
- 第一段 server 接口 `5efed94`：`GET /admin/activities/:id/applications`，envelope `{total,limit,offset,currentSchemaHash,items}`，server 解析 formData/fieldsSnapshot 为对象，每条带自己 snapshot/hash，currentSchemaHash 由 server 算（§20.3），分页 limit(≤200)/offset。契约经评审确认（CC 本地拍板，未走 Codex）；决策见 decisions「Step 8 契约」节。
- 第二段 admin 页：`src/scopes/applications.scope.ts`（第二个 scope 页）+ `src/pages/applications/index.vue`；按 schemaHash 分组、表头取各组 snapshot、当前/历史标记；路由 `/applications/:activityId`；列表「报名」接真路由。范式见 `docs/admin-scope.md`「第二个 scope 页」节。
- ✅ 运行时冒烟：造混合 schema 活动（先报名 schema A→改字段→再报名 schema B）→ 页面渲染**两组**「当前 schema / 历史 schema #2」，**历史组不显示新增列**（§3.2 硬约束坐实），列表报名按钮导航正常，控制台零错误。
- dev.db 测试活动「Step8分组验证」：旧的那条因 curl 中文编码损坏（乱码），已删除并用 UTF-8 文件重建为 `cmq7nddie…`（混合 schema：当前组 李四+email / 历史组 张三）。

**Step 10（admin 漏斗页，本轮完成）**
- `src/scopes/funnel.scope.ts`（第三个 scope 页）+ `src/pages/funnel/index.vue`；消费已就绪 funnel 接口（`2ccb515`），无 server 改动。
- 4 个 UV 数字 + 三转化率(百分比) + 失败原因 Top5 + 引导文案；`enter` 内 `$setInterval(refresh, 30s)`（离开自动清理）。
- 路由 `/funnel/:activityId`；列表「漏斗」接真路由（list 页三按钮全部接通，移除占位 todo）。
- ✅ 运行时冒烟（四类字段联调活动）：页面数字/百分比/失败原因 Top5 与 curl 完全一致，列表漏斗按钮导航正常，控制台零错误。
- 范式见 `docs/admin-scope.md`「第三个 scope 页」节；**埋点流水 tab defer**（需 server 补 tracks 接口）。

**本轮收尾（乱码修复 + docs）**
- 修乱码：删损坏测试活动 + UTF-8 重建（见上 Step 8 备注）。根因＝Bash 工具传中文给 `curl -d` 损坏字节；**今后造数据走 UTF-8 文件 + `--data-binary @file` 或走 UI**。
- `docs/schema.md`：已存在且完整（上个会话写），本轮**修正一处 doc/impl 漂移**——§5.2/§2 原将 `label`/`placeholder` 改动列为 soft change（hash 不变），与 `schema-hash.ts` 实现不符（实测改 label/placeholder 均产生新 hash）。按红线 8 同步方向＝改文档对齐实现（算法是 §20.3 硬约束，不动）。

## ✅ tracks 流水接口（Codex 二审通过 → server 已实现）
- Codex 二审结论：方向可实施，补锁三处细节（已全部采纳）：①orderBy `[{createdAt:desc},{id:desc}]` 稳定 tiebreak；②payload 防御解析（null/非法/数组/非对象→null）；③返回类型写全。
- server 已落地 `GET /api/admin/activities/:id/tracks`：`server/src/track/admin-tracks.{service,controller,types}.ts` + `dto/list-tracks-query.dto.ts` + spec（8 suites/59 tests）。真实 curl：total 12 / desc / payload 解析 / 404 / limit=201→400。决策见 decisions「tracks 流水接口契约」节。
- ✅ admin funnel 页流水 tab 已落地：`el-tabs`（漏斗 / 埋点流水），扩 `useFunnelScope` 加**独立 events 状态**（events/eventsTotal/eventsLoading/eventsOffset + loadEvents + ensureEvents 懒加载），分页 el-pagination（页大小 20），**不新增 scope**（§20.7）、不与漏斗 30s 刷新阻塞。
- ✅ 运行时冒烟：切流水 tab 懒加载 12 条（时间倒序、事件标签、payload/—、Total 12），切回漏斗 tab 内容完好，控制台零错误。
- **Step 10 至此完整收口；admin 四页 + 流水 tab 全部完成。**

## ⚠️ 待办：README 过期叙事（命中暂停清单，需用户定）
- README `## 10. admin 是「已设计未实现」` 整节**已过期**——admin 四页齐活了。`## 3. 当前实现状态` 也可能需同步。
- README 属对外叙事（暂停清单），未擅改。需用户确认后更新（建议：改 §10 为「admin 已实现四页」，§3 状态刷新，并补架构图/数据流 + 截图）。

## 下一步候选
1. **README 过期叙事修正**（见上）——需用户确认（对外叙事）。
2. **tracks 流水 tab**——契约已锁，先交 Codex 二审，过审再实现（server 接口 + funnel tab）。
3. README 截图 + 架构图（step 13）；基础设施补丁（step 11，分页 UI 等）。

## v0.1.1 全局设计系统（高质感展示补丁，本轮完成）
- 分支 `feat/v0.1.1-display-polish`。仅展示层升级，**零接口/数据/scope 改动**，§20 硬约束不动。
- 新增 `admin/src/styles/dashboard.css`（设计令牌 `--d-*` + EP 变量覆盖 `--el-*` + 工具类 `.page-wrap`/`.dashboard-card`/`.ph` Hero/`.statpanel`/`.mono`），`main.ts` 在 element-plus css 之后引入。
- 底色＝**浅科技灰**（非暗色），顶栏/Hero 走深色对比；理由见 decisions「全局设计系统」节。
- 改造页：App.vue（SaaS 顶栏）/ activity-edit（Hero + 双卡 + FIELD 卡 + 右侧系统状态面板 .statpanel）/ activity-list（Hero + dashboard-card 表格）/ applications（Hero + schema 分组卡 + 字段/diff chip + 等宽 schemaHash）/ funnel（Hero + KPI 数字卡 .kpi + dashboard-card 图表/失败原因）。
- ✅ `cd admin && npm run build` 通过（vue-tsc 类型 OK）；✅ 根 `npm run lint:arch` 全过（P0/P1-b/P1-c）。
- ⚠️ 提交时注意：仓库另有用户未提交的无关文件（`.agents/`、`scripts/dev-all.mjs`、`package.json`），**勿 `git add -A`**，只显式 add 本轮设计系统文件。

## 🐛 修复：apply 页 `Cannot read property 'status' of null`（mp-weixin 跨端坑）
- 现象：真机/开发者工具进报名页 console 报 `TypeError: Cannot read property 'status' of null`（apply.js，render effect / pi.attached），表单仍能渲染但每次进页必报。
- 根因：**mp-weixin 编译器会预求值所有 `v-if/v-else-if` 的条件表达式，不像 Web 端 Vue 那样短路**。`apply.vue` 第三分支 `v-else-if="cfg.status === 'offline'"`，在 loading 态（`cfg` 仍为 null）也会被求值 → null 解引用。Web 端短路所以不复现，真机必现。
- 修复：模板条件改可选链 `cfg?.status === 'offline'`（`miniapp/src/pages/apply/apply.vue`）。同时让超时/error 态也能干净渲染「活动不可用」而非抛异常。
- 已核查 index.vue 无同类隐患（条件均走 `phase===...`，字段访问用可选链或 `v-if="hasCover"` 元素级守卫）。
- ✅ miniapp `type-check` + `build:mp-weixin` 通过。**通用教训：mp 端模板条件/绑定表达式按"全部求值"对待，凡可能为 null 的对象访问一律用可选链。**
