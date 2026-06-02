// A–I 真机清单 G 组(Scope ID 冲突)—— mock 层坐实「类 B 并发缺口」。
//
// 命名用 groupG- 而非 step6-:Step 1–5 已封版(tag v0.2.0-alpha.1),A–I 真机清单
// 不是新 Step。本脚本零库改动、零 adapter 改动(库停 v0.2.0-alpha.1,adapter 停 Step 5
// 形态),只新增验证脚本。
//
// ===== G 组性质与边界(锁死,不越界)=====
//   - 本组只「暴露缺口」,不「补缺口」:不实现 D-4、不加 routeSignature 比对、不加冲突
//     检测、不加 §6.5 error 文案。断言全部断言「当前确实无销毁重建、无 error 文案」。
//   - 类 A(时序型:旧实例已 $destroy → self-evict → 再进干净建新)由 B 组 + groupC/groupD
//     已闭环,本组不重测,仅断言 8 轻量复核 G 组名下自洽。
//   - 类 B(并发型:旧实例未销毁、同页不同 query 二次 push → active 静默复用 + 二次 $init
//     撞幂等守卫 + query 写不进)是本组主验 —— 这是 D-4 缺口本体,且是只能由 mock 跑出的
//     运行时行为(F 组那种静态属性不同,见 docs F 组说明)。
//
// ===== 类 B 的忠实构造(关键)=====
//   真机里每个 page 实例的生命周期各自独立。共享的 step5-uni-app-mock 会把两个 owner setup
//   注册的 onLoad 混进同一个 loadHooks 数组,triggers.load() 会广播给全部。为忠实模拟
//   「实例 2 的 onLoad 携新 query xyz 触发」,本脚本按注册边界对 loadHooks 切片,只 fire
//   实例 2 那一条 onLoad —— 不让实例 1 的 onLoad 也跟着重跑,口径才干净。
//   (两个 owner 都不传 injected,走 owner 路径,避免 active 命中支 index.js:591-599 的
//    injected-ignored warning 污染「静默复用」口径。)
//
// 真·断言(失败抛错)。运行:node src/__verify__/run.mjs src/__verify__/groupG-scope-id-conflict.ts
import './setup-dom'
import { createApp, h, defineComponent } from 'vue'
import { definePageScope, scopeRegistry } from 'vue-page-scope'
import { triggers, hooks } from './step5-uni-app-mock'
import { useApplyScopeInMiniapp } from '../page-scope-uniapp/lifecycle'

let assertCount = 0
function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg)
  assertCount++
  console.log('  PASS #' + assertCount + ': ' + msg)
}

// ===== warning 监控:G 组口径「恰 2 条预期 warning,无第三条」 =====
// 类 B 第二次 owner 调用同根带出恰 2 条预期 warning —— 这两条不是要「容忍的杂音」,而是
// D-4 缺口的指纹:库面对「同页同 id 不同 query 二次 push」,只会打反模式提示 + 幂等守卫,
// 既不检测 routeSignature、也不销毁重建、也不报 §6.5 error。两条精确匹配文案:
//   ① dup-owner warning「scope "apply" 已存在…请使用 injectPageScope()」
//      —— owner2 二次 useApplyScopeInMiniapp() 命中 active 缓存的 isFirstBinding=false else 支
//      (index.js:646-651)。库把「同 id 复用」理解成「你该用 inject」,即缺口的正面证据。
//   ② init-once warning「$init 只能调用一次…」
//      —— owner2 的 onLoad 二次 $init() 命中 Step 3 幂等守卫(lifecycle-controller.js:61-64)。
// 两条同根于「类 B 第二次 owner 调用」,与 groupC 口径自洽。其余任何 warning(含 owner 路径
// 本不该出现的 injected-ignored)算非预期、失败。
let dupOwnerWarnings = 0
let initOnceWarnings = 0
let injectedIgnoredWarnings = 0 // owner 路径不该出现,显式监控(断言 2b)
let otherWarnings = 0
const otherWarnTexts: string[] = []
const origWarn = console.warn.bind(console)
console.warn = (...args: any[]) => {
  const text = args.map((a) => String(a)).join(' ')
  const isDupOwner = /已存在/.test(text) && /injectPageScope\(\)/.test(text)
  const isInitOnce = /\$init/.test(text) && /只能调用一次/.test(text)
  const isInjectedIgnored = /injected 被忽略/.test(text)
  if (isDupOwner) {
    dupOwnerWarnings++
  } else if (isInitOnce) {
    initOnceWarnings++
  } else if (isInjectedIgnored) {
    injectedIgnoredWarnings++
  } else {
    otherWarnings++
    otherWarnTexts.push(text)
  }
  origWarn(...args)
}

