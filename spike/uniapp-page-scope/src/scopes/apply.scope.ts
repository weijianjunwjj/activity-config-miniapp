import { definePageScope } from 'vue-page-scope'

// 最小 apply scope - 仅为 spike 验证设计:
// - source 持有 activityId (来自 route)
// - state 持有 formData / counter (counter 由 $setInterval 驱动,用来验证 hide 后是否暂停)
// - getter 验证 computed 在小程序端可用
// - action 含 setTimeout 模拟异步,用来验证销毁后异步回写不崩溃
// - init/enter/leave 各自打 console.log,用来观察生命周期顺序
export const useApplyScope = definePageScope('apply', {
  source: () => ({
    activityId: '' as string,
    routeSignature: '' as string,
  }),

  state: () => ({
    formData: {} as Record<string, any>,
    submitting: false,
    counter: 0,
    lastTickAt: 0,
  }),

  getters: {
    canSubmit(): boolean {
      return !this.submitting && !!this.$source.activityId
    },
    debugLabel(): string {
      return `[apply scope] activityId=${this.$source.activityId} counter=${this.counter}`
    },
  },

  actions: {
    setRoute(query: Record<string, string>) {
      this.$source.activityId = query.activityId || ''
      this.$source.routeSignature = Object.keys(query)
        .sort()
        .map((k) => `${k}=${query[k]}`)
        .join('&')
      console.log('[apply.scope] setRoute', this.$source.activityId, this.$source.routeSignature)
    },

    tick() {
      this.counter += 1
      this.lastTickAt = Date.now()
    },

    async simulateAsyncWrite(delayMs = 1500) {
      console.log('[apply.scope] simulateAsyncWrite start', delayMs)
      await new Promise((resolve) => setTimeout(resolve, delayMs))
      // 若 scope 已销毁,这里写 state 不应崩溃 (E 组验证点)
      this.counter += 100
      console.log('[apply.scope] simulateAsyncWrite done, counter =', this.counter)
    },
  },

  init() {
    console.log('[apply.scope] init() fired')
  },

  enter() {
    console.log('[apply.scope] enter() fired, starting setInterval(1s)')
    this.$setInterval(() => {
      this.tick()
    }, 1000)
  },

  leave() {
    console.log('[apply.scope] leave() fired')
  },
})
