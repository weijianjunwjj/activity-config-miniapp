# admin vue-page-scope 接入范式

> 本文记录 admin 端 vue-page-scope 的接入约定与护栏，作为 applications/funnel scope 的模板。
> 决策性条目（依赖方式、defer 范围等）已在 `docs/decisions.md`「admin 模块起步」节，本文不重复，只写实现范式。

## 库的真实 API（与 SPEC §6.2 草图的差异）

`definePageScope(id, options)` → 返回 `useXxxScope(injected?)`，须在 setup 内调用。

- `options.state()`（必填）、`source?()`、`getters`、`actions`、`watch`、`init?`、`enter?`、`leave?`。
- `lifecycle` 默认 `'auto'`：Vue Router 场景下库自动注册组件生命周期 hook，驱动 init→enter⇄leave→destroy。admin 用默认值即可（小程序端才用 `'manual'` + adapter）。
- `this` 访问面：`PageScope = Base & State & Getters & Actions & Injected`。
  **state 是顶层代理**——getters/actions 内直接 `this.xxx` 读写 state 键，不必走 `this.$state.xxx`。
- 库**没有** SPEC 草图里的 `this.$route`；路由参数需自行注入（见下）。

## 路由参数注入：用 state 字段，不用 injected

SPEC §6.2 草图把 `activityId` 放 `source`，但 `source()` 工厂不接收参数，无法拿路由。
`injected` 是库的外部输入通道，但要让 `this.activityId` 有类型，需显式写全 6 个泛型参数，极繁琐。

**采用的范式**：把 `activityId` 放进 `state`，在 **setup 内**从 `useRoute()` 同步赋值（早于 auto 生命周期的 enter）：

```ts
const scope = useActivityEditScope()
scope.activityId = (route.params.id as string | undefined) ?? null
```

- `isEdit` getter 据 `this.activityId` 派生。
- 配合 App.vue 的 `router-view :key="$route.fullPath"`，每个路由强制重挂载，scope 随之销毁重建——`activityId` 每路由刷新，**天然不串味**。

## 五条护栏（本页已落地）

1. **`router-view :key="$route.fullPath"`**（App.vue）——`/activity-edit/:id?` 同组件跨路由复用会导致 scope 状态串味，用 key 强制重挂载隔离。
2. **保存后跳转**（页面 `onSave`）——新建成功 `router.replace(/activity-edit/{saved.id})` 切编辑态；编辑成功留页 + toast。
3. **防重复加载**（`loadActivity`）——auto 生命周期下 enter 可能重触发；`loading` 进行中或 `loadedId === id` 已载则跳过。
4. **客户端 UX 校验**（`validateFields`，仅前端友好拦截，不改 server 契约）——field.key 非空且唯一；select 类型至少一个非空 options。
5. **字段配置仅 v0.1 简单编辑**——key/label/type/required/placeholder/options；不做拖拽、预览、registry、schema diff。

## 第二个 scope 页：applications（报名记录，Step 8）

沿用上述范式（activityId 经 state 注入、enter→load、防重复加载、router-view :key 隔离），新增**分组渲染**约定：

- **server 只给扁平记录 + `currentSchemaHash`**；分组在 client scope 的 `groupedRecords` getter 做（SPEC §6.2）。
- **分组键 = `schemaHash`**；每组**表头取该组首条 `fieldsSnapshot`**（§8.1）——不同组列不同，互不串味（§3.2 硬约束：报名记录永远按自己 snapshot 渲染，绝不用活动当前 schema）。
- **当前/历史标记**：组 hash === `currentSchemaHash` → 「当前 schema」；其余「历史 schema #N」。
- **编号与排序**：当前组置顶；历史组按组内最新 `createdAt` 倒序，编号从 **#2** 起（当前隐含 #1）。**全历史**（无组匹配 currentSchemaHash，即活动改了 schema 后再无新报名）时历史从 **#1** 起。
- **hash 比对只在 client 做字符串相等**，canonical hash 由 server 算（§20.3）——client 不复制 hash 逻辑。
- v0.1 仅拉首页 `limit=50`，不做分页 UI；`total>50` 显示提示（边界：不做复杂表格增强）。

运行时已验证（混合 schema 活动）：当前组含全部字段列、历史组只含历史字段列（如删/改字段后历史组不显示新列），标签「当前 schema / 历史 schema #2」正确。

## 第三个 scope 页：funnel（漏斗分析，Step 10）

沿用范式，新增 **`$setInterval` 周期刷新**（库基础方法）：

- `enter()` 内 `this.$setInterval(() => this.refresh(), 30000)`（SPEC §6.2）；**离开/销毁时库自动清理定时器**（spike E 组已验），无需手动 clear。
- `loadFunnel` 走 loadedId 防重复护栏（首次）；`refresh` 强制重拉、自动刷新失败**静默**不打断浏览。
- 转化率 server 已算（0–1 浮点），scope getter 仅转百分比字符串展示；UV 四数字 + 失败原因 Top5 直接用 server 字段（数字+百分比，不做复杂图表，§12.1）。
- **埋点流水 tab 本刀 defer**：需 server 补 `GET /admin/activities/:id/tracks`（§4.1 未实现，属契约新增）；funnel 数字页不依赖它。tracks 若做，作为 funnel tab 复用本 scope，**不新增独立 scope**（§20.7）。

至此 admin 三个 scope 页（edit/applications/funnel）+ 列表页齐活，范式一致。

## 文件落点

- `admin/src/scopes/activity-edit.scope.ts` —— scope 定义 + 校验/规整纯函数。
- `admin/src/pages/activity-edit/index.vue` —— 表单（基础信息 + 字段配置），setup 内注入 activityId、`onSave` 决定跳转。
- `admin/src/api/activity.ts` —— get/create/update 活动。

## 依赖

admin 经**本地 npm link / junction** 接入 vue-page-scope（symlink → `D:/VSCode/vue-page-scope`），
**不写进 package.json**（与 miniapp 一致）。新环境需手动建链接，否则 `npm run build` 找不到模块。
详见 `docs/handoff.md`「环境前提」。
