// adapter useApplyScopeInMiniapp —— manual 模式 + context getter（v0.2-alpha Step 5 形态）
//
// adapter 的职责单纯到只剩"翻译 uni-app 生命周期 → scope 方法调用"：
//   onLoad(query) → 记录 query 到 pageQuery，再 scope.$init()
//   onShow()      → scope.$enter()
//   onHide()      → scope.$leave()
//   onUnload()    → scope.$destroy()
//
// 设计要点（对照 spike Step 1~4 库改造的收口，详见 docs/spike-uniapp.md）：
//   - lifecycle: 'manual'：库不注册任何 Vue 生命周期 hook，也不自动 $init，
//     生命周期时机完全由本 adapter 显式驱动。
//   - context: () => pageQuery.value：路由参数走 context 通道而非 init 入参，
//     scope 内部用 this.$getContext() 惰性读取（收口 D-1，替代 SPEC §6.4 早期
//     假设的 $initWithRoute —— spike 已验库无该 API）。不在 setup 阶段拿 query。
//   - 状态机幂等下沉到库 controller，adapter 不再自维护 initState 队列与 enter 排队。
//
// scope 定义内联在本 adapter（单页面单实例，apply scope 与 adapter 一对一），
// 业务逻辑搬自 5.3 ref 版 apply 页：取数 / required 校验 / 提交 / 双埋点。
//
// 外部用法：
//   const scope = useApplyScopeInMiniapp()
//   // 外部不调用 onLoad/onShow/onHide/onUnload，也不调用 scope.$init/$enter/$leave/$destroy

import { shallowRef } from 'vue'
import { onLoad, onShow, onHide, onUnload } from '@dcloudio/uni-app'
import { definePageScope } from 'vue-page-scope'
import { request } from '../utils/request'
import { track } from '../utils/track'
import { getMockUserId } from '../utils/userId'
import type { ActivityConfig, ActivityField } from '../types/activity'

// apply 400 失败原因 → 可读文案。server 字段校验只回 reason(+fieldKey)，
// 状态准入（offline）回 reason+message。client 据 config 把 fieldKey 映射成 label。
function friendlyApplyError(
  body: { reason?: string; message?: string; fieldKey?: string } | undefined,
  config: ActivityConfig | null,
): string {
  if (!body) return '提交失败，请稍后重试'
  if (body.message) return body.message // offline 等带 message 的状态准入码
  const fields = (config?.fields ?? []) as ActivityField[]
  const label = body.fieldKey
    ? fields.find((f) => f.key === body.fieldKey)?.label ?? body.fieldKey
    : ''
  switch (body.reason) {
    case 'missing_required':
      return label ? `请填写「${label}」` : '有必填项未填写'
    case 'invalid_type':
      return label ? `「${label}」格式不正确` : '字段格式不正确'
    case 'invalid_option':
      return label ? `「${label}」的选项不在可选范围` : '选项不可用'
    case 'activity_offline':
      return '活动已结束，无法报名'
    default:
      return '提交失败，请稍后重试'
  }
}

