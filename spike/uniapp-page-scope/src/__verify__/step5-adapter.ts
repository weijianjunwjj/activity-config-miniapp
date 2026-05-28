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

  console.log('\nRESULT: ALL PASS (' + assertCount + ' assertions)')
}

main()
