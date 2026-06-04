# Spike: vue-page-scope on uni-app

本文件按 SPEC §7.2 要求产出,记录 vue-page-scope 在 uni-app 小程序端的适配
spike 全过程与最终结论。**未产出本文档之前,不允许在正式 `miniapp/` 工程
引入 vue-page-scope**(SPEC §20-2 闸门)。

## 环境信息

| 项目 | 值 |
|---|---|
| Spike 起始日期 | 2026-05-26 |
| Spike 工程位置 | `spike/uniapp-page-scope/` |
| vue-page-scope 基线版本 | 0.1.1 |
| vue-page-scope 工作分支 | `v0.2-alpha-uniapp-spike` |
| uni-app 版本 | `@dcloudio/uni-app@3.0.0-4080420251103001` |
| Vue 版本 | 3.5.34 |
| 包管理器 | pnpm 9.15.2 / node 24.14.1 |
| 微信开发者工具版本 | Stable 1.06.2303060(LazyCodeLoading = false) |
| 微信基础库版本 | 3.16.1 |
| 微信客户端版本 | 8.0.73 |
| 真机 | iPhone(iOS 17.2.1) |

## SPEC 偏差清单

在 spike 工程搭建 + 库源码阅读阶段已识别的 SPEC 与库现实之间的偏差。每条偏差
后续要决定:**修库** / **改 adapter** / **改 SPEC 措辞**。

| 编号 | SPEC 引用 | 偏差描述 | 处置方向 |
|---|---|---|---|
| D-1 | §6.4 `scope.$initWithRoute(routeParams)` | 库 v0.1 API 不存在该方法,init() 是无参的,路由参数只能通过 `useXxxScope(injected)` 第二参数注入 | **修库**:v0.2 引入公共 `$init()` + adapter 通过 `setRoute` action / source 注入路由(Step 1 已落地公共 API,具体 setRoute 路径待 Step 后续) |
| D-2 | §6.4 `onPageHide → leave()` 自动映射 | 库 v0.1 通过 Vue 的 `onDeactivated` 触发 leave,uni-app 的 `onPageHide` 不会触发 `onDeactivated`,因此该自动映射在小程序端不成立 | **修库 + 改 adapter**:v0.2 把 `$leave()` 公开为公共方法,adapter 在 `onPageHide` 显式调用(Step 1 已落地公共 API,adapter 接入待 Step 后续) |
| D-3 | §6.4 `onUnload → destroy + scope.stop()` 自动映射 | 库 v0.1 通过 `onBeforeUnmount` 触发 destroy,uni-app 的 `onUnload` 是否触发 `onBeforeUnmount` 需 D 组实测 | **待 D 组实测确认**,可能需要 adapter 显式调用 `$destroy()` |
| D-4 | §6.5 同 scopeId 不同 routeSignature 销毁重建 | 库内部 `scopeRegistry` 在 `useXxxScope()` 时一旦命中就直接复用,没有"主动销毁再创建"的钩子;要做销毁重建,adapter 必须在调用 `useXxxScope()` 之前主动 `$destroy()` | **改 adapter**:adapter 在 onLoad 拿到新 routeSignature 后,若 registry 已有同 id 的 scope,对比 signature → 不同则 `$destroy()` 旧的再重建 |
| F-1 | §7.1 F 组 浏览器 API 守卫 | 库已对 `window` 做了 `typeof window !== 'undefined'` 守卫;`isDev` 走 `process.env.NODE_ENV`,Vite 编译时内联,小程序端不会真访问 `process` | **✅ 已收口**(F 组回读 src+dist 双核对 + 真机 Error tab 无报错坐实) |

## v0.2-alpha 演进日志

记录 vue-page-scope `v0.2-alpha-uniapp-spike` 分支上每个 Step 完成的快照。每条
内容三栏:**完成日期 / 库 commit / 对 spike 工程的影响**。

### Step 1 — 抽出 lifecycle controller,公开 `$init / $enter / $leave`

- 完成日期:2026-05-26
- 库 commit:`abed349` (`v0.2-alpha-uniapp-spike` 分支)
- 对 spike 工程的影响:**本次无**。spike 工程零代码改动,`pnpm build:mp-weixin`
  仍然通过,证明库内部重构对外部用法透明。
- 关联 SPEC 偏差:D-1 / D-2 / D-3 的 API 底座已就位,后续 Step 在此基础上做
  adapter 接入与 SPEC 措辞同步。

### Step 2 — 新增 lifecycle mode (`auto` | `manual`)

- 完成日期:2026-05-27
- 库 commit:`4b11330` (`v0.2-alpha-uniapp-spike` 分支)
- 库改动:新增 `ScopeLifecycleMode` 类型 + `options.lifecycle`(默认 `auto`)。
  `manual` 模式下库不注册任何 Vue 生命周期 hook,也不自动 `$init`,全部由 adapter
  显式调用。auto 模式与 v0.1 完全一致。一个 `if (lifecycle !== 'manual')` 开关
  统管自动 `$init` + 四个 Vue hook;`provide` 留在开关外,两种模式都能 `injectPageScope`。
- 对 spike 工程的影响:**新增验证脚本** `src/__verify__/step2-lifecycle-mode.ts`
  + `setup-dom.ts` + `run.mjs`(esbuild bundle 强制单一 Vue 副本,规避 pnpm link
  双实例),spike devDeps 新增 `esbuild` / `@happy-dom/global-registrator`。
  `pnpm build:mp-weixin` 仍通过。
- 验证结果:4 条全部 PASS —— ①auto 默认 onMounted 自动 enter ②显式 auto 同理
  ③manual 下 onMounted 不 enter,显式 `$enter()` 才进入 ④manual 下 setup 不自动
  `$init`,显式 `$init()` 后 init 副作用才出现。
- 关联 SPEC 偏差:D-2(onPageHide → leave)、D-3(onUnload → destroy)的实现路径
  确定为"adapter 用 `manual` 模式 + 显式 `$leave`/`$destroy`",底座就位。

### Step 3 — 形式化状态机幂等

- 完成日期:2026-05-27
- 库 commit:`0c89924` (`v0.2-alpha-uniapp-spike` 分支)
- 库改动:把生命周期形式化为状态机 `created → inited → entered ⇄ left → destroyed`,
  落地四条幂等规则 —— `$init` 只执行一次(重复调用 dev warning);`$enter`
  destroyed 后无效、已 entered 时忽略;`$leave` 仅 entered 状态触发;`$destroy`
  只执行一次,且若当前 entered 自动先 `$leave` 再 stop effectScope。controller 新增
  接收 `warn`/`id` 并导出 `isEntered()`。auto 路径行为不变(仍是 leave→destroy 各一次)。
- 对 spike 工程的影响:新增单测脚本 `src/__verify__/step3-state-machine.ts`(17 条
  断言,assert 失败抛错);`run.mjs` 泛化为接受 entry 参数(`node run.mjs <entry.ts>`)。
  `pnpm build:mp-weixin` 仍通过。
- 验证结果:**17/17 断言 PASS**,覆盖四条幂等规则 + entered⇄left 往返 + destroyed
  后 enter 无效 + destroyed 后 init 无效(守卫 + warning) + destroy 自动 leave +
  destroy 只执行一次。dev warning 实测触发。
- 关联 SPEC 偏差:D-3(onUnload → destroy)进一步收敛 —— `$destroy` 现在保证
  entered → destroyed 不跳过 leave 语义,adapter 在 `onUnload` 直接 `$destroy()`
  即可,无需手动先 `$leave`。

### Step 4 — `options.context` + `$getContext()`

- 完成日期:2026-05-28
- 库 commit:`9544e31` (`v0.2-alpha-uniapp-spike` 分支)
- 库改动:新增 context 通道。`options.context` 接受 `T | Ref<T> | (() => T)`,
  `scope.$getContext()` 惰性解析(不缓存,Ref/getter 始终反映最新值)。未配置或
  destroyed 后返回 `undefined`(后者打 dev warning)。getter 抛错**不吞**,正常上抛;
  响应式上下文内调用**收集依赖**(用户合理预期,不主动 untrack)。新增
  `ScopeContextSource<C>`/`ResolveContext<X>` 类型 + 尾置泛型 `C` 贯穿四处类型。
- 对 spike 工程的影响:新增单测 `src/__verify__/step4-context.ts`(12 条断言)。
  `pnpm build:mp-weixin` 仍通过。
- 验证结果:**12/12 断言 PASS** —— 三形态(T/Ref/getter)解析 + 不传→undefined +
  源变化惰性反映 + `$init()` 内拿到 init 触发那刻值 + destroyed→undefined+warning +
  与 `useScope(injected)` 并存两访问面互不干扰。
- 关联 SPEC 偏差:**D-1(`$initWithRoute`)正式收口** —— adapter 不再需要库提供
  `$initWithRoute`,改用 `options.context: () => routeRef`(或 Ref)在 `manual` 模式下
  把 onLoad 拿到的路由参数喂给 scope,`init/enter` 内用 `this.$getContext()` 读取。
- v0.2-alpha 库改造到此完成,下一步(Step 5)回到 spike 工程改写 adapter 为
  `manual` 模式 + context getter,进入 A–I 检查清单主线。

### Step 5 — adapter 改写为 manual 模式 + context getter(回归 spike 主线)

- 完成日期:2026-05-28
- 库 commit:**无**(本 Step 不改库,代码全在 spike 工程)。库形态停在 `9544e31`。
- spike 工程改动:
  - `src/page-scope-uniapp/lifecycle.ts` 从草稿形态(adapter 自维护 initState
    队列 + enqueueEnter 排队 + 手动 `page:leave-manual` 事件)**整体重写**为正式形态。
    新形态用 `shallowRef` 持有 `pageQuery`(初值 `{}`),scope 以 `lifecycle: 'manual'`
    + `context: () => pageQuery.value` 创建(不在 setup 阶段拿 query),adapter 内部
    注册 4 个 uni 生命周期把它们翻译成 scope 方法:`onLoad(query)` 写 `pageQuery`
    后 `$init()`、`onShow → $enter()`、`onHide → $leave()`、`onUnload → $destroy()`。
    路由参数走 context 通道,`init()` 内用 `this.$getContext()` 读取喂给 `$source`。
    adapter 不再自维护任何状态机 —— 幂等已下沉到库 controller(Step 1+3)。
  - 草稿期的 `bridge.ts`(initState 守卫 + routeSignature 工具)在新 adapter 中
    不再被引用;`scopes/apply.scope.ts`(auto 模式 v0.1 草稿)亦不再被 adapter 复用,
    manual 形态的 scope 由 adapter 内联 `definePageScope` 定义。
  - 新增验证脚本 `src/__verify__/step5-adapter.ts`(10 条断言)+ 可手动触发的
    `src/__verify__/step5-uni-app-mock.ts`(把 `@dcloudio/uni-app` 的
    onLoad/onShow/onHide/onUnload 替换为 `triggers.*` 手动触发实现)。`run.mjs`
    新增:entry 含 `step5` 时把 `@dcloudio/uni-app` esbuild alias 到该 mock。
  - `pnpm build:mp-weixin` 仍通过。
