// Step 4 单测:options.context + $getContext()
//
// 覆盖:
//   1. 不传 context → undefined
//   2. context 普通值 T → 返回该值
//   3. context Ref<T> → 解包 .value
//   4. context getter (() => T) → 调用并返回
//   5. setup 后 context 源变化 → 反映新值(惰性读取核心)
//   6. $init() 内 this.$getContext() 拿到 init 触发那刻的值
//   7. destroyed 后 → undefined 且打 warning
//   8. 与 v0.1 useScope(injected) 并存:两条访问面互不干扰
//
// 真·断言(失败抛错).运行见 run.mjs。
import './setup-dom'
import { createApp, h, ref } from 'vue'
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

let seq = 0
function mountScope(opts: any, injected?: any): any {
  let scope: any
  mount(() => {
    scope = definePageScope('s4-' + seq++, opts)(injected)
  })
  return scope
}

function main() {
  // 1. 不传 context → undefined
  const s1 = mountScope({ state: () => ({}) })
  assert(s1.$getContext() === undefined, '不传 context 时 $getContext() === undefined')

  // 2. 普通值 T
  const s2 = mountScope({ context: 'hello', state: () => ({}) })
  assert(s2.$getContext() === 'hello', 'context 为普通值 T 时返回该值')

  // 3. Ref<T> → 解包
  const r3 = ref('reffed')
  const s3 = mountScope({ context: r3, state: () => ({}) })
  assert(s3.$getContext() === 'reffed', 'context 为 Ref<T> 时解包 .value')

  // 4. getter () => T
  const s4 = mountScope({ context: () => 'getter-val', state: () => ({}) })
  assert(s4.$getContext() === 'getter-val', 'context 为 getter 时调用并返回结果')

  // 5. setup 后源变化 → 反映新值(惰性读取)
  const r5 = ref('before')
  const s5 = mountScope({ context: r5, state: () => ({}) })
  assert(s5.$getContext() === 'before', '初始 $getContext() === "before"')
  r5.value = 'after'
  assert(s5.$getContext() === 'after', 'context 源变化后 $getContext() 反映新值(惰性读取)')

  // 6. $init() 内拿到 init 触发那刻的值(manual 模式,显式驱动)
  const r6 = ref('init-A')
  let capturedAtInit: any = '__unset__'
  const s6 = mountScope({
    lifecycle: 'manual',
    context: r6,
    state: () => ({}),
    init(this: any) {
      capturedAtInit = this.$getContext()
    },
  })
  assert(capturedAtInit === '__unset__', 'manual 模式 setup 后 init 未自动跑(getContext 未捕获)')
  r6.value = 'init-B'
  s6.$init()
  assert(capturedAtInit === 'init-B', '$init() 内 $getContext() 拿到 init 触发那刻的值 (init-B)')

  // 7. destroyed 后 → undefined + warning
  const s7 = mountScope({ context: 'x', state: () => ({}) })
  s7.$destroy()
  const warnings: string[] = []
  const origWarn = console.warn
  console.warn = (...args: any[]) => {
    warnings.push(args.map(String).join(' '))
  }
  const afterDestroy = s7.$getContext()
  console.warn = origWarn
  assert(afterDestroy === undefined, 'destroyed 后 $getContext() === undefined')
  assert(
    warnings.some((w) => w.includes('$getContext')),
    'destroyed 后 $getContext() 打 dev warning(含 "$getContext")',
  )

  // 8. 与 useScope(injected) 并存,两条访问面互不干扰
  const s8 = mountScope({ context: 'ctx-val', state: () => ({}) }, { myKey: 'inj-val' })
  assert(s8.$getContext() === 'ctx-val', '并存:$getContext() 返回 options.context 解析值')
  assert(s8.myKey === 'inj-val', '并存:scope.<injectedKey> 仍返回 injected 的值')

  console.log('\nRESULT: ALL PASS (' + assertCount + ' assertions)')
}

main()
