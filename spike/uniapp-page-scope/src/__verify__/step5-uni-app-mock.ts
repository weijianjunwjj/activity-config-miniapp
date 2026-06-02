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

// groupG 类 B 并发场景需要：两个 page 实例各自注册 onLoad 到共享的 loadHooks,但要能
// 只触发「某个实例」注册的那一条 onLoad（真机里每个 page 实例的生命周期是各自独立的,
// 共享模块级 mock 会把两实例的 onLoad 混在一个数组里）。故暴露只读快照,让 groupG 按
// 注册边界切片、精确触发某一实例的 onLoad —— 忠实模拟「实例 2 的 onLoad 携新 query 触发」。
// 纯增量导出,不改既有 triggers/onXxx 行为,其余组不受影响。
export const hooks = {
  loadHooks,
  showHooks,
  hideHooks,
  unloadHooks,
}
