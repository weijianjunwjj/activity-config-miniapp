// Step 5 单测:adapter 包装后的端到端行为(manual 模式 + context getter)
//
// 验证 useApplyScopeInMiniapp() 把 uni-app 生命周期翻译成 scope 方法调用,
// 外部代码不触碰任何 scope.$xxx 或 uni 生命周期。
//
// mock 机制:run.mjs 通过 esbuild alias 把 '@dcloudio/uni-app' 指向
// step5-uni-app-mock.ts,该 mock 把 onLoad/onShow/onHide/onUnload 替换为
// 可由 triggers.* 手动触发的实现。沿用 Step 2~4 的 esbuild + happy-dom bundle 机制。
//
// 覆盖(≥6 条):
//   1. setup 阶段返回 scope,但 init 尚未跑(onLoad 未触发)—— 用 init 唯一写入的
//      $source.routeSignature 仍为初值 '' 作为 _initialized=false 的可观测代理
//   2. onLoad(query) 触发后,scope.$getContext() 能读到 query 值
//   3. onLoad 后 init 已自动跑(_initialized 变 true 的可观测代理:$source 被 init 写入)
//   4. onShow 触发后 scope.$status.active === true
//   5. onHide 触发后 scope.$status.active === false
//   6. onUnload 触发后 scope.$disposed === true
//   7. 全程外部代码没有调用任何 scope.$xxx —— 本测试只调用 triggers.*(uni 生命周期),
//      从不引用 scope.$init/$enter/$leave/$destroy;断言 7 复核"仅靠 triggers.* 驱动就
//      走完 init→enter→leave→destroy 全程",反证生命周期确由 adapter 托管而非外部调用。
//      (无法用 spy 区分 adapter 内部调用与外部调用:二者经同一对象属性,故改为结构性复核。)
//
// 追加(经 mock 层验证两组生命周期序列,均不进真机):
//   序列 A — entered⇄left 循环:onLoad → onShow → onHide → onShow → onHide,
//     断言第二次 onShow 后 active 回 true(验证 left→entered 回边),第二次 onHide 后
//     active 回 false,全程 $disposed 保持 false。
//   序列 B — 裸 onUnload(跳过 onHide):onLoad → onShow → onUnload(不调 onHide),
//     断言 onUnload 后 $disposed === true。这条复核库层 $destroy 是否允许从 entered
//     直接进:库 index.js $destroy 内 `if (controller.isEntered()) runLeave()` 会自动
//     先 leave 再销毁,故 entered→destroyed 不撞 guard —— 库已支持裸销毁(见 docs)。
//     序列 B 的 onUnload 只调 scope.$destroy(),不碰 registry;销毁后库 self-evict
//     摘除该 id,下一序列 mount 自然拿到全新 scope —— 测的就是生产路径。
//
// 真·断言(失败抛错)。运行见 run.mjs。
import './setup-dom'
import { createApp, h } from 'vue'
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

// 每条序列用独立的 mount + triggers.reset(),拿到全新 scope 实例
// (序列 B 会销毁 scope,不能复用)。
//
// 序列隔离不再靠 harness 手动删 registry —— 那是上一轮的临时手段,掩盖了库层
// bug。库侧已做双层防御(v0.2-alpha-uniapp-spike):①definePageScope 命中缓存时
// 若 cached.$disposed 为真则 delete 后重建;②$destroy 在 $disposed=true 后
// self-evict(cached===scope 守卫)。故序列 B 的 onUnload 只调 scope.$destroy(),
// 销毁后该 id 自动从 registry 摘除,下一序列 mount 自然拿到全新 scope —— 这正是
// 生产路径(adapter 不碰 registry)。
function mountAdapter(): any {
  triggers.reset()
  let scope: any
  const app = createApp({
    setup() {
      scope = useApplyScopeInMiniapp()
      return () => h('div')
    },
  })
  app.mount(document.createElement('div'))
  return scope
}

