// A–I 真机清单 C 组(owner 模型与依赖注入)—— mock 层先行验证。
//
// 命名用 groupC- 而非 step6-:Step 1–5 已封版(tag v0.2.0-alpha.1),A–I 真机清单
// 不是新 Step,命名必须与已封版的 Step 划开。本脚本零库改动,库形态停在
// v0.2.0-alpha.1。
//
// 本脚本验证 SPEC §7.1 C 组三条:
//   1. 页面(父)setup 调 useApplyScopeInMiniapp() 创建 scope 并 provide。
//   2. 子组件 setup injectPageScope() 拿到的 scope === 父 scope(对象 identity)。
//   3. 同一 scope id 重复调用复用实例(active 命中 registry),不重复触发 init。
//
// mock 机制(沿用 Step 5 老路):run.mjs 用 esbuild + vue dedupe 强制单一 Vue 副本,
//   并把 @dcloudio/uni-app alias 到 step5-uni-app-mock(adapter 内部注册 uni 钩子)。
//   本脚本用真实 @vue/runtime-core 的 provide/inject,在父 setup → 子 setup 嵌套里跑,
//   模拟两个组件实例的 provide/inject 上下文(而非单 setup)。
//
// 范围边界(锁死,不越界):
//   - 断言 3/4 测的是 active 同 id 照常复用(disposed-reuse 双层防御里层 1 的正向分支),
//     不碰销毁重建 —— 那是 D-4(SPEC §6.5 同 id 不同 routeSignature),继续 deferred。
//   - 单页面单实例,不做 keyed instance / 并发多实例。
//
// 一处灰色地带(三方已定:断言 3 保留第二次 useApplyScopeInMiniapp() 验 registry-active
// 复用,这是清单第 3 项的字面验证,不改成 inject;断言 2 的 inject identity 照常保留):
//   库的单 owner 模型里,第二次调用 useXxxScope()(definePageScope('apply')() 二次执行)
//   命中 registry-active 的 else 分支会**故意打一条 dev warning**(「scope 已存在,子组件
//   请用 injectPageScope()」)—— 这是库设计的反模式提示,属预期 warning,非 bug。
//   连带:第二次 useApplyScopeInMiniapp() 也让 adapter 第二次注册了 uni onLoad 钩子,故
//   后续单次 triggers.load() 会让两个 onLoad 回调都 scope.$init(),第二次命中库 Step 3 的
//   「$init 只能调用一次」幂等守卫,再打一条 dev warning。两条 warning 同根于「故意的第二次
//   useXxxScope() 调用」,均归为预期 duplicate-call 家族。
//   故本脚本「零 warning」口径精确为「零非预期 warning」:仅允许这两条同根 warning。
//   (库对误用 useXxxScope 当 inject 有 dev 提示 —— 此为 C 组附带发现,docs 记录。)
//
// 真·断言(失败抛错)。运行见 run.mjs:node src/__verify__/run.mjs src/__verify__/groupC-owner-di.ts
import './setup-dom'
import { createApp, h, defineComponent } from 'vue'
import { injectPageScope } from 'vue-page-scope'
import { triggers } from './step5-uni-app-mock'
import { useApplyScopeInMiniapp } from '../page-scope-uniapp/lifecycle'

let assertCount = 0
function assert(cond: boolean, msg: string) {
  if (!cond) {
    throw new Error('ASSERTION FAILED: ' + msg)
  }
  assertCount++
  console.log('  PASS #' + assertCount + ': ' + msg)
}

// ====== 预期 warning 监控 ======
// 故意的第二次 useApplyScopeInMiniapp() 调用(断言 3,验 registry-active 复用)会带出两条
// 同根 dev warning,均归预期 duplicate-call 家族:
//   ① 「scope 已存在…请用 injectPageScope()」—— 第二次 useXxxScope() 命中 registry-active。
//   ② 「$init 只能调用一次,本次重复调用被忽略」—— 第二次调用也让 adapter 二次注册了 uni
//      onLoad 钩子,后续单次 triggers.load() 触发两个 onLoad 都 $init(),第二次命中 Step 3
//      幂等守卫。这是库状态机守卫的正确动作,非 bug。
// 除这两条外不应有任何 warning。这里包一层 console.warn 统计:
//   - 命中上述两条文案之一的 → 预期 duplicate-call warning
//   - 其余 → 非预期 warning(必须为 0)
let expectedDupWarnings = 0
let unexpectedWarnings = 0
const origWarn = console.warn.bind(console)
console.warn = (...args: any[]) => {
  const text = args.map((a) => String(a)).join(' ')
  const isDupUse = /injectPageScope\(\)/.test(text) && /已存在/.test(text)
  const isReInit = /\$init/.test(text) && /只能调用一次/.test(text)
  if (isDupUse || isReInit) {
    expectedDupWarnings++
  } else {
    unexpectedWarnings++
  }
  origWarn(...args)
}

