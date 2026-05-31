// A–I 真机清单 E 组(销毁后异步回写不崩 + effectScope.stop() 释放订阅 + $loading 双路径归位)
// —— mock 层验证。
//
// 命名用 groupE- 而非 step6-:Step 1–5 已封版(tag v0.2.0-alpha.1),A–I 真机清单不是新 Step。
// 本脚本零库改动、零探针改动(库停 v0.2.0-alpha.1,adapter/scope 停 Step 5 形态),
// 只新增本验证脚本 + run.mjs alias 扩 groupE 条件。
//
// mock 机制(沿用 step5/groupC/groupD 老路):run.mjs 用 esbuild + vue dedupe 强制单一 Vue
//   副本;经 adapter 的子场景把 @dcloudio/uni-app alias 到 step5-uni-app-mock(triggers.*)。
//
// 回读(E 组前置)已确认的库行为,本脚本据此断言,不改库:
//   - 声明过的 state 顶层 key 的 setter 有 $disposed 守卫(index.js:243-249):disposed 后
//     主动挡 set + warn,写不进。探针 simulateAsyncWrite 写的 counter 正属此类。
//   - 直接挂的 reactive 容器($source/$loading/$state/$status)无写守卫:disposed 后写得进,
//     但 effectScope.stop()(index.js:515)已断 watch/computed 订阅,写进去也没人听 —— 不崩。
//   - 探针延时走裸 setTimeout(lifecycle.ts:60),库的 clearAllIntervals 只清 $setInterval,
//     管不到它:销毁后回调照样回来(「回调回来写 disposed scope」场景)。
//   - $loading 库内建(index.js:232),async action 自动追踪(index.js:293-305),resolve/reject
//     双路径都接 finishLoading 归位(index.js:299-302);disposed 后 finishLoading 短路
//     (index.js:281)—— 这是 disposed 短路,不是「归位」语义,不进第 3 条主断言。
//
// 三条主断言:
//   第 1 条 1a-guarded(adapter + 探针 counter):销毁后异步回写 counter 被守卫短路、写不进、
//           预期 warn 精确匹配、finishLoading 在 disposed 下短路不写 $loading。
//   第 1 条 1b-unguarded(makeScope + $source 容器):销毁后写无守卫容器字段写得进、不崩、
//           destroy 前注册的该字段 watch 不再触发(stop 断订阅兜底)。
//   第 2 条(makeScope):effectScope.stop() 释放反应式订阅 —— 改已注册依赖后 watch 不再触发
//           (决定性验证)。computed 语义校正:stop 断的是 computed 作为反应式 effect 的订阅
//           (不再 push 给 watcher),但其惰性 getter 仍在 —— 主动读 .value 遇脏依赖照常重算。
//   第 3 条(makeScope + resolve/reject action):$loading 调用中 true、resolve 后 false、
//           reject 后也 false(库内建双路径归位,对库断言)。
//
// 边界划清:回读已确认库守卫不全覆盖(只覆盖声明的顶层 key,reactive 容器无守卫),本组如实
//   记为 limitation 候选,不给容器补守卫、不动状态机/公共 API。E 组 mock 阶段零库改动、零探针改动。
//
// 真·断言(失败抛错)。运行:node src/__verify__/run.mjs src/__verify__/groupE-async-destroy.ts

