// Step 3 单测:lifecycle 状态机幂等
//
//   created → inited → entered ⇄ left → destroyed
//
// 幂等规则:
//   - $init   只执行一次,重复调用 dev warning
//   - $enter  destroyed 后无效,已 entered 时忽略
//   - $leave  仅 entered 状态触发,其他状态忽略
//   - $destroy 只执行一次,若当前 entered 自动先 $leave 再 stop effectScope
//
// 这是真·断言(失败抛错),不是 console.log 观察.运行见 run.mjs。
import './setup-dom'
import { createApp, h } from 'vue'
import { definePageScope } from 'vue-page-scope'

let assertCount = 0
function assert(cond: boolean, msg: string) {
  if (!cond) {
    throw new Error('ASSERTION FAILED: ' + msg)
  }
  assertCount++
  console.log('  PASS #' + assertCount + ': ' + msg)
}

function mount(setup: () => void) {
  const app = createApp({
    setup() {
      setup()
      return () => h('div')
    },
  })
  app.mount(document.createElement('div'))
  return app
}

// manual 模式 scope 工厂:不自动 init/enter,完全由测试显式驱动.每次唯一 id.
let seq = 0
function makeScope(): any {
  let scope: any
  mount(() => {
    scope = definePageScope('s3-' + seq++, {
      lifecycle: 'manual',
      state: () => ({ initN: 0, enterN: 0, leaveN: 0 }),
      init() {
        ;(this as any).initN++
      },
      enter() {
        ;(this as any).enterN++
      },
      leave() {
        ;(this as any).leaveN++
      },
    })()
  })
  return scope
}

function main() {
  // --- 规则 1: $init 只执行一次 ---
  const s1 = makeScope()
  assert(s1.initN === 0, 'manual 模式 setup 后 init 未自动执行 (initN=0)')
  s1.$init()
  s1.$init()
  s1.$init()
  assert(s1.initN === 1, '$init 调用 3 次,init hook 只执行 1 次 (initN=1)')

  // --- 规则 1b: $init 重复调用产生 dev warning ---
  const warnings: string[] = []
  const origWarn = console.warn
  console.warn = (...args: any[]) => {
    warnings.push(args.map(String).join(' '))
  }
  const s2 = makeScope()
  s2.$init() // 首次,不 warn
  s2.$init() // 重复,应 warn
  console.warn = origWarn
  assert(
    warnings.some((w) => w.includes('$init')),
    '$init 重复调用触发 dev warning(含 "$init")',
  )

  // --- 规则 2: $enter 已 entered 时忽略 ---
  const s3 = makeScope()
  s3.$enter()
  s3.$enter()
  assert(s3.enterN === 1, '$enter 调用 2 次,enter hook 只执行 1 次 (enterN=1)')
  assert(s3.$status.active === true, '$enter 后 $status.active === true')

  // --- 规则 3: $leave 仅 entered 状态触发 ---
  const s4 = makeScope()
  s4.$leave() // 未 enter,应被忽略
  assert(s4.leaveN === 0, '未 entered 时 $leave 被忽略 (leaveN=0)')
  s4.$enter()
  s4.$leave()
  assert(s4.leaveN === 1, 'entered 后 $leave 触发 (leaveN=1)')
  assert(s4.$status.active === false, '$leave 后 $status.active === false')

  // --- entered ⇄ left 往返 ---
  const s5 = makeScope()
  s5.$enter()
  s5.$leave()
  s5.$enter()
  assert(s5.enterN === 2 && s5.leaveN === 1, 'enter→leave→enter 往返:enterN=2 leaveN=1')
  assert(s5.$status.active === true, '再次 enter 后 active 回到 true')

  // --- 规则 4: $destroy 若 entered 自动先 $leave ---
  const s6 = makeScope()
  s6.$enter()
  s6.$destroy()
  assert(s6.leaveN === 1, '$destroy 在 entered 状态自动触发 $leave (leaveN=1)')
  assert(s6.$disposed === true, '$destroy 后 $disposed === true')

  // --- 规则 4b: $destroy 只执行一次 ---
  const s7 = makeScope()
  s7.$enter()
  s7.$destroy()
  s7.$destroy() // 重复,应 no-op
  assert(s7.leaveN === 1, '$destroy 调用 2 次,leave 只在首次触发一次 (leaveN=1)')

  // --- 规则 2b: $enter 在 destroyed 后无效 ---
  const s8 = makeScope()
  s8.$destroy()
  s8.$enter()
  assert(s8.enterN === 0, 'destroyed 后 $enter 无效 (enterN=0)')
  assert(s8.$status.active === false, 'destroyed 后 $enter 不改变 active')

  // --- 规则 1c: $init 在 destroyed 后无效(守卫 + warning) ---
  // 覆盖 GPT 评审稿 §4:destroy 后所有 lifecycle API 都应被守卫,包括 $init.
  const s9 = makeScope()
  s9.$init() // 正常 init,initN=1
  s9.$destroy()
  const warnings2: string[] = []
  const origWarn2 = console.warn
  console.warn = (...args: any[]) => {
    warnings2.push(args.map(String).join(' '))
  }
  s9.$init() // destroyed 后,应被守卫忽略且不重跑 init hook
  console.warn = origWarn2
  assert(s9.initN === 1, 'destroyed 后 $init 无效 (initN 不变,仍为 1)')
  assert(
    warnings2.some((w) => w.includes('$init')),
    'destroyed 后 $init 触发 dev warning(含 "$init")',
  )

  console.log('\nRESULT: ALL PASS (' + assertCount + ' assertions)')
}

main()
