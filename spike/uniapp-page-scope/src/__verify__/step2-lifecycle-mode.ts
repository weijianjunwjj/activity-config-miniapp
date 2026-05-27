// Step 2 runtime 验证:lifecycle mode (auto | manual)
//
// 验证 4 条:
//   1. 不传 lifecycle 字段 → 默认 auto,onMounted 自动触发 $enter
//   2. 显式 lifecycle:'auto' → onMounted 自动触发 $enter
//   3. 显式 lifecycle:'manual' → onMounted 不触发 $enter,必须显式 $enter() 才进入
//   4. 显式 lifecycle:'manual' → setup 阶段不自动 $init,init 副作用缺席,
//      显式 $init() 后才出现(以 init 副作用代理观察 _initialized 私有标志)
//
// 运行方式见同目录 run.mjs:用 esbuild 把 vue 强制 alias 成 spike 单一副本后再跑,
// 规避 pnpm link 的双 Vue 实例问题.
import './setup-dom'
import { createApp, h, nextTick } from 'vue'
import { definePageScope } from 'vue-page-scope'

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

async function main() {
  // 1) 不传 lifecycle → auto 默认
  let s1: any
  mount(() => {
    s1 = definePageScope('verify-c1', { state: () => ({}) })()
  })
  await nextTick()
  const c1 = s1.$status.active === true
  console.log(`1) auto(default):  after mount $status.active=${s1.$status.active}  -> ${c1 ? 'PASS' : 'FAIL'}`)

  // 2) 显式 auto
  let s2: any
  mount(() => {
    s2 = definePageScope('verify-c2', { lifecycle: 'auto', state: () => ({}) })()
  })
  await nextTick()
  const c2 = s2.$status.active === true
  console.log(`2) auto(explicit): after mount $status.active=${s2.$status.active}  -> ${c2 ? 'PASS' : 'FAIL'}`)

  // 3) manual → onMounted 不触发 enter
  let s3: any
  mount(() => {
    s3 = definePageScope('verify-c3', { lifecycle: 'manual', state: () => ({}) })()
  })
  await nextTick()
  const before3 = s3.$status.active
  s3.$enter()
  const after3 = s3.$status.active
  const c3 = before3 === false && after3 === true
  console.log(`3) manual enter:   active before $enter=${before3}, after $enter=${after3}  -> ${c3 ? 'PASS' : 'FAIL'}`)

  // 4) manual → setup 不自动 init(用 init 副作用代理观察)
  let s4: any
  mount(() => {
    s4 = definePageScope('verify-c4', {
      lifecycle: 'manual',
      state: () => ({ initRan: false }),
      init() {
        ;(this as any).initRan = true
      },
    })()
  })
  await nextTick()
  const before4 = s4.initRan
  s4.$init()
  const after4 = s4.initRan
  const c4 = before4 === false && after4 === true
  console.log(`4) manual init:    initRan before $init=${before4}, after $init=${after4}  -> ${c4 ? 'PASS' : 'FAIL'}`)

  const all = c1 && c2 && c3 && c4
  console.log(`\nRESULT: ${all ? 'ALL PASS (4/4)' : 'SOME FAILED'}`)
  if (!all) process.exit(1)
}

main()