// ===== fake timer:安装时机 + 安装目标都有讲究(E 组实测定位)=====
// 探针 simulateAsyncWrite 内 `await new Promise(r => setTimeout(r, delayMs))` 的 setTimeout
// 是裸全局引用。两个坑(D 组验 setInterval 时未踩到,E 组探针的 setTimeout 才暴露真实绑定):
//   1) happy-dom 的 GlobalRegistrator.register()(在 `import './setup-dom'` 内执行)会把
//      globalThis 整体换成它自己的 window —— register 后 globalThis !== global。故 fake 必须
//      装在 setup-dom 之后,否则被 register 覆写回去。
//   2) bundle 后探针的裸 `setTimeout` 词法绑定解析到 Node 真正的 `global`(不是被 register
//      换掉的 globalThis)。故必须覆写 global.setTimeout(globalThis 作兜底)才能拦到裸引用。
// fireAll() 手动 fire 收表的回调(D 组 setInterval tick 同款手法,这里扩到 setTimeout)。
// 顺带接管 setInterval/clearInterval:1a 经 adapter 会触发库 $setInterval(enter 起 interval),
// 收进表后不 fire,避免真实 Node interval 漏成墙钟 timer 拖住进程。纯测试侧时钟控制,不改库/adapter。
import './setup-dom'

type TimerEntry = { id: number; fn: () => void; alive: boolean }
const timeoutTable: TimerEntry[] = []
let timeoutSeq = 1
const intervalTable: TimerEntry[] = []
let intervalSeq = 1

// timeoutTable 会混入 happy-dom / Vue mount 自身登记的 setTimeout(实测 mount 后表里已有
// 噪声项),故不能用「绝对存活数」断言探针。改用快照:snapshot() 记当前表长,之后的
// pendingSince/fireSince 只看快照点之后新增的条目,精确隔离探针那一个 setTimeout。
const fakeTimer = {
  snapshot() {
    return timeoutTable.length
  },
  // 快照点之后新增且仍存活的 setTimeout 数(隔离 mount 噪声,只数探针登记的)。
  pendingSince(mark: number) {
    return timeoutTable.slice(mark).filter((e) => e.alive).length
  },
  // 只 fire 快照点之后新增的存活回调(setTimeout 语义:一次性,fire 后失活)。
  // 不动 mark 之前的噪声项,避免误触 happy-dom 内部 timer。
  fireSince(mark: number) {
    timeoutTable.slice(mark).filter((e) => e.alive).forEach((e) => {
      e.alive = false
      e.fn()
    })
  },
}

// 覆写目标:Node 真 global(裸引用解析到此)+ globalThis(兜底)。两者都盖,确保库与探针
// 无论解析到哪个都被拦截。typeof global 守卫:非 Node 环境退化为只盖 globalThis。
const timerHosts: any[] = [
  typeof global !== 'undefined' ? (global as any) : null,
  globalThis as any,
].filter(Boolean)
for (const host of timerHosts) {
  host.setTimeout = (fn: () => void, _delay?: number) => {
    const id = timeoutSeq++
    timeoutTable.push({ id, fn, alive: true })
    return id as any
  }
  host.clearTimeout = (id: any) => {
    const e = timeoutTable.find((x) => x.id === id)
    if (e) e.alive = false
  }
  host.setInterval = (fn: () => void, _delay?: number) => {
    const id = intervalSeq++
    intervalTable.push({ id, fn, alive: true })
    return id as any
  }
  host.clearInterval = (id: any) => {
    const e = intervalTable.find((x) => x.id === id)
    if (e) e.alive = false
  }
}

// 微任务刷新:fireAll 让 Promise resolve,但 await 之后的续体(this.counter += 100)排在
// 微任务队列。用一个真实微任务(queueMicrotask 不依赖被覆盖的 timer)等续体跑完。
function flushMicrotasks(): Promise<void> {
  return new Promise<void>((resolve) => queueMicrotask(() => resolve()))
}
import { createApp, h, defineComponent } from 'vue'
import { definePageScope } from 'vue-page-scope'
import { triggers } from './step5-uni-app-mock'
import { useApplyScopeInMiniapp } from '../page-scope-uniapp/lifecycle'

let assertCount = 0
function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg)
  assertCount++
  console.log('  PASS #' + assertCount + ': ' + msg)
}

