// Step 2 验证运行器
//
// 为什么需要 esbuild bundle 而不能直接 tsx/node 跑:
//   spike 工程通过 pnpm link 消费 vue-page-scope,库内部 import 'vue' 解析到库自己的
//   node_modules/vue,与脚本 import 的 spike vue 不是同一份 —— 双 Vue 实例会让
//   getCurrentInstance() 失效.这里用 esbuild 的 alias 把所有 'vue' 强制指向 spike
//   的单一副本,bundle 成单文件后再跑,从根本上消除双实例.
//
// 用法:
//   node src/__verify__/run.mjs                                   # 默认跑 step2
//   node src/__verify__/run.mjs src/__verify__/step3-state-machine.ts
import { build } from 'esbuild'
import { createRequire } from 'module'
import path from 'path'

const require = createRequire(import.meta.url)
const vueDir = path.dirname(require.resolve('vue'))

const entry = process.argv[2] || 'src/__verify__/step2-lifecycle-mode.ts'
const outName = path.basename(entry).replace(/\.ts$/, '.mjs')
const outfile = path.resolve('dist/__verify__/' + outName)

// step5 / groupC / groupD / groupE / groupG 验证经 adapter,需要把 @dcloudio/uni-app 的生命周期 hook
// 替换为可手动触发的 mock —— 真实 hook 依赖运行中的小程序页面栈,在 node/happy-dom 下无法触发。
// groupC/groupD/groupE/groupG 复用 step5 的同一份 mock(triggers.* 驱动 onLoad/onShow/onHide/onUnload)。
// groupE 的 1a 子场景经 adapter 跑探针,其余子场景用 definePageScope 直驱,但仍需该 alias 兜底。
// groupG 类 B 用 hooks.* 切片精确触发某一 page 实例的 onLoad(共享 mock 的并发隔离)。
const alias = { vue: vueDir }
if (
  entry.includes('step5') ||
  entry.includes('groupC') ||
  entry.includes('groupD') ||
  entry.includes('groupE') ||
  entry.includes('groupG')
) {
  alias['@dcloudio/uni-app'] = path.resolve('src/__verify__/step5-uni-app-mock.ts')
}

await build({
  entryPoints: [path.resolve(entry)],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile,
  alias,
  external: ['@happy-dom/global-registrator', 'happy-dom'],
  logLevel: 'warning',
})

await import('file://' + outfile)