- 验证结果:**10/10 断言 PASS**(任务要求 ≥6)。覆盖:①setup 后返回 scope 但 init
  未跑(以 init 唯一写入的 `$source.routeSignature` 仍为初值 `''` 作 `_initialized=false`
  的可观测代理)②onLoad(query) 后 `$getContext()` 读到 query ③onLoad 后 init 自动跑
  (`$source` 被按 query 写入)④onShow 后 `$status.active===true` ⑤onHide 后
  `$status.active===false` ⑥onUnload 后 `$disposed===true` ⑦仅靠 `triggers.*` 驱动
  即走完 init→enter→leave→destroy 全程,测试从不引用 scope.$xxx(反证生命周期全由
  adapter 托管)。
- 追加验证(2026-05-28,均在 mock 层、不进真机,断言数增至 **21/21 PASS**):
  - **序列 B — 裸 onUnload(跳过 onHide)**:`onLoad → onShow → onUnload`,断言
    onUnload 后 `$disposed===true`。**库已支持裸销毁**:`$destroy` 内
    `if (controller.isEntered()) runLeave()`,从 entered 直接销毁会自动先 leave
    再 stop effectScope,不撞任何 guard——无需改库(这是一个落到"库本就支持"的决策点)。
  - **序列 A — entered⇄left 循环**:`onLoad → onShow → onHide → onShow → onHide`,
    断言第二次 onShow 后 `active===true`(left→entered 回边可走多次)、第二次 onHide
    后 `active===false`、全程 `$disposed` 保持 false。
  - 序列顺序为「场景 1~7 → 序列 B → 序列 A」:每段 mount 之前,上一段都已 `$destroy`
    了同 id 的 scope,库 self-evict 已把它摘出 registry,故下一段不靠任何 harness 手段
    就能拿到全新 scope —— **测的就是生产路径**。两段 mount 各加一条对象 identity 断言
    (`b !== disposedScope`、`a !== b`)直接复核"disposed scope 不被复用"。
  - #5 通过顺带验证了 Step 4 的 `MaybeRefOrGetter` 是**惰性求值**:`context` getter
    按调用时机(`init()` 内 `$getContext()`)计算,而非 scope 创建时急切解析——
    setup 阶段 `pageQuery` 仍为 `{}`,直到 onLoad 写入后 init 才读到 query。作为
    Step 4 正确性的旁证。
- **GPT validation report finding — disposed scope reused by `scopeRegistry`(2026-05-28,已修)**:
  - 表现:库 `scopeRegistry` 按 id 缓存 scope。上一轮 spike 在 test harness 里手动
    `window.__VUE_PAGE_SCOPE__.registry.delete('apply')` 才让序列隔离通过,这掩盖了
    一个库层 bug —— 若同 id scope 已 `$destroy`,`definePageScope(id)` 命中缓存会复用
    那个被冻结的死 scope(且旧的 `$destroy` 用无守卫的 `registry.delete(id)`,可能误删
    已被新实例顶替的同 id 条目)。
  - 决策(三方已定,主修库侧双层防御,adapter 只调 `$destroy`):
    1. `definePageScope(id)` 命中缓存时,若 `cached.$disposed` 为真则 `delete(id)` 后
       重建新 scope;active 则照常返回。
    2. `$destroy` 在标记 `$disposed = true` 之后追加 self-evict:`const cached =
       registry.get(id); if (cached === scope) registry.delete(id)`。`cached === scope`
       守卫不能省 —— 只删自己这个实例,防止删掉已被新实例顶替的同 id 条目。
    3. 不动已验证的 `if (controller.isEntered()) runLeave()` 分支;evict 追加在销毁链
       尾部(leave → stop → disposed → evict),不与 `isEntered` 逻辑搅在一起。
    4. adapter(spike 工程)侧:拿掉 harness 里的 `registry.delete('apply')`;`onUnload`
       只调 `scope.$destroy()`,不碰 registry。序列 A/B 在不靠 harness 删除的前提下重跑
       仍 21/21 PASS —— 这次测的才是生产路径。
  - 库 commit:见 `v0.2-alpha-uniapp-spike` 分支 `fix(...)` `44c2bf2` + CHANGELOG
    `[0.2.0-alpha.1] → Fixed`。
  - **D-4 仍 deferred**:本修复只解决"disposed scope 不被复用 + self-evict",不等于
    D-4(SPEC §6.5 同 id 不同 routeSignature 主动销毁重建)。D-4 仍按原决策在 adapter
    以 TODO 注释标记,留到正式 `miniapp/` 工程实现,spike 阶段只测单页面单实例。
- 实现笔记(一处灰色地带的处置,留痕):任务文案要求断言 `_initialized` 为
  false/true,但库 controller 的 `_initialized` 是闭包私有标志,scope 上无公共
  访问面。故沿用 Step 4 的做法,用 init hook 的唯一副作用(写 `$source`)作为可观测
  代理,而非访问私有字段。
- 关联 SPEC 偏差:D-1 / D-2 / D-3 的 adapter 接入端到端验证落地 —— `onLoad→$init`
  (经 context 喂 query,D-1)、`onHide→$leave`(D-2)、`onUnload→$destroy`(D-3)
  均在 mock 驱动下走通。D-4(同 id 不同 signature 销毁重建)在 adapter 中以 **TODO
  注释**标记,按任务要求留到正式 `miniapp/` 工程实现,spike 阶段只测单页面单实例。
- v0.2-alpha 库改造主线四步(Step 1~4)+ Step 5 adapter 接入全部完工。后续 A–I
  检查清单需微信开发者工具 + 真机配合,节奏归用户控制,不由本工具自动推进。

### v0.2-alpha 封版收口(2026-05-28,三方复审通过)

GPT validation report — **Registry disposed-reuse fix**:

- **Finding**:库 `scopeRegistry` 按 id 缓存 scope。一旦同 id scope 已 `$destroy`,
  `definePageScope(id)` 命中缓存会复用那个被冻结的死 scope;且旧的 `$destroy` 用
  无守卫的 `registry.delete(id)`,可能误删已被新实例顶替的同 id 条目。上一轮 spike
  靠 test harness 手动删 registry 才让序列隔离通过,恰好掩盖了这个库层 bug。
- **Fix**:库侧双层防御(adapter 仅调 `$destroy`,不碰 registry)。
  1. `definePageScope(id)` 命中缓存时,若 `cached.$disposed` 为真则 `delete(id)` 后
     重建新 scope;active 则照常返回。
  2. `$destroy` 在 `$disposed = true` 之后追加 self-evict,以 `cached === scope` 守卫
     只删自己这个实例,防止删掉已被新实例顶替的同 id 条目。evict 置于销毁链尾部
     (leave → stop → disposed → evict),不动已验证的
     `if (controller.isEntered()) runLeave()` 分支。
  - 两层的关系:层 2 self-evict 是正常路径的主修;层 1(命中 disposed 缓存即重建)
    **覆盖 `$destroy` 未正常执行时的兜底**(例如 evict 因异常未跑完、registry 仍残留
    disposed 条目),保证即便如此也不会把死 scope 交出去。
- **Result**:adapter 拿掉 harness 的 `registry.delete('apply')` 后,序列按
  「场景 → 序列 B → 序列 A」重跑,每段靠库 self-evict 自然隔离,新增对象 identity
  断言复核 disposed scope 不被复用 —— **21/21 PASS,零 warning**,测的是生产路径。
- **D-4 remains deferred**:本修复只解决"disposed scope 不被复用 + self-evict",不等于
  D-4(SPEC §6.5 同 id 不同 routeSignature 主动销毁重建)。D-4 仍按原决策在 adapter
  以 TODO 注释标记,留到正式 `miniapp/` 工程实现。
- 封版:库仓库 `v0.2-alpha-uniapp-spike` 分支打 tag **`v0.2.0-alpha.1`**;CHANGELOG
  `[Unreleased]` 合并为 `[0.2.0-alpha.1] - 2026-05-28`。

---

以下 A–I 检查清单需微信开发者工具 + 真机配合,**封版后不由本工具自动推进**,节奏归用户控制。

按 SPEC §7.1 的九组检查项逐项记录 ✅ / ⚠️ / ❌ 结果。每个 ⚠️ / ❌ 项的具体
表现与处理方式必须紧跟该项写明。

### A. 编译与加载

- [x] miniapp 能 `import` vue-page-scope
- [x] TypeScript 类型定义在 uni-app 项目中正常解析
- [x] 包内 ESM/CJS exports 字段被正确选择
- [x] dev 调试代码不触发小程序端报错
- [x] 微信开发者工具预览 + 真机预览均不报编译错误

**结论:Pass(无 Level 1 / Level 2 fallback)。** adapter 四钩子映射
`onLoad→$init` / `onShow→$enter` / `onHide→$leave` / `onUnload→$destroy`
在真机微信小程序运行时完全对得上 mock 假设。

**三场景关键日志摘要**(真机 Console 过滤前缀 `[A]`):

- **A1 首次进入**(`navigateTo` 到 apply 带 `?activityId=abc`):`onLoad` 触发
  携带正确 query → adapter 调 `$init` → `onShow` 触发 → adapter 调 `$enter` →
  `$status.active` 由 false 翻 true,`$disposed` 全程 false。
- **A2 切微信到后台再回来**:page `onHide` 触发 → adapter 调 `$leave` → `active`
  落 false → page `onShow` 触发 → adapter 调 `$enter` → `active` 回 true。
  这是上轮 mock **序列 A** 的真机闭环 —— `entered⇄left` 环在真实运行时下可反复翻转。
- **A3 `navigateBack` 返回上一页**:**未触发** `onHide`,`onUnload` 直接触发
  (entered 态裸销毁)→ adapter 调 `$destroy` → 库内 `if (controller.isEntered())
  runLeave()` 自动先补一次 leave(日志可见 `[apply.scope] leave() fired` 出现在
  `$destroy` 调用之后)→ `$disposed` 翻 true。这是上轮 mock **序列 B** 的真机闭环
  —— 库支持从 entered 直接销毁,不撞 guard,自动补 leave。

