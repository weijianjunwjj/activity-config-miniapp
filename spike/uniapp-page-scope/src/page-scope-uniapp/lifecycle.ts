// adapter useApplyScopeInMiniapp —— manual 模式 + context getter（v0.2-alpha Step 5）
//
// adapter 的职责单纯到只剩"翻译 uni-app 生命周期 → scope 方法调用"：
//   onLoad(query) → 记录 query 到 pageQuery，再 scope.$init()
//   onShow()      → scope.$enter()
//   onHide()      → scope.$leave()
//   onUnload()    → scope.$destroy()
//
// 设计要点（对照 Step 1~4 库改造的收口）：
//   - lifecycle: 'manual'：库不注册任何 Vue 生命周期 hook，也不自动 $init，
//     生命周期时机完全由本 adapter 显式驱动（Step 2 落地）。
//   - context: () => pageQuery.value：路由参数走 context 通道而非 init 入参，
//     scope 内部用 this.$getContext() 惰性读取（Step 4 收口 D-1，替代已废弃的
//     $initWithRoute 设想）。不在 setup 阶段拿 query —— onLoad 才有 query。
//   - 状态机幂等下沉到库 controller（Step 1+3），adapter 不再自维护 initState
//     队列与 enter 排队逻辑：$init/$enter/$leave/$destroy 的守卫由库保证。
//
// 外部用法：
//   const scope = useApplyScopeInMiniapp()
//   // 外部不调用 onLoad/onShow/onHide/onUnload，也不调用 scope.$init/$enter/$leave/$destroy

import { shallowRef } from 'vue'
import { onLoad, onShow, onHide, onUnload } from '@dcloudio/uni-app'
import { definePageScope } from 'vue-page-scope'

// [B] spike 工装：模块级缓存上一次创建的 scope,仅用于验证 scope identity
//（第二次进入拿到的是 NEW 还是 SAME 实例）。不参与业务,B 组验证完可移除。
let lastScopeRef: any = null

export function useApplyScopeInMiniapp() {
  console.log('[adapter] useApplyScopeInMiniapp() called in setup')

  const setupId = Math.random().toString(36).slice(2, 8)
  console.log('[B] setup fired', 'setupId=', setupId)

  // shallowRef 持有 pageQuery，初值 {}。onLoad 触发前 context getter 读到的就是 {}。
  // 定义在函数内部，使 context getter 闭包绑定到本次调用的 pageQuery
  // （spike 单页面单实例，无需考虑多实例共享）。
  const pageQuery = shallowRef<Record<string, string>>({})
  console.log('[B] pageQuery ref created', 'setupId=', setupId)

  const scope = definePageScope('apply', {
    lifecycle: 'manual',
    context: () => pageQuery.value,
    source: () => ({ activityId: '', routeSignature: '' }),
    state: () => ({ formData: {} as Record<string, any>, submitting: false, counter: 0, lastTickAt: 0 }),
    getters: {
      canSubmit(this: any): boolean {
        return !this.submitting && !!this.$source.activityId
      },
    },
    actions: {
      tick(this: any) {
        this.counter += 1
        this.lastTickAt = Date.now()
      },
      // 异步动作:留作 A–I 检查清单 E 组(销毁后异步回写不崩溃)的观测点。
      async simulateAsyncWrite(this: any, delayMs = 1500) {
        console.log('[apply.scope] simulateAsyncWrite start', delayMs)
        await new Promise((resolve) => setTimeout(resolve, delayMs))
        this.counter += 100
        console.log('[apply.scope] simulateAsyncWrite done, counter =', this.counter)
      },
      // E 组真机探针:reject 路径 —— 验 $loading 失败也归位(库 finishLoading 接 reject 分支)。
      // 1.5s 后裸 Promise.reject(reject 前不写任何 state,纯验 $loading 归位,不验回写)。
      // 库 action 包装层把 $loading[simulateAsyncReject] 从 true 归 false。spike 工装,不进正式 miniapp。
      // 注意:点此按钮后控制台会有一条 "Uncaught (in promise) Error: x" —— 探针故意 reject,预期内,非 bug。
      async simulateAsyncReject(this: any, delayMs = 1500) {
        console.log('[apply.scope] simulateAsyncReject start (将在', delayMs, 'ms 后故意 reject,控制台报 Uncaught Error: x 是预期的)')
        await new Promise((_resolve, reject) =>
          setTimeout(() => reject(new Error('x')), delayMs),
        )
      },
    },
    init(this: any) {
      // 路由参数走 context 通道：init 触发那刻读 query 喂给 source。
      const query = (this.$getContext() || {}) as Record<string, string>
      this.$source.activityId = query.activityId || ''
      this.$source.routeSignature = Object.keys(query)
        .sort()
        .map((k) => `${k}=${query[k]}`)
        .join('&')
      console.log('[apply.scope] init() via context', this.$source.activityId, this.$source.routeSignature)
    },
    enter(this: any) {
      console.log('[apply.scope] enter() fired, starting setInterval(1s)')
      this.$setInterval(() => this.tick(), 1000)
    },
    leave() {
      console.log('[apply.scope] leave() fired')
    },
  })()

  console.log('[B] scope created', 'setupId=', setupId, 'scopeRef=', scope === lastScopeRef ? 'SAME' : 'NEW')
  lastScopeRef = scope

  // TODO(miniapp 正式工程): scope id 复用检测 / routeSignature 守卫。
  //   SPEC §6.5「同页面不同活动 push 时销毁旧 scope 重建新」—— adapter 在 onLoad
  //   拿到新 routeSignature 后比对 registry 中同 id scope 的旧 signature，不同则
  //   $destroy() 旧的再重建。spike 阶段只测单页面单实例，此守卫留到正式工程实现。

  onLoad((query) => {
    console.log('[adapter] uni onLoad fired, query =', query)
    pageQuery.value = (query || {}) as Record<string, string>
    scope.$init()
    console.log('[A] onLoad', 'query=', query, '$status.active=', scope.$status.active, '$disposed=', scope.$disposed, 'setupId=', setupId)
  })

  onShow(() => {
    console.log('[adapter] uni onShow fired → scope.$enter()')
    scope.$enter()
    console.log('[A] onShow', '$status.active=', scope.$status.active, '$disposed=', scope.$disposed, 'setupId=', setupId)
  })

  onHide(() => {
    console.log('[adapter] uni onHide fired → scope.$leave()')
    scope.$leave()
    console.log('[A] onHide', '$status.active=', scope.$status.active, '$disposed=', scope.$disposed, 'setupId=', setupId)
  })

  onUnload(() => {
    console.log('[adapter] uni onUnload fired → scope.$destroy()')
    scope.$destroy()
    console.log('[A] onUnload', '$status.active=', scope.$status.active, '$disposed=', scope.$disposed, 'setupId=', setupId)
  })

  return scope
}
