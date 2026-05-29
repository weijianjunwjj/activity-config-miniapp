// A–I 真机清单 D 组(生命周期映射,清单标「最关键」)—— mock 层先行验证。
//
// 命名用 groupD- 而非 step6-:Step 1–5 已封版(tag v0.2.0-alpha.1),A–I 真机清单
// 不是新 Step。本脚本零库改动、零 adapter 改动(库停 v0.2.0-alpha.1,adapter 停 Step 5
// 形态),只新增验证脚本。
//
// mock 机制(沿用 step5/groupC 老路):run.mjs 用 esbuild + vue dedupe 强制单一 Vue 副本,
//   并把 @dcloudio/uni-app alias 到 step5-uni-app-mock(triggers.load/show/hide/unload
//   手动驱动 uni 生命周期)。
//
// 五组断言:
//   组 1:onLoad 与 setup 时序(坐实 setup 先于 onLoad)。
//   组 2:onShow 早于 onLoad —— 坐实库不排队 + created 态 enter 跑空 query(D 组核心价值,
//         真机做不到,因标准 uni-app 生命周期保证 onLoad 先于首次 onShow;此处用 mock 人为
//         制造逆序坐实库层行为,对应 docs D 节 limitation,不是 bug 验证)。
//   组 3:onHide → leave 暂停语义,interval 主动停(坐实核实点 2:runLeave 内 clearAllIntervals)。
//   组 4:onUnload → destroy + interval 停 + 销毁链幂等(裸销毁补 leave)。
//   组 5:销毁重建 identity 复核(disposed-reuse 双层防御,呼应 B3/groupC;不展开 D-4)。
//
// timer 控制(组 3/4):happy-dom 环境的 setInterval 是真实 Node timer,按墙钟推进、不可
//   "拨快"。库的 $setInterval 调用裸 setInterval(解析到 global)。故本脚本在测试侧安装一个
//   fake timer —— 覆盖 globalThis.setInterval/clearInterval,把注册的回调收进表,由
//   fakeClock.tick(n) 手动触发 n 次。这是纯测试侧时钟控制,不改 adapter 的 interval 实现,
//   也不改库。安装在 import 库/mount 之前,确保库 $setInterval 拿到的是 fake。
//
// 边界划清:effectScope.stop() 释放 watch/computed 订阅、销毁后异步回写不崩 —— 归 E 组,
//   本组不验。组 4 只验 destroy 调用 + interval 停 + 补 leave。
//
// 真·断言(失败抛错)。运行:node src/__verify__/run.mjs src/__verify__/groupD-lifecycle.ts

// ===== fake timer:必须在 import 库代码(经 lifecycle adapter)之前安装 =====
// 库 $setInterval 内的 setInterval 是裸全局引用,bundle 后在调用那刻读 globalThis,
// 故这里覆盖 globalThis 即可拦截。提供 tick(n) 手动推进。
type IntervalEntry = { id: number; fn: () => void; alive: boolean }
const intervalTable: IntervalEntry[] = []
let intervalSeq = 1
const fakeClock = {
  tick(times = 1) {
    for (let t = 0; t < times; t++) {
      // 复制快照:回调内若再注册/清理,不影响本轮。
      intervalTable.filter((e) => e.alive).forEach((e) => e.fn())
    }
  },
  aliveCount() {
    return intervalTable.filter((e) => e.alive).length
  },
}
;(globalThis as any).setInterval = (fn: () => void, _delay?: number) => {
  const id = intervalSeq++
  intervalTable.push({ id, fn, alive: true })
  return id as any
}
;(globalThis as any).clearInterval = (id: any) => {
  const e = intervalTable.find((x) => x.id === id)
  if (e) e.alive = false
}

import './setup-dom'
import { createApp, h, defineComponent } from 'vue'
import { triggers } from './step5-uni-app-mock'
import { useApplyScopeInMiniapp } from '../page-scope-uniapp/lifecycle'

let assertCount = 0
function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg)
  assertCount++
  console.log('  PASS #' + assertCount + ': ' + msg)
}