**附带发现**(不影响 A 组判定,记录备查):

1. uni-app **App 级** `onHide`/`onShow` 与 **page 级**钩子是两套独立事件,A2 场景下
   App 级先于 page 级触发。adapter 当前只监听 page 级,App 级保留作未来"区分应用切
   后台 vs 页面被遮挡(被 `navigateTo` 盖住)"的可用通道。v0.1 用不上。
2. `navigateTo` 跳转时旧页面走 `onHide` 但不销毁(保留在栈中);`navigateBack` 时
   旧页 `onShow` 触发。这对后续若有"返回入口页时刷新数据"类需求有参考意义,但与
   adapter 行为无关。
3. 当前环境 `LazyCodeLoading: false`(代码非按需加载,所有 page 模块启动时一次性
   注入)。这是默认安全配置,A 组判定基于此。未来若项目改为 `LazyCodeLoading: true`,
   **B 组(生产构建下 composition 钩子绑定时序)需补一轮验证** —— 按需加载会改变模块
   初始化时机,可能影响 setup 阶段闭包变量的解析时序。

### B. 响应式核心

- [x] `effectScope` / `reactive` / `computed` / `watch` 在小程序端正常运行
- [x] state 顶层代理读写正常
- [x] getter 通过 computed 实现,无需 `.value`
- [x] watch 声明的 handler 能触发

**结论:Pass(无 Level 1 / Level 2 fallback)。** 生产构建(`build:mp-weixin`)下,
composition 钩子绑定时序、setup 闭包变量隔离、scope 实例 identity 全部符合 mock 假设。

**三场景日志摘要**(真机 Console,每场景列出 `setupId` 序列与 `scopeRef` 标记):

- **B1 进入 → 返回 → 再进入**:`setupId` `yx6f4z → vrirw4`,两次进入均 `scopeRef = NEW`。
- **B2 同会话内反复切后台数次后销毁**:同一 `setupId` `nsy2em` 贯穿多次 `onHide`/`onShow`
  翻转,最终 `onUnload` 销毁。`setupId` 在切后台/切回时不变化 —— 验证切后台不触发 setup 重跑。
- **B3 销毁后立刻再进入(连续两轮)**:`51hxcj → qs7sdt → l5y2ah`,每次 re-entry 均
  `scopeRef = NEW`,零 SAME。

**四个观测点全部正向:**

1. 每次页面 mount 触发新 setup(`setupId` 全不同)。
2. `pageQuery` ref 跟随每个 `setupId` 独立新建(无跨 setup 共享)。
3. 所有 re-entry 的 scope identity 均为 `NEW`(disposed-reuse 双层防御在真机生产构建下
   闭环 —— mock 21/21 + 真机端到端)。
4. 切后台反复时 `setupId` 不漂移(运行时不在 active 翻转时悄悄重建页面实例)。

**附带发现**(记录备查):

1. **真机时序观察**:`[A] onUnload disposed=true` 与下一次 `useApplyScopeInMiniapp()
   called in setup` 之间无运行时缓冲 —— 即 destroy 与下次 setup 之间没有 GC 暂停、没有
   框架清理回调。这意味着 `$destroy` 链路必须保持完全同步;若未来给 `$destroy` 加入异步
   清理(例如 watcher 解绑、定时器清理),需确保其在 evict registry 之前同步跑完,否则
   会出现"前一个 scope 异步 leave 未完、后一个 scope 已开始 init"的并发窗口。当前实现
   完全同步,满足该约束。
2. 生产构建(esbuild + 微信小程序运行时)未对 setup 闭包做共享 inline,每次 mount 独立
   持有 `pageQuery` ref —— 这是 B 组判定的底层前提,与 `LazyCodeLoading: false` 共同支撑
   当前结论。

### C. Owner 模型与依赖注入

- [x] setup 内 `useApplyScopeInMiniapp()` 能创建 scope 并 provide
- [x] 子组件 `injectPageScope()` 能拿到 scope
- [x] 同一 scope id 重复调用复用实例(不重复触发 init)

**结论:Pass(无 Level 1 / Level 2 fallback)。** provide/inject 在微信小程序真机运行时
跨组件边界成立,子组件 `injectPageScope()` 拿到的就是页面 owner 那一个 scope 实例,
init 真机单跑。

**阶段一(mock 层,已完成 2026-05-29):13/13 断言 PASS,零非预期 warning。**
零库改动(库停 `v0.2.0-alpha.1`)。验证脚本
`src/__verify__/groupC-owner-di.ts`(命名 `groupC-`,与已封版 Step 划开);`run.mjs`
把 uni-app mock 的 alias 条件从 `step5` 扩到 `groupC`(复用同一份 `step5-uni-app-mock`)。
mock 用真实 `@vue/runtime-core` 的 provide/inject,在父 setup → 子 setup 嵌套里跑
(两个组件实例上下文,而非单 setup)。

断言覆盖:①父 setup `useApplyScopeInMiniapp()` 创建 scope A 并 provide ②子 setup
`injectPageScope()` 拿到 `=== A`(对象 identity)③页面内第二次
`useApplyScopeInMiniapp()` `=== A`(registry-active 命中复用,**清单第 3 项字面验证**)
④第二次调用不触发 init(沿用 Step 4/5 的 init 副作用代理:`$source.routeSignature`
只被写一次,未二次覆盖;不访问私有 `_initialized`)⑤–⑪附加验证(见附带发现)。

**阶段二(真机层,已完成 2026-05-29):Pass。**
工装:`SpikeCChildProbe.vue`(C 组专用 probe 子组件,带 Spike/Probe 标记,不进正式
`miniapp/`;setup 内 `injectPageScope()` + 打 `[C]` identity 日志)+ `spike-c-scope-tag.ts`
(给 scope 对象分配可读 tag 供真机比对 identity)。apply 页在 owner 拿到 scope 那刻
打 `[C]` provide 日志,并挂两个 `SpikeCChildProbe` 实例(C3 多子组件)。
`pnpm build:mp-weixin` 通过。环境前提与 A/B 一致:`LazyCodeLoading: false`、基础库
3.16.1、iOS 17.2.1、微信 8.0.73。

**真机日志摘要**(真机 Console 过滤前缀 `[C]`):

- **C1 首次进入 + C3 多子组件**:`[C] page owner scope (provided) c-scope-1` →
  `[C] inject got scope c-scope-1 probe=probe-A disposed=false` →
  `[C] inject got scope c-scope-1 probe=probe-B disposed=false`。三处 identity 全为
  `c-scope-1` —— owner 与两个 probe 是同一 scope 对象。日志顺序 owner-provided 先于两条
  inject,证实页面 setup 的 provide 早于子组件 setup 的 inject,时序在
  `LazyCodeLoading: false` 下稳定。
- **C2 init 单跑(主验,贴业务真实路径)**:`[apply.scope] init() via context abc activityId=abc`
  仅出现一次,`$source.routeSignature` 由空一次写成 `activityId=abc`,无二次覆盖 ——
  init 真机单跑确认。**未走第二次 `useApplyScopeInMiniapp()`。**
- **顺带闭环(与 A 组一致)**:`onLoad → init() via context`(D-1 context 喂 query)→
  `onShow → $enter → setInterval` 起,`$status.active` 翻 true,页面
  `counter (interval driven)` 自增 —— 证实 enter 的 interval 真机正常运行。

**附带发现**(记录备查):

1. **C3 多子组件场景为「附加验证,扩展自清单第 3 项」** —— SPEC §7.1 C 组清单原文只列
   「同一 scope id 重复调用复用实例」,C3「多个子组件 inject 同一 scope」是对该项的扩展
   验证,非清单原文。子组件只验 DI 通路本身(identity 相同即够)。
