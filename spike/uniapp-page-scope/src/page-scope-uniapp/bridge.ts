// adapter bridge —— 仅 spike 草稿,正式实现等结论后在 miniapp 工程重做.
//
// 职责:
// - routeSignature: query 按 key 字典序拼接 (SPEC §6.5)
// - initStateQueue: 维护 initState=pending|done,enter 调用早于 init 时排队
//
// 注:库自身用 onMounted 触发 enter,我们额外维护一份"adapter 层 init/enter 队列",
// 用来观察 SPEC §6.4 的排队语义在小程序端是否真的需要 —— 这是 D 组核心实验.

export type InitState = 'pending' | 'done'

export function makeRouteSignature(query: Record<string, any>): string {
  if (!query) return ''
  return Object.keys(query)
    .sort()
    .map((k) => `${k}=${query[k]}`)
    .join('&')
}

export interface AdapterInitGuard {
  state: () => InitState
  markDone: () => void
  enqueueEnter: (fn: () => void) => void
  reset: () => void
}

export function createAdapterInitGuard(): AdapterInitGuard {
  let state: InitState = 'pending'
  let queue: Array<() => void> = []

  return {
    state: () => state,
    markDone() {
      state = 'done'
      const pending = queue
      queue = []
      pending.forEach((fn) => fn())
    },
    enqueueEnter(fn: () => void) {
      if (state === 'done') {
        fn()
      } else {
        queue.push(fn)
      }
    },
    reset() {
      state = 'pending'
      queue = []
    },
  }
}