// ===== 预期 warning 监控:D 组口径「零非预期 warning」 =====
// 预判:组 2 的 created 态 enter 是静默放行(核实点 1:无任何忽略/warn 挡 created 态 enter),
// 故组 2 预期零 warning —— 这本身是 limitation 的佐证(库连 warn 都没有,纯静默)。
// 全脚本预期零 warning;任何 warning 都逐条归因,非预期的算失败。
let warnCount = 0
const warnTexts: string[] = []
const origWarn = console.warn.bind(console)
console.warn = (...args: any[]) => {
  warnCount++
  warnTexts.push(args.map((a) => String(a)).join(' '))
  origWarn(...args)
}

function mountAdapter(): any {
  triggers.reset()
  let scope: any
  const app = createApp(
    defineComponent({
      setup() {
        scope = useApplyScopeInMiniapp()
        return () => h('div')
      },
    }),
  )
  app.mount(document.createElement('div'))
  return scope
}

function group1_setupBeforeLoad() {
  console.log('\n[组 1] onLoad 与 setup 时序(setup 先于 onLoad)')
  const scope = mountAdapter()

  // setup 后、load 前:scope 已创建,init 未跑(routeSignature 仍为初值 '')。
  assert(scope && typeof scope.$init === 'function', '组1: setup 返回有效 scope')
  assert(scope.$source.routeSignature === '', '组1: load 前 init 未跑(routeSignature 仍为初值 \'\',init 副作用代理)')
  // setup 阶段 $getContext() 为初值 pageQuery={}(onLoad 才写入 query)。
  const ctxBefore = scope.$getContext()
  assert(ctxBefore && Object.keys(ctxBefore).length === 0, '组1: setup 阶段 $getContext() 为初值 {}(load 前)')

  // load 后:init 跑、$source 按 query 写入;$getContext() 反映 query。
  triggers.load({ activityId: 'D1', from: 'load' })
  assert(scope.$source.routeSignature === 'activityId=D1&from=load', '组1: load 后 init 跑,$source 按 query 写入')
  assert(scope.$getContext().activityId === 'D1', '组1: load 后 $getContext() 反映 query')

  triggers.unload() // 清场,self-evict,供后续组拿全新 scope
  return scope
}

function group2_showBeforeLoad() {
  console.log('\n[组 2] onShow 早于 onLoad —— 坐实库不排队 + created 态 enter 跑空 query')
  console.log('  (此逆序在标准 uni-app 不发生:onLoad 保证先于首次 onShow;此处 mock 人为制造)')
  const scope = mountAdapter()

  // 逆序:先 show(此时 init 未跑),再 load。
  // 库不排队、直接放行 created 态 enter:show 后 active 立即翻 true。
  assert(scope.$source.routeSignature === '', '组2: show 前 init 未跑(routeSignature 初值)')
  triggers.show()
  assert(scope.$status.active === true, '组2: created 态(未 init)triggers.show() 后 active 已 true —— 库不排队,$enter 直接放行')

  // created 态 enter 里 $getContext() 拿到 init 前的空值,而非 query —— 静默风险事实依据。
  // enter 钩子已在 show 那刻同步跑过;此处复核 enter 当时能见到的 context 为空。
  // adapter 的 enter 钩子不读 context(只起 interval),故这里直接断言 enter 触发那刻
  // pageQuery 仍为 {}(onLoad 尚未写入)—— 用 $getContext() 当下值代理(show 后、load 前)。
  const ctxAtEnter = scope.$getContext()
  assert(ctxAtEnter && Object.keys(ctxAtEnter).length === 0, '组2: show(早于 load)触发的 enter 期间 $getContext() 为空 {} —— created 态 enter 在未 init scope 上跑,拿不到路由')

  // 后续 load 跑 init、写 $source,但 enter 不补偿/重跑(_entered 独立于 _initialized)。
  triggers.load({ activityId: 'D2' })
  assert(scope.$source.routeSignature === 'activityId=D2', '组2: 随后 load 跑 init,$source 被写入')
  // enter 不会因 init 完成而重跑:active 仍是 show 那刻置的 true,无第二次 enter 副作用。
  // 用 interval 数复核 enter 只跑过一次(enter 起一个 interval;若补偿重跑会变两个)。
  assert(fakeClock.aliveCount() === 1, '组2: load(init 完成)后 enter 未补偿重跑(interval 仍只 1 个,enter 只跑过 show 那刻一次)')

  triggers.unload()
  return scope
}