2. **库对误用 `useApplyScopeInMiniapp()` 当 inject 有 dev 提示(warning #1)** —— 单 owner
   模型下,第二次调用命中 registry-active 分支会打 dev warning「scope "apply" 已存在…
   子组件请使用 `injectPageScope()`」(阶段一 mock 已验)。本次真机 C2 走业务真实路径
   (子组件 inject),未触发第二次调用,故真机未复现此 warning —— 符合预期。
3. **warning #2 真机未触发** —— mock 层观察到的「第二次 `useApplyScopeInMiniapp()` 致
   adapter 重复注册 uni `onLoad`、单次 load 触发两次 `$init`、第二次撞 Step 3 幂等守卫」
   一链,本次真机 C2 未走第二次调用路径,故未触发、未复现。该 mock/真机差异悬念
   (uni `onLoad` 单回调覆盖 vs 多回调广播)留待后续需要时验,**不进 C 组 Pass/Fail 判定**。
4. **响应式跨组件读 state** —— 本次只验 DI 通路本身,未专门验子组件读 `scope.state` 的
   响应式,留作未来附带。

### D. 生命周期映射(最关键)

- [x] **`onLoad` 与 setup 的执行时序确认**(spike 第一优先级)
- [x] `onLoad` 能拿到路由参数并喂给 scope
- [x] `onPageShow` 能触发 `scope.$enter`
- [ ] ⚠️ **`onPageShow` 早于 `onLoad` 触发的情况下,enter 能正确排队等待 init 完成**
  —— **不勾 ✅。库不支持排队**:created 态 `$enter` 直接放行,无 pending/flush。标为
  ⚠️ limitation(见下「Limitation」节),以 mock 组 2 坐实库层行为。此逆序在标准 uni-app
  page 生命周期不发生(`onLoad` 保证先于首次 `onShow`),v0.1 不构成实际风险,非阻塞。
- [x] `onPageHide` 能触发 `scope.$leave`(暂停语义,不销毁)
- [x] `onUnload` 能触发 `scope.$destroy + effectScope.stop`
- [x] `onPageHide` 后 `$setInterval` 已清理或暂停
- [x] hide 后再 show 时 scope 状态保持,enter 重新执行

**结论:Pass(无 Level 1 / Level 2 fallback)。** 八项中七项真机/mock 通过;唯
「onShow 早于 onLoad 排队」一项库不支持,如实标 ⚠️ limitation(非假勾),其余项全通过故
不阻塞 D 组整体 Pass。生命周期四钩子映射(`onLoad→$init` / `onShow→$enter` /
`onHide→$leave` / `onUnload→$destroy`)在真机正向路径成立;leave 暂停语义(interval 主动停)、
裸销毁补 leave 真机闭环;逆序排队的库层行为由 mock 坐实。

**阶段一(mock 层,已完成 2026-05-29):28/28 断言 PASS,全程零 warning。**
零库改动(库停 `v0.2.0-alpha.1`)、零 adapter 改动。验证脚本
`src/__verify__/groupD-lifecycle.ts`(命名 `groupD-`,与已封版 Step 划开);`run.mjs`
把 uni-app mock 的 alias 条件扩到含 `groupD`(复用同一份 `step5-uni-app-mock`,
`triggers.load/show/hide/unload` 手动驱动)。五组覆盖:①onLoad/setup 时序 ②onShow 早于
onLoad(逆序,真机做不到)③onHide→leave 暂停 ④onUnload→destroy ⑤销毁重建 identity。
组 3/4 的 interval 验证用**测试侧 fake timer**(覆盖 `globalThis.setInterval/clearInterval`
拨钟,未改 adapter/库的 interval 实现)。

**阶段二(真机层,已完成 2026-05-29):Pass。** 零新增工装(沿用 apply 页现有 `counter`
探针 + `navigateBack` 按钮 + adapter `[A]/[adapter]/[apply.scope]` 日志)。
`pnpm build:mp-weixin` 通过。环境前提与 A/B/C 一致:`LazyCodeLoading: false`、基础库
3.16.1、iOS 17.2.1、微信 8.0.73。

**真机三场景日志摘要**(微信开发者工具导入 `dist/dev/mp-weixin`,Console 全量,关注
`[A]` / `[adapter]` / `[apply.scope]` 前缀):

- **D1 进入时序(组 1)**:进 apply 页(带 `?activityId=abc`),日志顺序
  `[B] setup fired` → `[adapter] uni onLoad fired (query={activityId:"abc"})` →
  `[apply.scope] init() via context activityId=abc` → `[adapter] onShow → $enter` →
  `[apply.scope] enter() fired, starting setInterval(1s)` → `[A] onShow $status.active=true`。
  坐实 setup 先于 onLoad、init 由 onLoad 触发、enter 由 onShow 触发。
- **D2 onHide 暂停 → interval 停 → onShow 重建(组 3,counter 探针)**:`onHide → $leave →`
  `[apply.scope] leave() fired → $status.active=false`,切回 `onShow → $enter →`
  `starting setInterval(1s)`(**第二次**)`→ active=true`。**counter 实测**:后台前
  `counter=5`,切后台停留 12 秒,切回后 `counter` 从 5 **平滑续增**(5→6→7,无跳变)。
  判定:`runLeave` 内 `clearAllIntervals()` 已 clear 旧 interval(12s 冻结后**无补偿跳变**
  可证),`$enter` 重建新 interval(日志**双次** `starting setInterval` 可证);`counter`
  是 scope state、不随 leave/enter 归零,故续增而非归零 —— **预期行为,interval 计时器与
  counter 状态变量是两个独立概念**。坐实核实点 2「leave 主动 clear、enter 重建」+ 暂停语义成立。
- **D3 onUnload 销毁 → interval 停(组 4,navigateBack 探针)**:进页 → `counter` 自增 →
  `navigateBack`(entered 态裸销毁)→ `[adapter] uni onUnload fired → scope.$destroy()` →
  `[apply.scope] leave() fired`(**库自动补 leave,排在 destroy 之后**)→
  `[A] onUnload $status.active=false $disposed=true`。坐实裸销毁补 leave + interval 随销毁停
  (`clearAllIntervals` 兜底);与 A3 一致,本次 D 组名下复核。

**Limitation(D 组重点产出):`onShow` 早于 `onLoad` 时库不排队,created 态 `$enter` 静默放行。**

1. **库层行为**:库对「onShow 早于 onLoad」**不排队、不告警**。created 态(`$init` 未跑)
   调 `$enter` 会被**直接放行**(`runEnter` 守卫只挡 `$disposed`/已 `_entered`,不读
   `_initialized`),enter 在未 init 的 scope 上跑副作用,此时 `$getContext()` 拿到的是 init
   前的空 query `{}` 而非路由参数。这是**静默错误风险**(非抛错,比抛错更难发现):enter
   逻辑若依赖路由参数会拿到空值,且 init 完成后 enter **不补偿重跑**(`_entered` 独立于
   `_initialized`)。
2. **为何 v0.1 不构成实际风险**:此逆序在标准 uni-app page 生命周期**不发生** ——
   `onLoad` 保证先于首次 `onShow`(A 组附带发现 1 已记 page 级钩子时序)。故现状安全。
3. **封版后加固候选**:正式 `miniapp/` 阶段若引入**非标准启动路径**(如特定分享进入 /
   冷启动 / 预加载等可能打乱钩子顺序的场景),需在库 controller 给 created 态 `$enter` 补
   守卫(`warn`+忽略,或 pending-flush 排队)。**属架构性改动,Step 5 封版边界外,留决策**
   —— 已记入「库可改进点」节,不在此重复展开。
4. **依据**:mock 组 2 断言 #6–#10(真机无法制造逆序,只能 mock 坐实)。

**附带发现**(记录备查):

1. **组 3 测试侧 fake timer 手法值得记** —— happy-dom 的 `setInterval` 是真实 Node 墙钟
   timer 不可拨快;库 `$setInterval` 调用裸全局 `setInterval`。故在**测试侧**覆盖
   `globalThis.setInterval/clearInterval`、把回调收表由 `fakeClock.tick(n)` 手动触发,即可
   可观测地钉死 interval 行为,**不改 adapter/库的 interval 实现**。E 组验异步可复用此手法。
2. **E 组分界明示** —— `effectScope.stop()` 释放 watch/computed 订阅、销毁后异步回写不崩,
   **归 E 组,D 组未验**。组 4 只验 destroy 调用 + interval 停 + 补 leave。
3. **interval 清理路径(核实点 3 结论)** —— enter 起的 interval 由库 `_intervals` 数组托管,
   经 `clearAllIntervals()` 清理,**独立于 `effectScope.stop()`**。`clearAllIntervals()` 在
   `runLeave`(leave 暂停)与 `$destroy`(销毁兜底)两处都调;`effectScope.stop()` 只 stop
   init 钩子及 plugin 在 effectScope 内注册的 watch/computed,不管 interval。

### E. 异步与销毁

- [x] scope 销毁后异步回写不崩溃
- [x] `effectScope.stop()` 实际触发,响应式订阅被释放
- [x] 异步 action 返回的 `$loading` 自动归位

**结论:Pass(无 Level 1 / Level 2 fallback)。** 三条 mock 全 PASS(31/31 断言,
commit `0cf48fe`)、真机全闭环。销毁后裸异步回调真机回来且不崩,`$loading` resolve/reject
双路径真机肉眼归位,`effectScope.stop()` 释放订阅由 mock 决定性坐实 + D 组 interval 真机旁证。

**阶段一(mock 层,已完成 2026-05-31):31/31 断言 PASS,恰 1 条预期 warn(精确匹配 + 标注)。**
零库改动(库停 `v0.2.0-alpha.1`)、零 adapter 改动。验证脚本
`src/__verify__/groupE-async-destroy.ts`(命名 `groupE-`,与已封版 Step 划开);`run.mjs`
把 uni-app mock 的 alias 条件扩到含 `groupE`(复用同一份 `step5-uni-app-mock`)。裸 `setTimeout`
用测试侧 `globalThis.setTimeout/clearTimeout` 覆盖 + 手动 tick 坐实(D 组 fake timer 手法复用);
reject 路径用 mock 层临时 reject action 对库 `$loading` 行为断言。

- **断言分布**:第 1 条拆两子场景 —— 1a-guarded(`counter` 顶层 key,守卫短路)#1–10、
  1b-unguarded(`$source` 容器,stop 兜底)#11–16;第 2 条(`effectScope.stop` 释放订阅)
  #17–24;第 3 条(`$loading` 双路径)#25–29。
- **唯一预期 warn**:`[vue-page-scope] scope "apply" 已销毁,忽略对 "counter" 的写入`
  (1a 守卫打,脚本精确匹配 + 断言仅此 1 条)。

**阶段二(真机层,已完成 2026-06-01):Pass。** 探针:apply 页 `simulateAsyncWrite`(裸
`setTimeout` 1.5s resolve)、`simulateAsyncReject`(裸 Promise 1.5s reject)两个按钮 + 实时
显示 `$loading.simulateAsyncWrite` / `$loading.simulateAsyncReject` 两行(探针,不进正式
`miniapp/`)+ `navigateBack`。生命周期注册四钩子零改动,diff 只落 adapter actions 区(加
reject 探针)+ apply 页(按钮/显示)。`pnpm build:mp-weixin` 通过。环境前提与 A–D 一致:
`LazyCodeLoading: false`、基础库 3.16.1、iOS 17.2.1、微信 8.0.73。

**真机场景日志摘要**(微信开发者工具导入 `dist/dev/mp-weixin`,Console 关注
`[A]` / `[adapter]` / `[apply.scope]`):

- **E1 销毁后裸异步回调(第 1 条主验)**:进 apply 页(`?activityId=abc`),点
  `simulateAsyncWrite`(`simulateAsyncWrite start 1500`)→ 立刻 `navigateBack`
  (`App route: openType: navigateBack`)→ `onUnload` → `scope.$destroy()` →
  `leave() fired`(entered 态裸销毁,库自动补 leave,排 destroy 之后,与 A3/D3 一致)→
  `onUnload $status.active=false $disposed=true`。回到 index 页约 1.5s 后:
  `simulateAsyncWrite done, counter = 1` —— 裸 `setTimeout` 回调真机确实回来(运行时未随
  `onUnload` clear 裸 timer),小程序无崩溃、无红屏,回 index 后可正常操作。`counter` 停在
  interval 销毁前累计值(1),回调体 `+100` 未写入。
- **E3 `$loading` resolve 归位(第 3 条)**:点 `simulateAsyncWrite`,页面
  `$loading.simulateAsyncWrite` 由 `(未触发)` → `true`(调用中)→ 1.5s resolve 后 `false`
  (归位),`true→false` 真机肉眼可见。
- **E3 `$loading` reject 归位(第 3 条)**:点 `simulateAsyncReject`,`$loading.simulateAsyncReject`
  `(未触发)` → `true` → 1.5s reject 后 `false`(归位)。坐实库
  `Promise.resolve(result).then(finishLoading, finishLoading)` reject 路径也归位。控制台
  `Uncaught (in promise) Error: x` 为探针故意 reject,预期内。

**真机与 mock 的一处差异(如实标注,不阻塞 Pass)**:mock 1a 中,销毁后写 `counter` 命中
`$disposed` setter 守卫、短路 + 打预期 warn。真机 E1 中,`counter` 停在 1(未被回调 `+100`
写入)——「写不进」的直接证据成立,但守卫 warn(`已销毁,忽略对 "counter" 的写入`)在真机
All/Warn tab 未观测到复现。据此:E 组第 1 条「销毁后异步回写不崩」真机闭环成立(回调回来 +
counter 未被污染 + 不崩,三事实齐),守卫短路这一机制层的直接证据仍以 mock 精确匹配为准,
真机未复现 warn 如实记录,不硬判「守卫真机生效」。这是 A–D 期间真机/mock 出入时一贯的处置:
以真机实际观测为准,差异如实标。

**附带发现**(记录备查):

1. **第 2 条 computed 语义校正**:`effectScope.stop()` 只断 computed 作为 reactive effect 的
   订阅(不再 push 通知 watcher),不冻结其惰性 getter —— destroy 后主动读 `.value` 遇脏依赖
   照常 lazy 重算(mock 实测 2→1998)。故「stop 释放订阅」的决定性证据落在 watch 不再触发
   (第 2 条①),computed 那条如实断言「惰性读会重算」。这是 Vue 的正确语义,非 stop 失效。
   E 组真机未单独复验 computed(按原计划靠 D2 interval 旁证 stop 链路)。
2. **微信框架自身 warning**:真机首页回流时观察到
   `21 listeners of event WindowInfoChanged ... possibly causing memory leak` —— 这是微信运行时
   `WindowInfoChanged` 监听器堆积,**非 vue-page-scope 打的**,与 adapter/库行为无关,记录排除。

### F. 浏览器 API 守卫

- [x] 库内任何 `window` / `document` / `localStorage` 访问都有 `typeof xxx !== 'undefined'` 守卫
- [x] devtools 挂载点在小程序端不触发

**结论:Pass(无 Level 1 / Level 2 fallback)。** 库 + adapter 浏览器全局触点源码审计全 ✅,
真机 Error tab 无任何 ReferenceError 类报错。SPEC F-1 偏差(§「SPEC 偏差清单」)标的「提前 ✅」
正式收口。

**F 组性质与 A–E 不同**:验的是「库/adapter 不触碰小程序端缺失的浏览器全局」,属源码静态属性 +
编译期/运行时探测,**非运行时行为/时序**。故 **F 组不走 mock 阶段** —— mock 在 happy-dom 下有
`window`/`document`,会消解「小程序端无这些全局」的前提、产生假阳性。F 组主证据为**源码审计(回读)
+ 真机预览无报错**。

**回读核实(库 src + dist 字节级双核对 + adapter)**:实际运行产物经 `node_modules/vue-page-scope`
symlink → 库仓库,adapter `import 'vue-page-scope'` 经 `package.json` `exports` 解析到
`dist/index.esm.js`(**非** `src/index.js`)。回读已逐行核对 `src/index.js` 与 `dist/index.esm.js`
两守卫块字节级一致。

- **`window`**:库内唯一触点 `src/index.js:67-68`(dist `:164-165`),
  `if (isDev && typeof window !== 'undefined') { window.__VUE_PAGE_SCOPE__ = {...} }` ——
  `typeof window` 守卫 + `isDev` 前置短路,双重拦截。
- **`isDev` 路径**:`src/index.js:44-51`,运行时 `typeof process !== 'undefined' && process.env && ...`
  探测,整段包 `try/catch`。**非编译期内联,是运行时 `typeof` 探测** —— 小程序端 `process` 不存在 →
  `typeof` 返回 `'undefined'` → `isDev=false`,且 `try/catch` 兜底。库在小程序端**不真访问 `process`
  的属性**(`typeof` 不触发属性读取),`warn()` 全静默、devtools 挂载整段被 `isDev` 短路跳过。
- **devtools 挂载点**:`window.__VUE_PAGE_SCOPE__` 挂载块(`src/index.js:66-78`)整体被
  `if (isDev && typeof window !== 'undefined')` 包住,小程序端整段跳过、零裸访问、零抛错。块内只引用
  模块内 `scopeRegistry`(Map),`get scopes()` getter 不连带访问 `document` 或其他浏览器全局。
- **`document` / `localStorage` / `sessionStorage` / `navigator` / `global` / `globalThis`**:库
  src + dist + adapter 三处 grep 全零命中,完全未触碰。
- **adapter 侧**(`page-scope-uniapp/` `index.ts` / `bridge.ts` / `lifecycle.ts`):六类浏览器/Node
  全局零命中,无裸访问、无待修项。adapter 只用 vue(`shallowRef`)、`@dcloudio/uni-app`(四生命周期)、
  库(`definePageScope`)、及小程序原生支持的通用 API(`setTimeout`/`Date.now`/`Math.random`/`console`)。

**真机确认(复用 E 组 build `983cdb9`,无新探针)**:微信开发者工具导入 `dist/dev/mp-weixin`,进
apply 页,vConsole Error tab 无任何 `ReferenceError` / `xxx is not defined` 报错。环境前提与 A–E
一致:`LazyCodeLoading: false`、基础库 3.16.1、iOS 17.2.1、微信 8.0.73。本组真机是对 A 组
「编译加载不报错 + dev 调试代码不触发小程序端报错」(A 组清单第 4 项 ✅)的**专项复核**,聚焦 Error tab。

**附带说明**(记录备查):

1. **timer 非守卫范围**:库 `$setInterval`/`clearInterval`(`src/index.js:419-440`)为裸调用、
   未做 `typeof` 探测,但 `setInterval`/`clearInterval` 是 ECMAScript 宿主通用 timer、微信小程序运行时
   原生提供(A–E 真机 interval 一直正常),不属 `window`/`document` 这类小程序端会缺失的 DOM 全局,
   不构成 ReferenceError 风险。**不计入浏览器全局守卫范围,不标 limitation。**
2. **库 `package.json` version 待对齐**(收尾处理,F 组不动):库 `package.json` 标 `version: 0.1.1`,
   与封版 git tag `v0.2.0-alpha.1` + CHANGELOG `[0.2.0-alpha.1]` 不一致,疑为 version 字段未随 tag
   更新。不影响 F 组判定(F 组验守卫,与版本号无关),记为待办,留 A–I 全部跑完、库收尾时统一对齐,
   F 组阶段不改 `package.json`。

### G. Scope ID 冲突

- [x] 同一页面被 push 两次的行为已知
- [ ] ⚠️ **不同 routeSignature 触发销毁旧 scope 重建新 scope 的逻辑生效** —— **不勾 ✅。
  该逻辑 = SPEC §6.5,属 D-4,deferred,未实现**(adapter 以 TODO 注释标记)。标为
  ⚠️ limitation(见下「Limitation」节),mock 断言 6/7-meta + 真机 G-真机1/2 坐实库当前
  无任何 destroy-rebuild。
- [ ] ⚠️ **dev 环境 error 文案正确打印** —— **不勾 ✅。§6.5 error 文案绑定在 destroy-rebuild
  上,D-4 不做则库代码中根本无此文案、无调用点**(G 组开组回读 grep 零命中 + mock 断言 7
  运行时零冲突 error 坐实)。标为 ⚠️ limitation,非假勾,与第 2 项同根。

**结论:Pass(无 Level 1 / Level 2 fallback)。** 三项中一项 ✅(同页二次 push 行为已知)、
两项 ⚠️ limitation(destroy-rebuild + §6.5 error 文案,均 = D-4 deferred,如实标非假勾)。
单实例路径干净;类 B 并发缺口 = D-4 deferred,如实记 limitation。处置同 D 组「onShow 早于
onLoad」、E 组「守卫覆盖不全」——库无该能力 = 记 limitation 的理由,不是补它的理由。

**G 组要钉死的两类场景**:
- **类 A·时序型**(旧实例已 `$destroy` → registry self-evict → 再进同页干净建新):B 组 +
  groupC/groupD 已闭环,G 组只轻量复核(mock 断言 8),不重测。
- **类 B·并发型**(旧实例未销毁、onHide 留栈,同页不同 query 二次 push → 第二实例命中
  registry-active 静默复用旧 scope → context 仍指实例 1 的 stale pageQuery → 实例 2 的
  `$init()` 撞幂等守卫 + dev warning,query 进不去。无 destroy-rebuild、无 §6.5 error):
  **这就是 D-4 缺口本体**,G 组主验。

**阶段一(mock 层,已完成 2026-06-02):26/26 断言 PASS,恰 2 条预期 warning(精确匹配),
零非预期 warning、零冲突 error。** 零库改动(库停 `v0.2.0-alpha.1`)、零 adapter 改动。
验证脚本 `src/__verify__/groupG-scope-id-conflict.ts`(命名 `groupG-`,与已封版 Step 划开);
`run.mjs` 把 uni-app mock 的 alias 条件扩到含 `groupG`(复用同一份 `step5-uni-app-mock`)。
`step5-uni-app-mock` 增量导出 `hooks` 只读快照 —— 类 B 两 page 实例各自注册 onLoad 到共享
`loadHooks`,按注册边界切片精确触发实例 2 那一条 onLoad(忠实「实例 2 的 onLoad 携新 query
触发」,不让实例 1 的 onLoad 跟着重跑),不改既有 `triggers`/`onXxx` 行为,其余组不受影响。

- **类 B 主链路**:owner1 `mountOwner()` → `load({abc})` → init 跑、`$source` 写成
  `activityId=abc`、`show()` → enter(留栈不销毁)。owner2 第二次 `useApplyScopeInMiniapp()`
  (**不传 injected,走 owner 路径**,避免 active 命中支的 injected-ignored warning 污染口径)
  → 命中 active 缓存复用 owner1 scope → owner2 的 `load({xyz})` 调 `$init()`。
- **核心断言 7-meta(G 组核心句)**:库对类 B 的**全部反应集合** = `{dup-owner ×1,
  init-once ×1}`,集合内**无任何** signature 比对 / conflict 检测 / destroy-rebuild / §6.5
  error 输出(一条复合断言钉死:`dupOwner===1 && initOnce===1 && injected===0 &&
  other===0 && conflictError===0 && destroyCall===0`)。**这是 G 组核心结论:库把「路由冲突」
  降维成「API 误用提示」,D-4 缺口如实暴露。**
- **断言 1(identity 复用)**:owner2 二次调用 `=== scope1`(active 复用,对象 identity,
  日志 `scopeRef=SAME`)。
- **断言 4/4b(stale)**:owner2 `$init()` 命中幂等守卫后,`$source.routeSignature` 仍
  `activityId=abc`、`activityId` 仍 `abc` —— 实例 2 的新 query `xyz` 写不进。
- **断言 5(stale 另一面)**:`$getContext()` 反映 owner1 的 pageQuery(`abc`),非 owner2 的
  `xyz` —— `options.context = () => pageQuery.value` 闭包绑定到**创建 scope 那次 setup
  (owner1)的 pageQuery ref**;scope 被 owner2 复用,但 context getter 仍指 owner1 的
  pageQuery。owner1/owner2 的 pageQuery 是两个独立 ref,绑定关系确定,故作硬断言(非降级)。
- **断言 6(无 destroy)**:类 B 全程无 `$destroy` 被调用、`registry["apply"]` 始终是
  scope1、scope1 始终未 disposed —— 无销毁重建。
- **断言 2a/2b(两条预期 warning 拆分)**:2a —— owner2 二次调用恰打 1 条 dup-owner warning
  (`scope "apply" 已存在…请用 injectPageScope()`,缺口指纹,非杂音);2b —— owner2 **不打**
  injected-ignored warning(未传 injected,守住 owner 路径构造前提)。
- **预期 warning 恰 2 条(精确匹配文案)**:① dup-owner(owner2 二次 `useApplyScopeInMiniapp()`
  命中 active 缓存 `isFirstBinding=false` else 支)② init-once(owner2 onLoad 二次 `$init()`
  命中 Step 3 幂等守卫)。两条同根于「类 B 第二次 owner 调用」,与 groupC 口径自洽。
- **类 A 轻量复核(断言 8)**:scope1 `$destroy()`(entered 态裸销毁,库自动补 leave)→
  self-evict 摘出 registry → 再 `definePageScope('apply')()` 返回**全新 scope(!== scope1)**、
  初始未 disposed。B 组已闭环,G 组只为名下自洽。

**阶段二(真机层,已完成 2026-06-02):Pass。** 探针:apply 页新增「同页二次 push」按钮
(`navigateTo apply?activityId=xyz`,展示层探针,不进正式 `miniapp/`);stale 复用现有
`$source.activityId` / `routeSignature` 展示行,无需新增只读文本。生命周期注册四钩子零改动。
`pnpm build:mp-weixin` 通过。环境前提与 A–F 一致:`LazyCodeLoading: false`、基础库 3.16.1、
iOS 17.2.1、微信 8.0.73。

- **G-真机1 同页二次 push 起第二实例**:进 `apply?activityId=abc`(实例1)→ 不返回,点
  「同页二次 push」按钮 → `navigateTo apply?activityId=xyz`。实例1 走 `onHide` 留栈不销毁;
  第二实例**新 setupId**(`[B] setup fired` 打出与实例1 不同的 setupId)、`scopeRef=SAME`
  (命中 registry-active 复用 owner1 的 scope)、`onLoad` 拿到 `xyz`、`onShow → enter →
  active=true`。**uni-app 运行时允许同页同 id 两实例压栈、第二实例 setup 二次真跑 —— 真机
  坐实**(mock 用 `triggers` 手工造的链路,真机确认 uni-app 自己就这么走,非 mock 假设)。
- **G-真机2 stale 肉眼坐实**:第二实例 `onLoad` 的 query 是 `xyz`,但页面显示
  `activityId: abc` / `routeSignature: activityId=abc`(复用 owner1 scope+context,context
  闭包绑 owner1 pageQuery)。**与 mock 断言 4/5 真机互证** —— 实例 2 的新 query 写不进被复用
  的 scope。
- **G-真机3 不崩 + 回退**:第二实例 `navigateBack` 回实例1 → `onUnload → $destroy →
  $disposed=true`,页面正常、无红屏、无 ReferenceError、vConsole Error tab 无报错。**不崩
  达成。**

**Limitation(G 组重点产出):库以单 owner 模型 + 反模式提示覆盖同 id 复用;routeSignature
级冲突的销毁重建(SPEC §6.5)属 D-4,deferred。**

1. **库层行为(中性陈述,不写负面)**:库以**单 owner 模型 + 反模式提示**(dup-owner warning)
   覆盖同 id 复用 —— 同页同 id 二次 push 时,第二实例命中 registry-active 静默复用 owner1 的
   scope,库打一条「你是不是该用 `injectPageScope()`」的反模式提示,**把「路由冲突」理解成
   「你用错了 API」而非「路由变了需销毁重建」**。这条 warning 出现的位置(反模式劝退)恰是
   D-4 缺口的指纹。
2. **routeSignature 级冲突的销毁重建 = D-4,deferred**:SPEC §6.5「同页面不同活动 push 时
   销毁旧 scope 重建新」属 D-4(keyed instance / 并发多实例),**adapter 以 TODO 注释标记**
   (`lifecycle.ts:97-100`),留正式 `miniapp/` 工程实现。spike 阶段只测单页面单实例。
   §6.5 dev error 文案绑定在 destroy-rebuild 上,D-4 不做则库代码中**根本无此文案、无调用点**。
3. **真机独有发现 —— 共享 scope 连带销毁 + enter 撞 disposed 静默(counter 冻死)**:
   G-真机3 中,第二实例与第一实例**共享同一 scope**(`scopeRef=SAME`);第二实例
   `navigateBack` 销毁了该共享 scope。回到第一实例时其 `onShow` 触发、adapter 调 `$enter()`,
   但 scope 已 disposed → `$enter` 撞库 disposed 守卫**静默放不进**(日志
   `[A] onShow active=false disposed=true setupId=...` 坐实),interval 不重建,`counter`
   (interval 驱动)冻死。**这是 singleton 模型下「销毁任一实例 = 共享 scope 对两实例都死」
   的真机演示,正是 SPEC §6.5 要 keyed instance 的理由。记 limitation,不改。**
4. **warning 真机复现**:真机 Warn tab 未专门采集,All tab 未见 dup-owner / init-once 两条
   复现;机制层证据以 mock 精确匹配为准,真机未见复现**如实记录,不硬判**(同 E 组守卫 warn
   真机未复现的处置 —— 以真机实际观测为准,mock/真机出入如实标)。

**附带说明(记录备查)**:

1. **真机 onLoad 单/多回调悬念(只观察不展开)** —— groupC 附带发现 #3 留过的悬念(真机
   uni-app `onLoad` 是单回调覆盖还是多回调广播)。G 组真机第一次有「同页两实例真实压栈」
   场景,顺带观察第二实例 `onLoad` 触发时 `$init` 被调几次、init-once warning 出现几条。
   **只记日志,不展开验、不下结论** —— 展开就滑向 D-4 的并发实例语义。
