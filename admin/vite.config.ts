import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 独立子工程；dev 时 /api 代理到 NestJS（全局前缀 'api'，默认端口 3000）。
// 不重写路径：/api/... → http://localhost:3000/api/...
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    // 强制全仓只用一份 vue。后续 vue-page-scope 经 npm link 接入时，
    // symlink 库可能解析到自带的 vue 副本 → 双 Vue 实例（reactivity/inject 失效）。
    // 提前埋护栏，edit 增量接 scope 时无需再改。
    dedupe: ['vue'],
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