// ===== warning 监控:E 组口径「零非预期 warning」,但 1a 有 1 条预期 warn =====
// 预期 warn:1a 销毁后写声明的 counter,库 setter 守卫打 warn(index.js:245)。文案口径按回读
// 已读出的精确文案。其余全程预期零 warning;任何非预期 warning 逐条归因,算失败。
const EXPECTED_WARN_1A = '[vue-page-scope] scope "apply" 已销毁,忽略对 "counter" 的写入'
let warnCount = 0
const warnTexts: string[] = []
const origWarn = console.warn.bind(console)
console.warn = (...args: any[]) => {
  warnCount++
  warnTexts.push(args.map((a) => String(a)).join(' '))
  origWarn(...args)
}

// helper(沿用 step3 makeScope):在真实 Vue 组件 setup 内创建 scope,getCurrentInstance() 有效。
// 用于 1b / 第2条 / 第3条 —— 这些需要在 scope 定义里挂 watch/getters/自定义 action,
// 是「mock 层临时定义 scope」(不动 spike 工程的 adapter/探针)。
// 强制 lifecycle: 'manual'(沿用 step3 makeScope):auto 模式 mount 会自动 $init,本测试随后
// 还要显式 $init/$enter/$leave 驱动状态机,manual 下生命周期完全由测试控制,避免自动 $init
// 与显式 $init 撞成「$init 只能调用一次」warning。
function makeScope(options: any): any {
  let captured: any
  const comp = defineComponent({
    setup() {
      const useScope = (definePageScope as any)(
        'groupE-' + Math.random().toString(36).slice(2),
        { lifecycle: 'manual', ...options },
      )
      captured = useScope()
      return () => h('div')
    },
  })
  const app = createApp(comp)
  app.mount(document.createElement('div'))
  return captured
}

// Vue watch 默认 flush:'pre',异步(微任务)触发。改完依赖后需 flush 微任务 watcher 才跑。
// 复用 flushMicrotasks();watcher 调度排在微任务,一次 flush 足够(必要时调用方多 flush 一轮)。

// adapter 挂载(沿用 groupD mountAdapter):用于 1a —— 走真实探针 simulateAsyncWrite + counter。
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