2. **类 B 的 dup-owner warning 是缺口画像的正面证据,非容忍的杂音** —— 与 groupC 把它记为
   「预期 duplicate-call 家族」自洽。它证明库把同 id 复用当 API 误用提示处理,正是 D-4 指纹。
3. **`bridge.ts` 死代码(确认,G 组不动)** —— adapter 草稿期的
   `page-scope-uniapp/bridge.ts`(`makeRouteSignature` / `createAdapterInitGuard`)经
   `index.ts` re-export,但 adapter `lifecycle.ts` **不 import、不引用**(Step 5 已记「草稿期
   bridge.ts 在新 adapter 中不再被引用」)。G 组 grep 复核确认为死代码 —— **记为待办,留 A–I
   全跑完、库/adapter 收尾时统一处理,G 组不动**。
4. **库 `package.json` version 待对齐(确认,G 组不动)** —— 库 `package.json` 标
   `version: 0.1.1`,与封版 git tag `v0.2.0-alpha.1` + CHANGELOG `[0.2.0-alpha.1]` 不一致
   (已在 F 组附带说明 2 记录)。**记为待办,留 A–I 全跑完、库收尾时统一对齐,G 组不动**。

### H. 页面跳转场景

- [x] **`navigateTo` 进入 apply 页时生命周期顺序符合预期** —— ✅ **引用既有结论,不重跑**。
  A 组 A1(首次 `navigateTo ?activityId=abc`:`onLoad→init→onShow→enter`,见 A 节
  「三场景关键日志摘要」)+ G-真机1(`navigateTo ?xyz` 起第二实例完整序列,见 G 节阶段二)
  已完整覆盖。
