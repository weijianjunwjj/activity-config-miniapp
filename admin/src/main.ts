import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import './styles/dashboard.css' // 设计系统：令牌 + EP 变量覆盖（须在 element-plus css 之后）
import App from './App.vue'
import { router } from './router'

// v0.1：Element Plus 全量注册（demo 量级足够，不上 on-demand 插件）。
createApp(App).use(router).use(ElementPlus).mount('#app')