function main() {
  triggers.reset()

  let parentScope: any
  let childScope: any
  let secondCallScope: any

  // 子组件:在它自己的 setup 里 injectPageScope() —— 模拟独立组件实例的 inject 上下文。
  const Child = defineComponent({
    name: 'GroupCChild',
    setup() {
      childScope = injectPageScope()
      return () => h('div', 'child')
    },
  })

  // 父(页面)组件:setup 内 useApplyScopeInMiniapp() 创建 scope + provide,挂子组件。
  const Page = defineComponent({
    name: 'GroupCPage',
    setup() {
      parentScope = useApplyScopeInMiniapp()
      // 1. 页面内第二次调用 —— 命中 registry active,应返回同一实例(预期 1 条 dup warning)。
      secondCallScope = useApplyScopeInMiniapp()
      return () => h(Child)
    },
  })

  const app = createApp(Page)
  app.mount(document.createElement('div'))

  // ---- 断言 1:父 setup 创建 scope 并 provide ----
  assert(parentScope && typeof parentScope.$init === 'function', '父 setup useApplyScopeInMiniapp() 返回有效 scope A')
  assert(
    childScope != null,
    '子 setup injectPageScope() 拿到非空 scope(provide 已发生)',
  )

  // ---- 断言 2:子组件 inject 拿到的就是父 scope(对象 identity) ----
  assert(childScope === parentScope, '子 injectPageScope() === 父 scope A(provide/inject 通道,对象 identity)')

  // ---- 断言 3:页面内第二次 useApplyScopeInMiniapp() === A(registry active 命中复用) ----
  assert(secondCallScope === parentScope, '第二次 useApplyScopeInMiniapp() === scope A(registry active 命中复用)')

  // ---- 断言 4:第二次调用不再触发 init ----
  // 沿用 Step 4/5 的可观测代理:init 是唯一写 $source.routeSignature 的地方。先驱动一次
  // onLoad 让 init 跑(写入 routeSignature),再确认它没被第二次创建覆盖回初值 ''。
  // 禁止访问私有 _initialized 闭包字段。
  triggers.load({ activityId: 'C100', from: 'probe' })
  const sigAfterInit = parentScope.$source.routeSignature
  assert(sigAfterInit === 'activityId=C100&from=probe', 'onLoad 后 init 跑了一次($source.routeSignature 被写入)')
  // 第二次创建的 scope 与 A 同一对象,其 $source 即 A 的 $source —— 若二次创建重跑了
  // init 或重置了 source,routeSignature 会被覆盖。此处仍为 init 写入的值,证明未二次 init。
  assert(
    secondCallScope.$source.routeSignature === sigAfterInit,
    '第二次调用未触发 init(同一 scope 的 $source.routeSignature 未被二次覆盖)',
  )

  // ---- 断言 5:多个子组件实例都 inject 到同一 scope(扩展自清单第 3 项的附加验证) ----
  // SPEC §7.1 C 组清单原文无此项,docs 已标注为「附加验证,扩展自清单第 3 项」。
  // 这里复核 provide 在多个子组件独立 inject 上下文下指向同一 scope。
  //
  // 关键:registry 是模块级全局,上面第一个 app 的 'apply' scope 仍 active(未销毁)。
  // 若直接再 mount 新 owner,会命中 registry-active → isFirstBinding=false → provide
  // 不执行(库的 provide 只在首次绑定时跑),子组件 inject 会落空。这是单 owner 模型
  // 的正确行为,不是 bug。故先 $destroy 第一个 app 的 scope(库 self-evict 摘除 'apply'
  // 条目),让多子组件页面成为干净的新 owner —— 这正是生产里页面销毁后重进的路径。
  triggers.unload() // 第一个 app 的 onUnload → scope.$destroy() → registry self-evict
  assert(parentScope.$disposed === true, '前一页面 $destroy 后 $disposed 为 true(为多子组件场景清空 registry)')

  let childA: any
  let childB: any
  const ChildA = defineComponent({ setup() { childA = injectPageScope(); return () => h('div') } })
  const ChildB = defineComponent({ setup() { childB = injectPageScope(); return () => h('div') } })
  let multiScope: any
  const MultiPage = defineComponent({
    setup() {
      multiScope = useApplyScopeInMiniapp()
      return () => [h(ChildA), h(ChildB)]
    },
  })
  triggers.reset()
  const app2 = createApp(MultiPage)
  app2.mount(document.createElement('div'))
  assert(multiScope !== parentScope, '多子组件页面拿到全新 scope(不复用上一个已 disposed 的实例)')
  assert(childA != null && childB != null, '多子组件场景:两个子组件 inject 均拿到非空 scope')
  assert(childA === childB, '多子组件场景:两个子组件 inject 到同一 scope(对象 identity 相同)')
  assert(childA === multiScope, '多子组件场景:子组件 inject 到的就是本页面 owner scope')

  // ---- warning 口径复核 ----
  // 唯一允许的 warning 是第一个 app 的 Page setup 第二次 useApplyScopeInMiniapp() 命中
  // registry-active 打出的 dup warning(断言 3 路径)。除此之外 unexpectedWarnings 必须为 0。
  console.log('\n[warning 统计] 预期 dup warning =', expectedDupWarnings, ', 非预期 warning =', unexpectedWarnings)
  assert(expectedDupWarnings === 2, '恰好 2 条预期 duplicate-call 同根 warning(dup useXxxScope + 连带 $init-once,均源自断言 3 的第二次调用)')
  assert(unexpectedWarnings === 0, '零非预期 warning(仅允许上述两条同根 duplicate-call warning)')

  console.log('\nRESULT: ALL PASS (' + assertCount + ' assertions)')
}

main()