- [x] **`navigateBack` 离开 apply 页时触发 `onUnload`** —— ✅ **引用既有结论,不重跑**。
  A 组 A3(`navigateBack` 未触发 `onHide`、`onUnload` 直接触发、裸销毁补 leave)+ D 组 D3
  + G-真机3(`navigateBack→onUnload→$destroy→$disposed=true`)已完整覆盖。
- [x] **`redirectTo` / `reLaunch` 场景下 `onHide` / `onUnload` 行为已知** —— ✅ **H 组唯一真机
  新验**,结论见下真机段。

**结论:Pass(无 Level 1 / Level 2 fallback)。** 三项全 ✅:①② 引用 A/G 既有结论(不重跑),
③ redirectTo/reLaunch 关闭语义真机新验。redirectTo/reLaunch 旧页销毁走的是 A3/G-真机3 已验的
**同一条 destroy 链**(`$destroy→leave→stop→disposed→self-evict`),无新机制、无新缺口。

**H③ 真机段(已完成 2026-06-02):Pass。** 探针:index 页 `redirectTo apply?activityId=rdr` /
`reLaunch apply?activityId=rel` 两按钮(`rdr`/`rel` 区分来源,展示层探针,不进正式 `miniapp/`,
带 `[H]` 日志);apply 页现有探针复用。`pnpm build:mp-weixin` 通过。环境前提与 A–G 一致:
`LazyCodeLoading: false`、基础库 3.16.1、iOS 17.2.1、微信 8.0.73。

- **H-真机1 redirectTo**:index 页 `redirectTo apply?activityId=rdr` → apply 正常进入。
  日志:`[H] redirectTo` → `[B] setup fired setupId=k38csj` `scopeRef=NEW` →
  `[adapter] onLoad query={activityId:"rdr"}` → `[apply.scope] init() via context rdr` →
  `onShow → $enter → starting setInterval(1s)` → `[A] onShow $status.active=true
  $disposed=false`。页面显示 `activityId: rdr` / `routeSignature: activityId=rdr`、counter
  自增。**新页进入序列真机坐实、全新 scope、不崩。** redirectTo 替换的 **index 页无
  page-scope、无 `[A]/[adapter]` 探针**,其 `onUnload` 无 scope 日志可观测 —— 按 uni-app /
  微信官方「redirectTo 销毁当前页」语义记(**诚实标注:此段「源页销毁」证据来自官方语义而非
  index 探针**,index 页本就不持 scope,无从用探针佐证)。