function group3_hideLeavePause() {
  console.log('\n[组 3] onHide → leave 暂停语义,interval 主动停')
  const scope = mountAdapter()
  triggers.load({ activityId: 'D3' })
  triggers.show()
  assert(scope.$status.active === true, '组3: show 后 active true(interval 起)')
  assert(fakeClock.aliveCount() === 1, '组3: enter 后有 1 个活跃 interval')

  // 推进时钟:counter 自增(enter 里 $setInterval(() => this.tick(), 1000),tick 让 counter++)。
  fakeClock.tick(3)
  assert(scope.counter === 3, '组3: 推进时钟 3 次,counter 自增到 3(interval 驱动)')

  // hide → leave:runLeave 内 clearAllIntervals() 主动停 interval。
  triggers.hide()
  assert(scope.$status.active === false, '组3: hide 后 active false(进入 left)')
  assert(fakeClock.aliveCount() === 0, '组3: hide 后活跃 interval 清零(runLeave 内 clearAllIntervals 生效)')

  // leave 后推进时钟:counter 不再自增 —— 坐实「leave 暂停语义真的停了副作用」。
  const counterAtLeave = scope.counter
  fakeClock.tick(5)
  assert(scope.counter === counterAtLeave, '组3: leave 后推进时钟 counter 不再增长(interval 已停,暂停语义成立)')

  // 再 show:重建 interval,counter 重新计(新 interval),坐实 leave 清 / enter 重建往返。
  triggers.show()
  assert(scope.$status.active === true, '组3: 再 show 后 active 回 true')
  assert(fakeClock.aliveCount() === 1, '组3: 再 show 重建 1 个 interval(enter 重新起)')
  fakeClock.tick(2)
  assert(scope.counter === counterAtLeave + 2, '组3: 重建 interval 后推进 2 次,counter 在原值上续增(新 interval 工作)')

  triggers.unload()
  return scope
}

function group4_unloadDestroy() {
  console.log('\n[组 4] onUnload → destroy + interval 停 + 销毁链幂等(裸销毁补 leave)')
  const scope = mountAdapter()
  triggers.load({ activityId: 'D4' })
  triggers.show()
  assert(scope.$status.active === true, '组4: show 后 active true(entered,interval 起)')
  assert(fakeClock.aliveCount() === 1, '组4: entered 时有 1 个活跃 interval')

  // 裸销毁:从 entered 直接 unload(不经 hide)。$destroy 内 isEntered() → 自动先 runLeave。
  triggers.unload()
  assert(scope.$disposed === true, '组4: unload 后 $disposed true')
  assert(scope.$status.active === false, '组4: 裸销毁补 leave —— active 落回 false($destroy 内 isEntered() 自动先 runLeave)')
  assert(fakeClock.aliveCount() === 0, '组4: unload 后活跃 interval 清零(destroy 链 clearAllIntervals)')

  // 销毁后推进时钟:counter 不再增长(interval 已停)。
  const counterAtDestroy = scope.counter
  fakeClock.tick(4)
  assert(scope.counter === counterAtDestroy, '组4: 销毁后推进时钟 counter 不再增长(interval 已停)')

  return scope
}

function group5_rebuildIdentity(disposedScope: any) {
  console.log('\n[组 5] 销毁重建 identity 复核(disposed-reuse 双层防御)')
  const fresh = mountAdapter()
  assert(fresh !== disposedScope, '组5: 销毁后新一轮 setup 拿到全新 scope,不复用上一个 disposed 实例')
  assert(fresh.$disposed === false, '组5: 新 scope 初始 $disposed false(非复用死 scope)')
  triggers.unload() // 收尾清场
}

function main() {
  triggers.reset()
  group1_setupBeforeLoad()
  group2_showBeforeLoad()
  group3_hideLeavePause()
  const disposed = group4_unloadDestroy()
  group5_rebuildIdentity(disposed)

  // ===== warning 口径复核 =====
  console.log('\n[warning 统计] 总 warning =', warnCount)
  if (warnCount > 0) {
    console.log('  warning 明细:')
    warnTexts.forEach((t, i) => console.log('   #' + (i + 1) + ' ' + t))
  }
  assert(warnCount === 0, '零非预期 warning(D 组全程无 warning;组 2 created 态 enter 纯静默放行,连 warn 都没有 —— limitation 佐证)')

  console.log('\nRESULT: ALL PASS (' + assertCount + ' assertions)')
}

main()
