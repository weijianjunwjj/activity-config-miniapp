// adapter useApplyScopeInMiniapp —— spike 草稿
//
// 关键设计:
// - 不接收 query 参数 (SPEC §6.4 硬约束:adapter 内部托管 onLoad)
// - 库内部已经把 enter/leave/destroy 绑到 Vue 生命周期上,
//   adapter 这里仅做:
//     a) onLoad 拿 query → scope.setRoute(query) + markDone
//     b) 把 uni 生命周期 (onLoad/onShow/onHide/onUnload) 都 console.log,
//        让 D 组实验时能直接观察实际触发顺序
//     c) onPageShow 调用 enqueueEnter,看是否需要排队
//     d) onPageHide 由于库没有外部 leave 接口,这里手动 emit 一个 page:leave-manual
//        让 scope 自身的 leave hook 通过 $emit 走一条手动路径 —— 验证 SPEC §6.4
//        想要的 onPageHide → leave 映射在库当前 API 下能否做到

import { onMounted, onBeforeUnmount } from 'vue'
import { onLoad, onShow, onHide, onUnload } from '@dcloudio/uni-app'
import { useApplyScope } from '../scopes/apply.scope'
import { createAdapterInitGuard, makeRouteSignature } from './bridge'

export function useApplyScopeInMiniapp() {
  console.log('[adapter] useApplyScopeInMiniapp() called in setup')

  // 库内部:scope 创建立刻触发 init() (无参),并在 onMounted 时 runEnter().
  // adapter 创建一个 init guard,在 onLoad 拿到 query 后 markDone.
  const guard = createAdapterInitGuard()
  const scope = useApplyScope()

  onLoad((query) => {
    const sig = makeRouteSignature(query || {})
    console.log('[adapter] uni onLoad fired, query =', query, 'sig =', sig)
    scope.setRoute((query || {}) as Record<string, string>)
    guard.markDone()
  })

  onShow(() => {
    console.log('[adapter] uni onShow fired (initState =', guard.state(), ')')
    guard.enqueueEnter(() => {
      console.log('[adapter] enter callback flushed (after init done)')
      // 暂不做实际 enter 调用 —— 库的 onMounted 已经触发了一次 enter.
      // 此处仅观察:onShow 二次进入页面时,Vue 不会重新 mount,库的 enter 不会再触发.
      // 这正是 D 组想暴露的问题:hide → show 来回切,库的 enter 只会触发一次.
    })
  })

  onHide(() => {
    console.log('[adapter] uni onHide fired')
    // 库没有 $leave() 接口,这里通过事件总线发一个手动信号,
    // 让 scope 内部听到这个事件做暂停语义的清理(如有).
    scope.$emit('page:leave-manual')
  })

  onUnload(() => {
    console.log('[adapter] uni onUnload fired')
    // 库会在 onBeforeUnmount 自动触发 leave + destroy,
    // 但 onUnload 不等价于 onBeforeUnmount,需要 D 组验证小程序端 Vue 是否会同步触发.
    // 如果不触发,adapter 这里需要主动调 scope.$destroy().
    // spike 期间先观察,不主动销毁,看真相.
  })

  onMounted(() => {
    console.log('[adapter] Vue onMounted fired')
  })

  onBeforeUnmount(() => {
    console.log('[adapter] Vue onBeforeUnmount fired')
  })

  return scope
}