// ====== 第 1 条 1a-guarded:销毁后异步回写 counter(声明的顶层 key)被守卫短路 ======
async function part1a_guardedCounter() {
  console.log('\n[第1条 1a-guarded] 销毁后异步回写 counter —— $disposed setter 守卫主动短路,写不进')
  const warnBefore = warnCount
  const scope = mountAdapter()

  triggers.load({ activityId: 'E1a' })
  triggers.show()
  assert(scope.$status.active === true, '1a: show 后 entered(active true)')

  // 调探针:裸 setTimeout 登记 1.5s 延时,此刻不 fire(回调仍 pending)。
  // 探针是 async action,库给它包了 $loading 自动追踪(调用即 true)。
  // 快照隔离 mount 噪声:只看本次探针调用新增的 setTimeout。
  const mark = fakeTimer.snapshot()
  const p = scope.simulateAsyncWrite(1500)
  assert(fakeTimer.pendingSince(mark) === 1, '1a: simulateAsyncWrite 登记 1 个 pending setTimeout(裸 setTimeout,库 clearAllIntervals 管不到)')
  assert(scope.$loading['simulateAsyncWrite'] === true, '1a: async action 调用中 $loading[simulateAsyncWrite] = true(库自动追踪)')

  const counterBeforeDestroy = scope.counter

  // 销毁:onUnload → $destroy。effectScope.stop() 断订阅,但裸 setTimeout 回调不被清。
  triggers.unload()
  assert(scope.$disposed === true, '1a: unload 后 $disposed true')
  assert(fakeTimer.pendingSince(mark) === 1, '1a: 销毁后回调仍 pending —— 裸 setTimeout 不在 $setInterval 托管表,clearAllIntervals 清不掉')

  // 让 1.5s 回调回来:fire setTimeout → Promise resolve → await 续体(this.counter += 100)跑。
  // 只 fire 探针那一个(mark 之后),不动 mount 噪声项。
  let threw = false
  try {
    fakeTimer.fireSince(mark)
    await flushMicrotasks() // 等 await 续体执行完
    await p.catch(() => {}) // 探针 action 本身 resolve,catch 兜底防意外 rejection 漏网
  } catch (e) {
    threw = true
  }

  // ① 回调执行不抛错
  assert(threw === false, '1a①: 销毁后异步回调执行不抛错')
  // ② counter 不增长(被 $disposed setter 守卫短路,+100 写不进)
  assert(scope.counter === counterBeforeDestroy, '1a②: counter 不增长(销毁后 +100 被 $disposed setter 守卫短路,写不进 —— 实测 ' + scope.counter + ' === ' + counterBeforeDestroy + ')')
  // ③ 预期 warn 精确匹配(销毁后写声明的 counter,库 setter 打 warn)
  const newWarns = warnTexts.slice(warnBefore)
  const guardWarns = newWarns.filter((t) => t === EXPECTED_WARN_1A)
  assert(guardWarns.length === 1, '1a③: 预期 warn 精确匹配 1 次「' + EXPECTED_WARN_1A + '」(实测命中 ' + guardWarns.length + ' 次,本段总新增 warn ' + newWarns.length + ' 条)')
  assert(newWarns.length === 1, '1a③附: 本段仅此 1 条预期 warn,无其它非预期 warn(实测新增 ' + newWarns.length + ' 条)')
  // ④ finishLoading 在 disposed 下短路:$loading[simulateAsyncWrite] 不被写(停在 disposed 前的值)
  //    库 finishLoading 开头 if (scope.$disposed) return(index.js:281),故 disposed 后 resolve
  //    回调进 finishLoading 直接短路,不改 $loading。它停在调用时置的 true,不会被归位成 false。
  assert(scope.$loading['simulateAsyncWrite'] === true, '1a④: finishLoading 在 disposed 下短路,$loading[simulateAsyncWrite] 不被写(停在 true,未归位 —— 这是 disposed 短路非归位语义)')
}

// ====== 第 1 条 1b-unguarded:销毁后写 $source 容器字段(无守卫)写得进 + stop 断订阅 ======
async function part1b_unguardedSource() {
  console.log('\n[第1条 1b-unguarded] 销毁后写 $source.probeField(无守卫容器)—— 写得进,stop 已断该字段 watch')
  const warnBefore = warnCount
  let watchHits = 0

  // probeField:init 不写、与 routeSignature/activityId 不冲突的名字。
  // watch 注册在 options.watch 内 → 库把它放进 effectScope.run,受 scope.stop() 管。
  const scope = makeScope({
    source: () => ({ activityId: '', routeSignature: '', probeField: '' }),
    state: () => ({ n: 0 }),
    watch: {
      '$source.probeField'(this: any) {
        watchHits++
      },
    },
    init() { /* 不写 probeField */ },
  })

  scope.$init()
  scope.$enter()

  // entered 状态下先确认 watch 通路活着:改 probeField 应触发一次(watch 异步,flush 后才计)。
  scope.$source.probeField = 'before'
  await flushMicrotasks()
  assert(watchHits === 1, '1b: destroy 前改 $source.probeField,watch 触发 1 次(订阅活着)')

  const hitsBeforeDestroy = watchHits
  scope.$destroy()
  assert(scope.$disposed === true, '1b: $destroy 后 $disposed true')

  // 销毁后写无守卫容器字段:写得进(reactive 容器无 setter 守卫),且不崩。
  let threw = false
  try {
    scope.$source.probeField = 'x'
  } catch (e) {
    threw = true
  }
  await flushMicrotasks() // 给「本应触发的 watch」留出调度窗口,坐实它确实没被调度
  // ① 写入不抛错
  assert(threw === false, '1b①: 销毁后写 $source.probeField 不抛错')
  // ② 写得进($source 容器无守卫)
  assert(scope.$source.probeField === 'x', '1b②: $source.probeField === "x"(无守卫,写得进 —— limitation 候选:容器无 $disposed 守卫)')
  // ③ destroy 前注册的 watch 在这次写后不再触发(effectScope.stop() 已断订阅)
  assert(watchHits === hitsBeforeDestroy, '1b③: 销毁后写 probeField,该字段 watch 不再触发(stop 断订阅,计数冻结在 ' + hitsBeforeDestroy + ')')
  // 该段预期零 warn(写无守卫容器库不打 warn —— 这正是 limitation:容器写无任何提示)
  assert(warnCount === warnBefore, '1b附: 本段零 warn(写无守卫容器静默,limitation 佐证)')
}