function main() {
  triggers.reset()

  // 端到端状态轨迹:每个 triggers.* 之后记录一个观测点,断言 7 复核完整轨迹。
  // 本测试自始至终只触碰 triggers.*,从不引用 scope.$init/$enter/$leave/$destroy。
  const trace: string[] = []
  let scope: any

  const app = createApp({
    setup() {
      scope = useApplyScopeInMiniapp()
      return () => h('div')
    },
  })
  app.mount(document.createElement('div'))

  // 1. setup 后返回 scope,init 尚未跑(onLoad 未触发)。
  //    init 是唯一写 $source.routeSignature 的地方,此时应为初值 ''。
  assert(scope && typeof scope.$init === 'function', 'setup 返回有效 scope')
  assert(
    scope.$source.routeSignature === '',
    'onLoad 未触发时 init 未跑(_initialized=false 代理:$source.routeSignature 仍为初值)',
  )
  assert(scope.$status.active === false, 'onLoad 前 $status.active 为 false')
  assert(scope.$disposed === false, 'onLoad 前 $disposed 为 false')
  trace.push('setup:active=' + scope.$status.active + ',disposed=' + scope.$disposed)

  // 2 + 3. onLoad(query) 触发:context 读到 query,且 init 自动跑(写入 $source)。
  triggers.load({ activityId: 'A123', from: 'banner' })
  trace.push('load:routeSig=' + scope.$source.routeSignature)
  assert(scope.$getContext().activityId === 'A123', 'onLoad 后 $getContext() 读到 query.activityId')
  assert(
    scope.$source.activityId === 'A123' && scope.$source.routeSignature === 'activityId=A123&from=banner',
    'onLoad 后 init 自动跑(_initialized=true 代理:$source 被 init 按 query 写入)',
  )

  // 4. onShow → $enter → $status.active true
  triggers.show()
  assert(scope.$status.active === true, 'onShow 后 $status.active 为 true')
  trace.push('show:active=' + scope.$status.active)

  // 5. onHide → $leave → $status.active false
  triggers.hide()
  assert(scope.$status.active === false, 'onHide 后 $status.active 为 false')
  trace.push('hide:active=' + scope.$status.active)

  // 6. onUnload → $destroy → $disposed true
  triggers.unload()
  assert(scope.$disposed === true, 'onUnload 后 $disposed 为 true')
  trace.push('unload:disposed=' + scope.$disposed)

  // 7. 仅靠 triggers.*(uni 生命周期)就走完 init→enter→leave→destroy 全程,
  //    本测试从未引用 scope.$init/$enter/$leave/$destroy —— 反证生命周期由 adapter 托管。
  const expected = [
    'setup:active=false,disposed=false',
    'load:routeSig=activityId=A123&from=banner',
    'show:active=true',
    'hide:active=false',
    'unload:disposed=true',
  ]
  assert(
    JSON.stringify(trace) === JSON.stringify(expected),
    '仅靠 uni 生命周期 triggers 驱动即走完完整轨迹(外部零调用 scope.$xxx,生命周期全由 adapter 托管)',
  )

  // 上面场景 1~7 末尾 triggers.unload() 已 $destroy 了首个 'apply' scope:
  // 库 self-evict 已把它摘出 registry。故下面序列 B 的 mountAdapter() 不靠 harness
  // 删 registry 就能拿到全新 scope —— 这正是要验证的生产路径(adapter 不碰 registry)。
  // 先存下被销毁的旧实例引用,序列 B 拿到新实例后断言二者不是同一对象。
  const disposedScope = scope

  // ===== 序列 B — 裸 onUnload(跳过 onHide),且验证 disposed scope 不被复用 =====
  // onLoad → onShow → onUnload(不调 onHide):从 entered 直接销毁。
  // 库 $destroy 内 isEntered() 时自动先 runLeave,故不撞 guard —— 库已支持裸销毁。
  // 关键:上一个 'apply' scope 已 disposed+evict,本次 mount 必须拿到全新实例
  //（库 definePageScope 命中 disposed 缓存时重建;此处实际是 evict 后已无缓存)。
  console.log('\n[序列 B] 裸 onUnload(跳过 onHide,从 entered 直接销毁)')
  const b = mountAdapter()
  assert(b !== disposedScope, 'B: mount 拿到全新 scope,不复用上一个已 disposed 的实例')
  assert(b.$disposed === false, 'B: 新 scope 初始 $disposed 为 false(非复用死 scope)')
  triggers.load({ activityId: 'B777' })
  triggers.show()
  assert(b.$status.active === true, 'B: onShow 后 active 为 true(处于 entered)')
  triggers.unload()
  assert(b.$disposed === true, 'B: 裸 onUnload(未调 onHide)后 $disposed 为 true(entered→destroyed 直达)')
  assert(b.$status.active === false, 'B: 裸销毁后 active 落回 false($destroy 内自动 leave)')

  // ===== 序列 A — entered⇄left 循环 =====
  // 序列 B 已 $destroy+evict,本次 mount 同样靠库自身从 disposed/空 registry 拿全新 scope。
  // onLoad → onShow → onHide → onShow → onHide,验证 left→entered 回边可走多次。
  console.log('\n[序列 A] entered⇄left 循环')
  const a = mountAdapter()
  assert(a !== b, 'A: mount 拿到全新 scope,不复用序列 B 已 disposed 的实例')
  triggers.load({ activityId: 'A999' })
  triggers.show()
  assert(a.$status.active === true, 'A: 第一次 onShow 后 active 为 true')
  triggers.hide()
  assert(a.$status.active === false, 'A: 第一次 onHide 后 active 为 false(进入 left)')
  triggers.show()
  assert(a.$status.active === true, 'A: 第二次 onShow 后 active 回 true(left→entered 回边可走)')
  triggers.hide()
  assert(a.$status.active === false, 'A: 第二次 onHide 后 active 回 false')
  assert(a.$disposed === false, 'A: entered⇄left 全程 $disposed 保持 false')

  console.log('\nRESULT: ALL PASS (' + assertCount + ' assertions)')
}

main()
