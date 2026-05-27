// 必须在 import 'vue' 之前注册 happy-dom 全局 —— Vue 的 runtime-dom 在模块初始化时
// 就捕获 `document`,晚于此再注册就来不及.通过把本文件作为 step2 脚本的第一个
// import 保证执行顺序.
import { GlobalRegistrator } from '@happy-dom/global-registrator'

GlobalRegistrator.register()