// ====== 第 2 条:effectScope.stop() 释放反应式订阅 —— watch 不再触发;computed 惰性读不冻结 ======
async function part2_stopReleasesSubscriptions() {
  console.log('\n[第2条] effectScope.stop() 释放反应式订阅 —— destroy 后改依赖,watch 不再触发(computed 惰性读照常重算)')
  const warnBefore = warnCount
  let watchHits = 0
  let computedEvals = 0

  // watch 依赖 state.count;computed(getter)依赖 state.count。两者都注册在 effectScope 内。
  const scope = makeScope({
    state: () => ({ count: 0 }),
    getters: {
      // 每次重新求值时 computedEvals++,用来侧面观察 computed 是否还在响应依赖变化。
      doubled(this: any) {
        computedEvals++
        return this.count * 2
      },
    },
    watch: {
      count(this: any) {
        watchHits++
      },
    },
    actions: {
      inc(this: any) { this.count += 1 },
    },
    init() { /* no-op */ },
  })

  scope.$init()
  scope.$enter()

  // destroy 前:改依赖,watch 触发(异步,flush 后才计);读 computed 触发求值。坐实订阅活着。
  scope.inc()
  await flushMicrotasks()
  assert(watchHits === 1, '第2条: destroy 前 inc(),count 的 watch 触发 1 次(订阅活着)')
  const d1 = scope.doubled // 触发一次求值(惰性)
  assert(d1 === 2 && computedEvals >= 1, '第2条: destroy 前读 doubled === 2(computed 正常求值)')
  const evalsBefore = computedEvals
  // 再读一次不改依赖:computed 缓存命中,不重新求值。
  void scope.doubled
  assert(computedEvals === evalsBefore, '第2条: 依赖未变时再读 doubled 命中缓存,不重新求值(computed 响应式活着)')

  const hitsBeforeDestroy = watchHits
  scope.$destroy()
  assert(scope.$disposed === true, '第2条: $destroy 后 $disposed true')

  // destroy 后改已注册依赖(count):
  //   - watch 不再触发(stop 断订阅)—— 这是「stop 释放订阅」的纯净、决定性验证。
  //   - $patch 在 disposed 下被守卫短路(index.js:310),故用 $state 直接写绕过守卫,
  //     坐实「即便依赖真被改了,stop 后 watch 也不响应」。
  scope.$state.count = 999
  await flushMicrotasks() // 给「本应触发的 watch」留出调度窗口,坐实 stop 后确实没被调度
  assert(watchHits === hitsBeforeDestroy, '第2条①: destroy 后改 count(走 $state 绕守卫),watch 不再触发(stop 断订阅,计数冻结在 ' + hitsBeforeDestroy + ')')

  // computed 语义校正(回读后实测修正):effectScope.stop() 停的是 computed 作为「响应式
  // effect」的订阅 —— 它不再把变化推给 watcher/dependents。但 computed 的惰性 getter 仍在:
  // stop 后主动读 .value,若依赖已脏会重新求值(Vue computed 的 lazy 读语义,不被 stop 冻结)。
  // 故 destroy 后读 doubled 反映 count=999 → 1998,且发生一次重算。这与第2条① 不矛盾:
  //   「stop 释放订阅」= 不再有反应式 push(watcher 不触发,PASS 上一条);
  //   ≠ 冻结手动 .value 读。两者是不同语义,这里如实断言后者会 lazy 重算。
  const evalsBeforeRead = computedEvals
  const dAfter = scope.doubled
  assert(dAfter === 1998, '第2条②: destroy 后主动读 doubled 反映 count=999 → 1998(computed 惰性 getter 不被 stop 冻结,stop 只断反应式订阅非冻结手动读)')
  assert(computedEvals === evalsBeforeRead + 1, '第2条②附: 该读触发恰好一次惰性重算(依赖已脏,lazy 读重算 1 次;非反应式 push)')

  // 本段零 warn:$state 直接写无守卫(同 1b 容器),静默。
  assert(warnCount === warnBefore, '第2条附: 本段零 warn(走 $state 绕守卫,无 warn)')
}