- **H-真机2 reLaunch**:apply(rdr) 点 `reLaunch apply?activityId=rel`(清空整栈重启)→ 新
  apply 正常。日志:`[H] reLaunch` → `setupId=9zap2p` `scopeRef=NEW` →
  `onLoad query={activityId:"rel"}` → `init() via context rel` → `onShow → $enter` →
  `[A] onShow active=true disposed=false`。页面显示 `activityId: rel`、counter 24。
  **旧页销毁的真机佐证(H③ 核心证据,以 scope identity 反推)**:新实例 `scopeRef=NEW` 而非
  G 组同页 push 的 `SAME`,且两个 probe 注入到的 `c-scope-1` 为全新 `disposed=false` 实例。
  新实例(同 scope id `apply`)拿到 NEW **等价于「registry 中旧 apply 的 scope 已不在」** ——
  而 scope 从 registry 消失**只经 `$destroy` 链尾 self-evict**(`$destroy → disposed →
  `cached===scope` 守卫 → `registry.delete(id)`,G 组回读核实第 5 条 + index.js:516-520)。
  故 **reLaunch 清栈时旧 apply 必经 `onUnload → $destroy`**,否则新实例会命中残留 active 的
  旧 scope 打 `SAME`(如 G 组类 B)。与 A3 / G-真机3 已验的 destroy 链路**一致,非新机制** ——
  reLaunch 只是同一条 destroy 链在「清栈」触发点的复用。
- **H-真机3 redirectTo 后 navigateBack(反向坐实,记为预期行为非失败)**:H-真机1 进 apply(rdr)
  后点 navigateBack → 红色报错 `(in promise) MiniProgramError {"errMsg":"navigateBack:fail
  cannot navigate back at first page."}`。**预期行为**:redirectTo 替换了 index(不留栈),
  apply 成栈底唯一页、无页可回 → uni 运行时正常报 fail。这**反向印证 redirectTo「替换当前页、
  不留栈」语义**(若留栈则能回 index、不会报 first page)。与 scope / adapter 无关,不调任何
  码 —— 记为「redirectTo 不留栈语义的反向坐实」。

**附带说明(记录备查)**:

1. **H 组无新增「库可改进点」** —— redirectTo/reLaunch 旧页销毁走的是 A3 / G-真机3 已验的
   **同一条 destroy 链**,无新机制、无新缺口。
2. **bridge.ts 死代码 + package.json version** 已在 G 节附带说明 3/4 各记一笔待办,H 组不
   重复(指针引 G 节即可)。

### I. 请求中断与重复提交

- [x] **`onPageHide` 时正在进行的请求不会产生脏回写** —— ✅ **引用 E 组 + 真机补观察**。
  E 组 E1(进 apply 点 simulateAsyncWrite → navigateBack → 裸异步回调回来 counter 未污染、
  不崩)已大幅覆盖。`onPageHide`(leave 暂停,**非销毁**)比 `onUnload` 更轻:leave 后 scope
  未 disposed、回写**本就该正常落**(不是脏回写),真正要防脏的是 destroy 后回写(E1 已验)。
  真机补观察见 I-真机2。
- [x] **`onUnload` 后异步请求返回不会修改已销毁 scope** —— ✅ **纯引用 E 组,不重跑**。
  E 组 E1 已直接覆盖(destroy 后裸异步回调回来、counter 写不进 / 不崩,`$disposed` 守卫
  mock 1a + `effectScope.stop()` 兜底 mock 1b 双重坐实,见 E 节)。
- [x] **submit 请求中重复点击不会产生重复报名(前端 disabled 验证)** —— ✅ **I 组唯一真机
  新验**,结论见下。**只验前端 disabled(SPEC §5.3 + §20-11 v0.1 明确边界),不做 / 不验
  服务端幂等 `clientSubmitId` / 唯一约束** —— 这是 v0.1 明确边界,非遗漏。

**结论:Pass(无 Level 1 / Level 2 fallback)。** 三项全 ✅:①② 引用 E 组既有结论(① 加真机
补观察、② 纯引用),③ submit 重复点击前端 disabled 真机新验。本组无库改动、无 adapter 改动、
无新库改进点(中断 / 销毁回写复用 E 组已验路径,disabled 是前端职责非库职责)。

**I③ 真机段(已完成 2026-06-02):Pass。** 探针:apply 页 submit 按钮 `:disabled="submitting"`
+ handler `submitting` 守卫(进行中 return)+ 1.5s 假异步翻转 submitting,`[I]` 日志记
fired/ignored/done(展示层探针,不进正式 `miniapp/`)。`pnpm build:mp-weixin` 通过。环境前提
与 A–H 一致:`LazyCodeLoading: false`、基础库 3.16.1、iOS 17.2.1、微信 8.0.73。

- **I-真机1 重复点击 disabled(③ 主验)**:apply 页快速连点 submit 3–4 下。日志**仅**
  `[I] submit fired, submitting→true` **一条** + 1.5s 后 `[I] submit done, submitting→false`
  **一条** —— **无第二条 fired、无 submit ignored**。说明 `:disabled="submitting"` 置灰后,
  二次点击在**原生按钮层**就被拦,根本未穿透到 handler(JS 的 `submitting` 守卫是双保险,
  本场景未轮到触发,故 ignored 未打 —— 符合预期,非异常)。submitting 显示行 false→true→false
  翻转。**坐实「disabled 期间重复点击不触发第二次提交」。**
- **I-真机2 onPageHide 中断观察(① 补观察)**:点 submit(submitting=true、假异步进行中)→
  立刻切微信到后台 → page `onHide → [adapter] $leave → [apply.scope] leave() fired` →
  `[A] onHide $status.active=false $disposed=false`(**leave 非销毁,disposed 保持 false**)
  → 切回 `onShow → $enter → starting setInterval(1s)` → `active=true`。假异步回来后
  `[I] submit done, submitting→false` **正常归位、不崩**;counter 切回后续增(enter 重建
  interval,D2 已验语义)。**leave 非销毁、回写正常落,符合预期。**

**附带说明(记录备查)**:

1. **`:disabled` 前置拦截 vs JS 守卫双保险** —— 真机 `[I] submit ignored` 未打,因
   `:disabled="submitting"` 在原生按钮层即拦下二次点击,JS handler 的 `if (submitting)
   return` 守卫作为双保险未轮到触发。两道防线都在,disabled 是主路径。
2. **App 级 vs page 级 onHide/onShow** —— I-真机2 可见 App 级 `onHide`/`onShow` 先于 page 级
   (A 组附带发现 1 已记的两套独立事件);adapter 只监听 page 级,行为一致,记录排除。
3. **I 组无新增「库可改进点」** —— 中断 / 销毁回写复用 E 组已验路径,前端 disabled 是页面层
   职责(SPEC §5.3),非库职责,无新机制、无新缺口。

## 最终结论

**Pass:库可直接接入正式 `miniapp/` 工程。**

A–I 九组全部跑完,逐组结论:

| 组 | 结论 | 性质 |
|---|---|---|
| A. 编译与加载 | ✅ Pass | mock + 真机三场景 |
| B. 响应式核心 | ✅ Pass | 真机生产构建三场景 |
| C. Owner 模型与依赖注入 | ✅ Pass | mock 13/13 + 真机 |
| D. 生命周期映射(最关键) | ✅ Pass | mock 28/28 + 真机三场景(1 项 ⚠️ limitation:onShow 早于 onLoad 不排队) |
| E. 异步与销毁 | ✅ Pass | mock 31/31 + 真机 |
| F. 浏览器 API 守卫 | ✅ Pass | src/dist 双核对回读 + 真机 Error tab 无报错 |
| G. Scope ID 冲突 | ✅ Pass | mock 26/26 + 真机(类 B 并发缺口 = D-4 deferred,如实记 limitation) |
| H. 页面跳转场景 | ✅ Pass | ①② 引用 A/G,③ redirectTo/reLaunch 真机新验 |
| I. 请求中断与重复提交 | ✅ Pass | ①② 引用 E,③ submit disabled 真机新验 |

**判定依据**:核心生命周期四钩子映射(`onLoad→$init` / `onShow→$enter` / `onHide→$leave` /
`onUnload→$destroy`)在真机微信小程序端端到端成立;响应式核心、owner/DI、异步销毁安全、
浏览器 API 守卫全部真机闭环;库 v0.2-alpha 改造(公共生命周期 API + manual 模式 + 状态机幂等
+ context 通道)+ Step 5 adapter 接入 = 库可直接接入正式 `miniapp/`,**无需 Level 1/2 fallback**。

**带入正式工程的已知 limitation(均 deferred,非阻塞,真机不触发或属 v0.1 明确边界)**:

1. **D-4(SPEC §6.5 同 id 不同 routeSignature 销毁重建 / keyed instance / 并发多实例)** ——
   全程 deferred,adapter 以 TODO 注释标记。G 组类 B 坐实库当前以单 owner 模型 + 反模式提示
   覆盖同 id 复用,routeSignature 级冲突的销毁重建留正式工程实现。spike 阶段只测单页面单实例。
2. **created 态 `$enter` 无守卫**(onShow 早于 onLoad 静默放行,D 组发现 3)—— 标准 uni-app
   生命周期不发生此逆序,现状安全,留非标准启动路径时回看。
3. **disposed 后写 reactive 容器无守卫**(E 组发现 4)、**共享 scope 连带销毁 + enter 撞
   disposed 静默**(G 组发现 5)—— 均归「库 enter/disposed 守卫遇异常态静默处理」族,
   `effectScope.stop()` 断订阅兜底保证不崩,留正式工程实现 D-4 时统一回看。

**收尾待办(库收尾时统一处理,A–I 阶段不动)**:`bridge.ts` 死代码、库 `package.json` version
与封版 tag `v0.2.0-alpha.1` 对齐(见 G 节附带说明 3/4)。

## 正式 miniapp 接入记录(Step 5.4)

apply 页已按本 spike 结论全量接入,形态与 spike 验过的一致,最小修正记录如下:

- **adapter 形态**:`miniapp/src/page-scope-uniapp/`(`index.ts` + `lifecycle.ts`)采用 spike
  Step 5 验过的 **`lifecycle: 'manual'` + `context: () => pageQuery.value` + 手动驱动
  `$init/$enter/$leave/$destroy`**。scope 定义内联在 adapter,init 内用 `this.$getContext()`
  读 onLoad 注入的 query(收口 D-1)。**不实现 SPEC §6.4 早期假设的 `$initWithRoute` /
  initState 排队**——spike D-1 已验库无 `$initWithRoute` API,该旧假设作废,以本接入形态为准。
- **bridge.ts**:死代码,不迁入正式工程;`index.ts` 不 re-export 它。
- **D-4(SPEC §6.5 同 id 不同 routeSignature 销毁重建)**:仍 deferred,adapter 以 TODO
  注释标记,5.4 不实现(单页面单实例路径内)。
- **接入链路**:`npm link vue-page-scope`(symlink → `D:/VSCode/vue-page-scope`,与 spike
  同一份源码)+ `miniapp/vite.config.ts` 配 `resolve.dedupe: ['vue']`(兜双 Vue 实例,
  发现 1)。`build:mp-weixin` 通过,库已 bundle 进 `dist` `common/vendor.js`。
- **enter 不打 `track('view')`**:view 是 index 页职责(5.1 已打),apply 再打会让漏斗
  viewUV 双计;§6.3 示例那行按 §8.2 职责归属砍掉。

## 库可改进点

汇总 spike 期间发现的 vue-page-scope 库自身可改进项。每条已落地的改进同步记录
到 `D:\VSCode\vue-page-scope\CHANGELOG.md` 的 `[0.2.0-alpha.1] - 2026-05-28`
节(封版前为 `[Unreleased]`)。本节作为 spike 视角的索引,与 CHANGELOG 互为参照。

- 公共生命周期 API(`$init / $enter / $leave`):**已落地** at `abed349`
- lifecycle mode(`auto` | `manual`),让 adapter 完全接管生命周期:**已落地** at `4b11330`
- 状态机幂等(`$init` 一次 / `$enter`·`$leave` 守卫 / `$destroy` 一次且自动 leave):**已落地** at `0c89924`
- context 通道(`options.context` + `$getContext()`,惰性解析 T/Ref/getter),收口 D-1:**已落地** at `9544e31`
- created 态 `$enter` 无守卫(onShow 早于 onLoad 时静默放行):**封版后加固候选**(见发现 3)
- disposed 后写 state 守卫覆盖不完整(reactive 容器无写守卫):**封版后加固候选**(见发现 4)
- 共享 scope 连带销毁 + enter 撞 disposed 静默(销毁任一实例使共享 scope 对所有持有者都死):
  **归 D-4 范畴,deferred**(见发现 5)
- 其余条目待后续 Step 补充

### 发现 2: adapter 重复调用会重复注册 uni 生命周期钩子(C 组 mock 层观测,2026-05-29)

**触发条件**:在同一页面 setup 内重复调用 adapter `useApplyScopeInMiniapp()`(单 owner
模型下的反模式——子组件本应走 `injectPageScope()`)。adapter 内部无条件 `onLoad/onShow/
onHide/onUnload(...)` 注册钩子,故第二次调用会让同一份 uni 生命周期回调被注册两次。后续
一次 `onLoad` 触发会让两个回调都 `scope.$init()`,第二次命中库 Step 3「`$init` 只能调用
一次」幂等守卫并打 dev warning(C 组 mock 层 warning #2 的根因)。

**为何 v0.1 无害**:① 库的单 owner 模型在第二次 `useXxxScope()` 时已打反模式 warning
(warning #1)劝退此用法;② 即便误用,库状态机幂等守卫(`$init` 一次、`$enter/$leave`
守卫)兜住重复驱动,scope 状态不会被二次 init 污染。两道防线下重复注册不会造成功能错误,
只是多一条无害 warning。

**处置**:**现阶段不改**。adapter 的生命周期注册逻辑在 Step 5 已封版,给它加「重复调用
去重」属架构性改动(动 adapter 注册逻辑),按封版边界停手不自行做。仅记录,留正式
`miniapp/` 工程或 D-4(keyed instance / 并发多实例)实现时回看——届时若 adapter 需支持
keyed 多实例,注册逻辑本就要重做,可一并处理重复注册。

**真机待验**:真机 `onLoad` 由运行时单次触发,uni `onLoad` 是单回调覆盖还是多回调广播
未知,warning #2 是否复现待 C 组真机阶段实测(见 C 节附带发现 #3)。

### 发现 3: created 态 `$enter` 无守卫(onShow 早于 onLoad 静默放行,D 组 mock 层坐实,2026-05-29)

**触发条件**:在 `$init` 尚未调用的 created 态调 `$enter`。库 `runEnter` 守卫只挡
`$disposed` 与已 `_entered`,**不读 `_initialized`**,故 created 态 enter 被直接放行 ——
不排队、不告警(纯静默)。enter 在未 init 的 scope 上跑副作用,`$getContext()` 拿到 init
前的空 query;且 init 完成后 enter **不补偿重跑**(`_entered` 独立于 `_initialized`)。

**为何 v0.1 不构成实际风险**:此逆序在标准 uni-app page 生命周期不发生(`onLoad` 保证
先于首次 `onShow`,A 组附带发现 1)。现状安全,仅为潜在风险。

**处置**:**现阶段不改**。给 created 态 `$enter` 补守卫(`warn`+忽略 或 pending-flush 排队)
属动库状态机的架构性改动,Step 5 封版边界外,留决策。正式 `miniapp/` 阶段若引入非标准
启动路径(特定分享 / 冷启动 / 预加载等可能打乱钩子顺序的场景)再回看。依据:D 组 mock
组 2 断言 #6–#10(真机无法制造逆序)。详见 D 节「Limitation」。

### 发现 4: disposed 后写 state 的守卫覆盖不完整(reactive 容器无 `$disposed` 写守卫,E 组回读 + mock 1b 坐实,2026-05-31)

**库行为**:`$disposed` setter 写守卫只覆盖 `initialState` 里 `Object.keys` 枚举到的声明顶层
state key(及 `$patch`)。直接挂载的 reactive 容器(`$source` / `$loading` / `$state` /
`$status`)无写守卫 —— disposed 后 `scope.$source.x = ...`、`scope.$state.dynamicKey = ...`
等写得进(mock 1b② 实测:写进 + 静默无 warn);运行期通过 `$patch` 新增或 `$state` 直接挂
的动态 key 也不在守卫范围。

**为何 v0.1 不构成实际风险**:库「不崩」的整体保证靠 `effectScope.stop()` 断订阅兜底
(disposed 后即便写进也无 watch/computed 被触发,mock 1c + 第 2 条坐实),而非靠 setter 全
覆盖拦截。写进去的是无人监听的死值,不引发副作用、不崩。探针当前测的 `counter` 恰落在
「有守卫」那类,故现象为「写不进」。

**处置**:**现阶段不改**。给 reactive 容器补全 `$disposed` 写守卫属动状态机 / 核心写路径的
架构性改动,Step 5 封版边界外,留决策。这是 D 组同类处置:库无全覆盖守卫 = 如实记
limitation 的理由,不是改库的理由。正式 `miniapp/` 阶段若出现「disposed 后异步回写容器字段
且需拦截」的真实场景再回看。依据:E 组回读 + mock 1b 断言 #11–16。

### 发现 5: 共享 scope 连带销毁 + enter 撞 disposed 静默(singleton 模型下销毁任一实例使共享 scope 对所有持有者都死,G 组真机独有,2026-06-02)

**触发条件**:singleton 模型下,同 id 多实例(类 B 并发:同页同 id 二次 push)复用同一
scope。**销毁任一实例即销毁共享 scope**,其余持有者再 `$enter` 撞 disposed 守卫**静默冻结**
(无 warn、无补偿)。G-真机3 实测:第二实例(与第一实例 `scopeRef=SAME` 共享 scope)
`navigateBack` 销毁共享 scope;回到第一实例时其 `onShow` 触发、adapter 调 `$enter()`,但
scope 已 disposed → `runEnter` 守卫(`if (scope.$disposed || _entered) return`)静默放不进
(日志 `[A] onShow active=false disposed=true setupId=...` 坐实),interval 不重建,`counter`
(interval 驱动)冻死。

**为何 mock 未覆盖**:mock 只测了「并发不销毁」的类 B(两实例压栈、不触发 unload),**未覆盖
「销毁其中一实例对共享 scope 另一持有者的影响」** —— 这是真机独有发现。

**为何 v0.1 不构成实际风险**:此现象只在「同页同 id 多实例并发」(类 B)下发生,正是 D-4
要解决的并发多实例场景。v0.1 spike 阶段只测单页面单实例,标准单实例路径下页面销毁即整页
退出、不存在「另一持有者还活着」的情形,故现状安全。

**处置**:**现阶段不改**。这正是 **D-4(keyed instance / 并发多实例)要解决的核心** —— 每个
routeSignature 持有独立 scope,销毁互不影响。给共享 scope 加「引用计数 / keyed 隔离」属动
registry 契约 + 状态机的架构性改动,Step 5 封版边界外,**归 D-4 范畴,deferred**。与「created
态 `$enter` 无守卫」(发现 3)、「disposed 后写 state 守卫不全」(发现 4)同属**「库
enter/disposed 守卫遇异常态静默处理」**这一族,正式 `miniapp/` 实现 D-4 时统一回看。
**这是 singleton 模型下「销毁任一实例 = 共享 scope 对两实例都死」的真机演示,正是 SPEC §6.5
要 keyed instance 的理由。记 limitation,不改。** 详见 G 节「Limitation」点 3。

### 发现 1: pnpm link 场景下双 Vue 实例风险

**触发条件**: 当 vue-page-scope 通过 pnpm link 链接到消费工程时,
若消费工程的脚本/构建配置未做 vue 依赖去重(dedupe),库内部
import 的 vue 与消费侧 import 的 vue 会成为两份独立副本,
导致 `getCurrentInstance()` 等依赖 Vue 内部状态的 API 失效。

**实测复现**: Step 2 验证脚本最初尝试直接 tsx/node 运行时复现
此现象。最终通过 esbuild 将 vue alias 成 spike 工程的单一副本、
bundle 成单文件运行解决。spike 工程的 vite.config.ts 已配置
`resolve.dedupe: ['vue']` 作为运行时兜底。

**对 vue-page-scope 的建议**:
- 在 README 或 INTEGRATION.md 中显式提示: pnpm link / monorepo
  /workspace 等场景必须在消费侧配置 vue 依赖去重
- 考虑在 dev 环境检测双 Vue 实例并 warning
- 文档中说明微信小程序 + uni-app 编译器的依赖去重行为(留待
  A 组真机预览阶段验证)

**与 spike 主线的关系**: 这条发现独立于 lifecycle 反哺主线,
是 Spike 过程的副产品,但对库的生产部署文档有直接改进价值。
