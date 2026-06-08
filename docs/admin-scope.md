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

## 文件落点

- `admin/src/scopes/activity-edit.scope.ts` —— scope 定义 + 校验/规整纯函数。
- `admin/src/pages/activity-edit/index.vue` —— 表单（基础信息 + 字段配置），setup 内注入 activityId、`onSave` 决定跳转。
- `admin/src/api/activity.ts` —— get/create/update 活动。

## 依赖

admin 经**本地 npm link / junction** 接入 vue-page-scope（symlink → `D:/VSCode/vue-page-scope`），
**不写进 package.json**（与 miniapp 一致）。新环境需手动建链接，否则 `npm run build` 找不到模块。
详见 `docs/handoff.md`「环境前提」。
