import { defineConfig } from "vite";
import uni from "@dcloudio/vite-plugin-uni";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [uni()],
  resolve: {
    // vue-page-scope 经 npm link（symlink → D:/VSCode/vue-page-scope）接入，库内 import
    // 的 vue 与消费侧 vue 会成两份独立副本 → getCurrentInstance/inject 失效。
    // dedupe 强制 vue 单副本兜底（spike 发现 1 预警的雷，与 spike vite.config 一致）。
    dedupe: ["vue"],
  },
});