export function useApplyScopeInMiniapp() {
  // shallowRef 持有 pageQuery，初值 {}。onLoad 触发前 context getter 读到的就是 {}。
  // 定义在函数内部，使 context getter 闭包绑定到本次调用的 pageQuery
  // （单页面单实例，无需考虑多实例共享）。
  const pageQuery = shallowRef<Record<string, string>>({})

  const scope = definePageScope('apply', {
    lifecycle: 'manual',
    context: () => pageQuery.value,
    source: () => ({ activityId: '', activityConfig: null as ActivityConfig | null }),
    state: () => ({
      formData: {} as Record<string, string>,
      submitting: false,
      loadState: 'loading' as 'loading' | 'ready' | 'error', // 活动配置加载态（v0.1.1 展示用）
      submitError: '', // 最近一次提交失败的可读原因（inline 展示）
    }),
    getters: {
      canSubmit(this: any): boolean {
        return this.$source.activityConfig?.status === 'online' && !this.submitting
      },
      // 按 schema 顺序返回第一个缺失的 required 字段（搬 5.3 validateRequired 逻辑），
      // 全部满足返回 null。只校 required 非空（trim 后），不校 type（§4.3 type 是服务端二次校验）。
      requiredMissing(this: any): ActivityField | null {
        const fields = (this.$source.activityConfig?.fields ?? []) as ActivityField[]
        for (const f of fields) {
          if (!f.required) continue
          const v = this.formData[f.key]
          if (v == null || String(v).trim() === '') return f
        }
        return null
      },
    },
    actions: {
      // 经 context 拿到的 activityId（init 已写进 source），request 取 config（与 5.3 同源）。
      // loadState 驱动页面 loading / ready / error 三态。
      async loadActivity(this: any) {
        this.loadState = 'loading'
        const res = await request<ActivityConfig>({ url: `/activity/${this.$source.activityId}` })
        if (res.ok) {
          this.$source.activityConfig = res.data as ActivityConfig
          this.loadState = 'ready'
        } else {
          this.$source.activityConfig = null
          this.loadState = 'error'
        }
      },
      async submit(this: any) {
        if (this.submitting) return // §5.3 防重复：:disabled + JS 守卫双保险
        if (!this.$source.activityConfig) return
        this.submitError = '' // 每次提交先清掉上次错误

        // ① 前端 required 校验。失败打稳定码 missing_required（与 server schema-validator 同源同名），
        //    fieldKey/label 进 payload 备查（track 失败事件 payload 必含 reason，Step 4 约束）。
        const miss = this.requiredMissing as ActivityField | null
        if (miss) {
          this.submitError = `请填写「${miss.label}」`
          track('submit_failed', {
            activityId: this.$source.activityId,
            payload: { reason: 'missing_required', fieldKey: miss.key, label: miss.label },
          })
          uni.showToast({ title: `${miss.label}不能为空`, icon: 'none' })
          return
        }

        // ② 提交。request 不 throw，按 res.ok 分支：失败时 server 400 的 reason 在 res.data.reason，
        //    直接透传（不造码、不转码映射表）；网络层失败（status 0，无 data）兜底 'unknown'。
        this.submitting = true
        try {
          const res = await request<{ id: string }>({
            url: `/activity/${this.$source.activityId}/apply`,
            method: 'POST',
            data: { mockUserId: getMockUserId(), formData: this.formData },
          })
          if (res.ok) {
            this.submitError = ''
            track('submit_success', { activityId: this.$source.activityId })
            uni.showToast({ title: '报名成功', icon: 'success' })
          } else {
            const body = res.data as { reason?: string; message?: string; fieldKey?: string } | undefined
            const reason = body?.reason ?? 'unknown'
            track('submit_failed', { activityId: this.$source.activityId, payload: { reason } })
            // server 字段校验只回 reason+fieldKey（无 message），client 映射成可读文案 inline 展示。
            const msg = friendlyApplyError(body, this.$source.activityConfig as ActivityConfig | null)
            this.submitError = msg
            uni.showToast({ title: msg, icon: 'none' })
          }
        } finally {
          this.submitting = false
        }
      },
    },
    init(this: any) {
      // 路由参数走 context 通道：init 触发那刻读 query 喂给 source。
      const query = (this.$getContext() || {}) as Record<string, string>
      this.$source.activityId = query.activityId || ''
    },
    enter(this: any) {
      this.loadActivity()
      // ⚠️ 不打 track('view')：view 是 index 页职责（5.1 已打），apply 再打会让漏斗
      //    viewUV 双计、clickRate 失真。SPEC §6.3 示例里的 track('view') 是设计稿遗留，
      //    按 §8.2 职责归属砍掉。
    },
  })()

  // TODO(D-4 / SPEC §6.5): scope id 复用检测 / routeSignature 守卫。
  //   「同页面不同活动 push 时销毁旧 scope 重建新」—— adapter 在 onLoad 拿到新
  //   routeSignature 后比对 registry 中同 id scope 的旧 signature，不同则 $destroy()
  //   旧的再重建。属 keyed instance / 并发多实例，v0.1 deferred，单页面单实例不需要。

  onLoad((query) => {
    pageQuery.value = (query || {}) as Record<string, string>
    scope.$init()
  })

  onShow(() => {
    scope.$enter()
  })

  onHide(() => {
    scope.$leave()
  })

  onUnload(() => {
    scope.$destroy()
  })

  return scope
}