// ===== §6.5 error 文案监控(断言 7)=====
// 回读已确认库代码根本无 reuse conflict / route signature changed / keyed instance 等
// 冲突/error 文案。这里包一层 console.error,跑一遍坐实运行时也确实零输出。
let conflictErrorCount = 0
const errorTexts: string[] = []
const origError = console.error.bind(console)
console.error = (...args: any[]) => {
  const text = args.map((a) => String(a)).join(' ')
  errorTexts.push(text)
  if (/reuse conflict/i.test(text) || /route signature changed/i.test(text) || /keyed instance/i.test(text)) {
    conflictErrorCount++
  }
  origError(...args)
}

// ===== $destroy 调用监控(断言 6)=====
// 类 B 全程不应有任何 $destroy 被调用(无销毁重建)。通过 wrap registry 里那个 scope 的
// $destroy 来观测;此外断言「registry 里 apply 始终是同一个未 disposed 的 scope」。
let destroyCallCount = 0

function mountOwner(): any {
  let scope: any
  const app = createApp(
    defineComponent({
      setup() {
        // owner 路径:不传 injected。
        scope = useApplyScopeInMiniapp()
        return () => h('div')
      },
    }),
  )
  app.mount(document.createElement('div'))
  return scope
}

function main() {
  triggers.reset()

  // ---------- 类 B·并发型(主验) ----------
  console.log('\n[类 B] 并发型:两 page 实例共享 registry,同 id apply、不同 query')

  // --- 实例 1(owner 1):mount → load({abc}) → show。不销毁(模拟 onHide 留栈)。 ---
  // 切片基准:记录 owner1 注册后 loadHooks 的长度,后续据此切出 owner2 的 onLoad。
  const scope1 = mountOwner()
  const owner1LoadCount = hooks.loadHooks.length // owner1 注册的 onLoad 数(=1)
  assert(scopeRegistry.get('apply') === scope1, '类B: owner1 创建后 registry["apply"] === scope1')

  // wrap scope1.$destroy 观测是否被调用(断言 6)。
  const origDestroy = scope1.$destroy.bind(scope1)
  scope1.$destroy = function () {
    destroyCallCount++
    return origDestroy()
  }

  // owner1 的 onLoad:携 {activityId:'abc'} → init 跑 → $source 写成 activityId=abc。
  hooks.loadHooks.slice(0, owner1LoadCount).forEach((h) => h({ activityId: 'abc' }))
  assert(scope1.$source.activityId === 'abc', '类B: owner1 load({abc}) 后 init 跑,$source.activityId=abc')
  assert(scope1.$source.routeSignature === 'activityId=abc', '类B: owner1 init 写入 routeSignature=activityId=abc')
  // owner1 的 onShow → enter(模拟页面进入)。
  hooks.showHooks.forEach((h) => h())
  assert(scope1.$status.active === true, '类B: owner1 show 后 active=true(entered,留栈)')

  // --- 实例 2(owner 2):同页不同 query 二次 push。不传 injected,走 owner 路径。 ---
  // owner2 命中 active 缓存(index.js:688-689 复用),isFirstBinding=false → 走生命周期绑定段
  // else 支(index.js:646-651)打 dup-owner warning。这条不是杂音,是缺口指纹:库把「同 id
  // 复用」当「你该用 inject」处理,既不比对 routeSignature、也不销毁重建。
  const dupBeforeOwner2 = dupOwnerWarnings
  const injectedBeforeOwner2 = injectedIgnoredWarnings
  const scope2 = mountOwner()
  const dupDuringOwner2 = dupOwnerWarnings - dupBeforeOwner2
  const injectedDuringOwner2 = injectedIgnoredWarnings - injectedBeforeOwner2

  // 断言 1:对象 identity —— active 复用,命中 index.js:688-689。
  assert(scope2 === scope1, '类B-断言1: 第二次 useApplyScopeInMiniapp() === scope1(active 复用,对象 identity)')

  // 断言 2a:owner2 二次调用打出 dup-owner warning,恰 1 条,文案精确匹配。
  // 这是缺口画像的正面证据 —— 库对「同 id 不同 query 二次 push」的反应是反模式提示。
  assert(dupDuringOwner2 === 1, '类B-断言2a: owner2 二次调用恰打 1 条 dup-owner warning(「scope apply 已存在…请用 injectPageScope()」)—— 库把同 id 复用当 API 误用提示')
  // 断言 2b:owner2 二次调用不打 injected-ignored warning(因未传 injected)——守住「owner 路径」构造前提。
  assert(injectedDuringOwner2 === 0, '类B-断言2b: owner2 不打 injected-ignored warning(未传 injected,守住 owner 路径构造前提)')

  // --- owner2 的 onLoad:携新 query {activityId:'xyz'} 触发,只 fire owner2 那一条 onLoad。 ---
  // 切片:owner2 注册的 onLoad 排在 loadHooks 尾部(owner1LoadCount 之后)。只触发它,
  // 不让 owner1 的 onLoad 跟着重跑 —— 口径才干净(忠实「实例 2 的 onLoad 携新 query 触发」)。
  const owner2LoadHooks = hooks.loadHooks.slice(owner1LoadCount)
  assert(owner2LoadHooks.length === 1, '类B: owner2 注册了恰 1 条独立 onLoad(adapter 每次 useXxx 注册一份)')

  const initOnceBefore = initOnceWarnings
  owner2LoadHooks.forEach((h) => h({ activityId: 'xyz' }))
  const initOnceDuring = initOnceWarnings - initOnceBefore

  // 断言 3:owner2 的 $init() 命中 _initialized 幂等守卫,打且仅打 1 条「$init 只能调用一次」。
  assert(initOnceDuring === 1, '类B-断言3: owner2 onLoad({xyz}) 的 $init() 命中幂等守卫,恰打 1 条「$init 只能调用一次」warning')

  // 断言 4:stale 坐实 —— $source.routeSignature 仍为 activityId=abc,未被 xyz 覆盖。
  // (init 幂等守卫命中后 return,init hook 不重跑,新 query 写不进 source。)
  assert(scope2.$source.routeSignature === 'activityId=abc', '类B-断言4: 幂等守卫命中后 $source.routeSignature 仍 activityId=abc(stale:实例 2 新 query 写不进)')
  assert(scope2.$source.activityId === 'abc', '类B-断言4b: $source.activityId 仍 abc(未被 xyz 覆盖)')

  // 断言 5:$getContext() 在第二次 load 后读 —— 反映复用 scope 的 context 绑定的是哪个 pageQuery。
  // 库实际行为(回读 index.js:489-493 + adapter lifecycle.ts:42-45):
  //   scope 的 options.context = () => pageQuery.value,闭包绑定到「创建 scope 那次 setup」
  //   的 pageQuery ref —— 即 owner1 的 pageQuery。scope 被 owner2 复用,但 context getter
  //   仍指向 owner1 的 pageQuery 闭包(owner2 的 pageQuery ref 与这个被复用的 scope 无关联)。
  //   owner2 的 onLoad 写的是 owner2 自己的 pageQuery.value=xyz,但 scope.$getContext() 读的
  //   是 owner1 的 pageQuery —— owner1 的 onLoad 之前已把它写成 {activityId:'abc'}。
  // 故 $getContext() 反映 owner1 那次的 abc,不是 owner2 的 xyz —— 这正是 stale 的另一面。
  // 此构造无歧义(owner1/owner2 的 pageQuery 是两个独立 ref,context 闭包绑 owner1 那个),
  // 故作硬断言。
  const ctx = scope2.$getContext()
  assert(ctx && ctx.activityId === 'abc', '类B-断言5: $getContext() 反映 owner1 的 pageQuery(abc),非 owner2 的 xyz —— context 闭包绑创建 scope 那次 setup 的 pageQuery,stale 另一面')

  // ---------- D-4 缺失缺口暴露断言 ----------
  console.log('\n[D-4 缺失] 坐实当前无销毁重建、无 §6.5 error 文案')

  // 断言 6:全程无 $destroy 被调用(类 B 无销毁重建)。
  assert(destroyCallCount === 0, 'D4缺失-断言6: 类 B 全程无 $destroy 被调用(无销毁重建)')
  // 且 registry 里 apply 始终是同一个未 disposed 的 scope。
  assert(scopeRegistry.get('apply') === scope1, 'D4缺失-断言6b: registry["apply"] 始终是 scope1(同一实例,未被顶替)')
  assert(scope1.$disposed === false, 'D4缺失-断言6c: scope1 始终未 disposed(无销毁)')

  // 断言 7:全程无 §6.5 冲突 error 文案输出。
  assert(conflictErrorCount === 0, 'D4缺失-断言7: 全程无 §6.5 冲突 error 文案(reuse conflict / route signature changed / keyed instance 零出现)')

  // 断言 7-meta(缺口指纹钉死):库对「同页同 id 不同 query 二次 push」的**全部**反应 =
  //   { dup-owner 反模式提示, init-once 幂等守卫 } —— 这个集合里**没有任何** signature 比对 /
  //   conflict 检测 / destroy-rebuild / §6.5 error 类输出。这是 G 组交付最终结论的核心句子:
  //   库把「路由冲突」降维成「API 误用提示」,D-4 缺口如实暴露。
  // 把类 B 期间观测到的全部库反应(两类 warning 计数 + error 文案 + $destroy 调用)放一起断言:
  //   - 反应集合恰为 {dup-owner ×1, init-once ×1}
  //   - 无第三类 warning、无冲突 error、无销毁重建
  const reactionSetIsExactlyTwoExpected =
    dupOwnerWarnings === 1 &&
    initOnceWarnings === 1 &&
    injectedIgnoredWarnings === 0 &&
    otherWarnings === 0 &&
    conflictErrorCount === 0 &&
    destroyCallCount === 0
  assert(
    reactionSetIsExactlyTwoExpected,
    'D4缺失-断言7-meta: 库对类 B 的全部反应 = {dup-owner 提示, init-once 守卫},集合内无 signature/conflict/destroy-rebuild 输出 —— 库把路由冲突降维成 API 误用提示,D-4 缺口暴露',
  )

  // ---------- 类 A 轻量复核(B 组已闭环,G 组名下自洽) ----------
  console.log('\n[类 A 复核] 一个 scope $destroy() 后再 define 返回新 scope(self-evict + 兜底建新)')
  // 先清场:把类 B 留栈的 scope1 销毁(它现在 entered,$destroy 内 isEntered() 自动补 leave)。
  // 用原始 $destroy(避开上面 wrap 的计数,这是清场不算「类 B 销毁重建」)。
  origDestroy()
  assert(scope1.$disposed === true, '类A: scope1 $destroy() 后 $disposed=true')
  // self-evict 应已把 apply 摘出 registry。
  assert(scopeRegistry.get('apply') === undefined || scopeRegistry.get('apply')?.$disposed, '类A: $destroy 后 registry 已 self-evict apply(或残留 disposed 条目)')

  // 断言 8:再 define('apply') 并调用 → 返回全新 scope(!== scope1),证 self-evict + disposed 兜底建新。
  let scope3: any
  const useApply = definePageScope('apply', {
    lifecycle: 'manual',
    state: () => ({ x: 0 }),
  })
  const app3 = createApp(
    defineComponent({
      setup() {
        scope3 = useApply()
        return () => h('div')
      },
    }),
  )
  app3.mount(document.createElement('div'))
  assert(scope3 !== scope1, '类A-断言8: $destroy 后再 define(apply)() 返回全新 scope(!== 旧的,self-evict + 兜底建新)')
  assert(scope3.$disposed === false, '类A-断言8b: 新 scope 初始未 disposed(非复用死 scope)')
  scope3.$destroy() // 收尾清场

  // ===== warning / error 口径复核(定版:恰 2 条预期 warning,无第三条) =====
  console.log(
    '\n[warning 统计] dup-owner =', dupOwnerWarnings,
    ', init-once =', initOnceWarnings,
    ', injected-ignored =', injectedIgnoredWarnings,
    ', 非预期 =', otherWarnings,
  )
  if (otherWarnings > 0) {
    console.log('  非预期 warning 明细:')
    otherWarnTexts.forEach((t, i) => console.log('   #' + (i + 1) + ' ' + t))
  }
  assert(dupOwnerWarnings === 1, 'warning口径: 恰 1 条预期 dup-owner warning(owner2 二次 useApplyScopeInMiniapp())')
  assert(initOnceWarnings === 1, 'warning口径: 恰 1 条预期 init-once warning(owner2 onLoad 二次 $init)')
  assert(injectedIgnoredWarnings === 0, 'warning口径: 零 injected-ignored warning(owner 路径未传 injected)')
  assert(otherWarnings === 0, 'warning口径: 零非预期 warning(仅允许上述 2 条同根 duplicate-call warning)')
  assert(conflictErrorCount === 0, 'error口径: 零冲突 error 文案')

  console.log('\nRESULT: ALL PASS (' + assertCount + ' assertions)')
}

main()