// ====== 第 3 条:$loading 双路径归位(库内建,对库断言)======
async function part3_loadingBothPaths() {
  console.log('\n[第3条] $loading 双路径归位(库内建,resolve/reject 都归位)')
  const warnBefore = warnCount

  // mock 层临时定义两个 async action:一个 resolve、一个 reject。不动 spike 工程。
  // 注意:这两个 action 用真实微任务(Promise.resolve/reject),不依赖被覆盖的 setTimeout。
  const scope = makeScope({
    state: () => ({ n: 0 }),
    actions: {
      okAction(this: any) {
        return Promise.resolve('ok')
      },
      failAction(this: any) {
        return Promise.reject(new Error('x'))
      },
    },
    init() { /* no-op */ },
  })
  scope.$init()
  scope.$enter()

  // --- resolve 路径 ---
  const pOk = scope.okAction()
  assert(scope.$loading['okAction'] === true, '第3条 resolve: 调用中 $loading[okAction] === true')
  await pOk
  await flushMicrotasks() // 等库的 .then(finishLoading) 微任务跑完
  assert(scope.$loading['okAction'] === false, '第3条 resolve: resolve 后 $loading[okAction] === false(finishLoading 引用计数归零)')

  // --- reject 路径 ---
  const pFail = scope.failAction()
  assert(scope.$loading['failAction'] === true, '第3条 reject: 调用中 $loading[failAction] === true')
  // catch 掉 rejection,只验 $loading 归位(库 Promise.resolve(result).then(finishLoading, finishLoading) 双路径)。
  await pFail.catch(() => {})
  await flushMicrotasks()
  assert(scope.$loading['failAction'] === false, '第3条 reject: reject 后 $loading[failAction] === false(reject 路径也归位)')

  scope.$destroy()
  // 本段零 warn:resolve/reject 双路径归位全在 entered 态,无销毁后写。
  assert(warnCount === warnBefore, '第3条附: 本段零 warn(双路径归位在 entered 态完成)')
}

async function main() {
  triggers.reset()
  await part1a_guardedCounter()
  await part1b_unguardedSource()
  await part2_stopReleasesSubscriptions()
  await part3_loadingBothPaths()

  // ===== warning 口径复核 =====
  // E 组预期:恰好 1 条预期 warn(1a 销毁后写 counter 的守卫 warn),无其它非预期 warn。
  console.log('\n[warning 统计] 总 warning =', warnCount)
  if (warnCount > 0) {
    console.log('  warning 明细:')
    warnTexts.forEach((t, i) => console.log('   #' + (i + 1) + ' ' + t))
  }
  const unexpected = warnTexts.filter((t) => t !== EXPECTED_WARN_1A)
  assert(warnCount === 1, 'E 组预期恰好 1 条 warning(实测 ' + warnCount + ' 条)')
  assert(unexpected.length === 0, '零非预期 warning(唯一一条是 1a 守卫预期 warn,已精确匹配标注)')

  console.log('\nRESULT: ALL PASS (' + assertCount + ' assertions, 1 预期 warn 已标注)')
}

main()
