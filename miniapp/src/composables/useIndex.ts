import { ref } from 'vue'
import { request } from '../utils/request'
import { track } from '../utils/track'
import type { ActivityConfig } from '../types/activity'

// index 页普通 composable（§6.1 index 不用 page-scope）。
// 职责：有 activityId → GET /api/activity/:id；无 activityId → demo 兜底 GET /api/activity/default
//       → 三态渲染 → 成功打 view 埋点。
export type IndexPhase = 'loading' | 'online' | 'offline' | 'notFound' | 'empty' | 'error'

export function useIndex() {
  const phase = ref<IndexPhase>('loading')
  const activity = ref<ActivityConfig | null>(null)
  const message = ref<string>('')

  async function load(activityId: string | undefined): Promise<void> {
    phase.value = 'loading'
    // 有 activityId → 指定活动；无 → demo 兜底取最新 online（真实入口仍是小程序码/分享携带 activityId）。
    const isDefault = !activityId
    const url = isDefault ? '/activity/default' : `/activity/${activityId}`
    const res = await request<ActivityConfig>({ url })

    if (!res.ok) {
      if (isDefault && res.status === 404) {
        // 兜底入口且无 online 活动 → 空态
        phase.value = 'empty'
        message.value = '暂无上线活动'
      } else if (res.status === 404) {
        phase.value = 'notFound'
        message.value = '活动不存在或已下线'
      } else {
        phase.value = 'error'
        message.value = '加载失败'
      }
      return // 失败态不打 view
    }

    const data = res.data as ActivityConfig
    activity.value = data

    if (data.status === 'online') {
      phase.value = 'online'
    } else if (data.status === 'offline') {
      phase.value = 'offline'
      message.value = '已结束'
    } else {
      // draft 理论上走不到（server 对 draft / default 都不暴露 draft），兜底
      phase.value = 'notFound'
      message.value = '活动不存在或已下线'
      return
    }

    // 加载成功（online/offline）→ 打一次 view 埋点（用真实活动 id，兼容 default 路径）
    track('view', { activityId: data.id })
  }

  return { phase, activity, message, load }
}
