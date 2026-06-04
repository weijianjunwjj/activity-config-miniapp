import { ref } from 'vue'
import { request } from '../utils/request'
import { track } from '../utils/track'
import type { ActivityConfig } from '../types/activity'

// index 页普通 composable（§6.1 index 不用 page-scope）。
// 职责：query 取 activityId → GET /api/activity/:id → 三态渲染 → 成功打 view 埋点。
export type IndexPhase = 'loading' | 'online' | 'offline' | 'notFound' | 'error'

export function useIndex() {
  const phase = ref<IndexPhase>('loading')
  const activity = ref<ActivityConfig | null>(null)
  const message = ref<string>('')

  async function load(activityId: string | undefined): Promise<void> {
    if (!activityId) {
      phase.value = 'error'
      message.value = '参数错误'
      return
    }

    const res = await request<ActivityConfig>({ url: `/activity/${activityId}` })

    if (!res.ok) {
      if (res.status === 404) {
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
      // draft 理论上走不到（server 对 draft 返 404），兜底
      phase.value = 'notFound'
      message.value = '活动不存在或已下线'
      return
    }

    // 加载成功（online/offline）→ 打一次 view 埋点
    track('view', { activityId })
  }

  return { phase, activity, message, load }
}
