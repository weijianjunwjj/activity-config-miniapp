// Step 2 验证运行器
//
// 为什么需要 esbuild bundle 而不能直接 tsx/node 跑:
//   spike 工程通过 pnpm link 消费 vue-page-scope,库内部 import 'vue' 解析到库自己的
//   node_modules/vue,与脚本 import 的 spike vue 不是同一份 —— 双 Vue 实例会让
//   getCurrentInstance() 失效.这里用 esbuild 的 alias 把所有 'vue' 强制指向 spike
//   的单一副本,bundle 成单文件后再跑,从根本上消除双实例.
//
// 用法: node src/__verify__/run.mjs
import { build } from 'esbuild'
import { createRequire } from 'module'
import path from 'path'

const require = createRequire(import.meta.url)
const vueDir = path.dirname(require.resolve('vue'))
const outfile = path.resolve('dist/__verify__/step2.mjs')

await build({
  entryPoints: [path.resolve('src/__verify__/step2-lifecycle-mode.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile,
  alias: { vue: vueDir },
  external: ['@happy-dom/global-registrator', 'happy-dom'],
  logLevel: 'warning',
})

await import('file://' + outfile)
