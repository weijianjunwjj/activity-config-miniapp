// 可手动触发的 @dcloudio/uni-app 生命周期 mock —— 仅供 step5-adapter 验证脚本使用。
//
// 真实 @dcloudio/uni-app 的 onLoad/onShow/onHide/onUnload 依赖运行中的小程序页面
// 实例（当前页面栈），在 happy-dom + 纯 Vue mount 下不存在，无法触发。
// 这里把这四个 hook 替换为"注册即记录回调，由测试手动 fire"的实现。
//
// 用法：run.mjs 通过 esbuild alias 把 '@dcloudio/uni-app' 指向本文件。
// 测试侧 import { triggers } 调用 triggers.load(query) / show() / hide() / unload()。

type LoadHook = (query?: Record<string, any>) => void
type VoidHook = () => void

const loadHooks: LoadHook[] = []
const showHooks: VoidHook[] = []
const hideHooks: VoidHook[] = []
const unloadHooks: VoidHook[] = []

export const onLoad = (hook: LoadHook) => {
  loadHooks.push(hook)
}
export const onShow = (hook: VoidHook) => {
  showHooks.push(hook)
}
export const onHide = (hook: VoidHook) => {
  hideHooks.push(hook)
}
export const onUnload = (hook: VoidHook) => {
  unloadHooks.push(hook)
}

// 手动触发器：模拟小程序运行时按序回调注册的 hook。
export const triggers = {
  load(query?: Record<string, any>) {
    loadHooks.forEach((h) => h(query))
  },
  show() {
    showHooks.forEach((h) => h())
  },
  hide() {
    hideHooks.forEach((h) => h())
  },
  unload() {
    unloadHooks.forEach((h) => h())
  },
  reset() {
    loadHooks.length = 0
    showHooks.length = 0
    hideHooks.length = 0
    unloadHooks.length = 0
  },
}
