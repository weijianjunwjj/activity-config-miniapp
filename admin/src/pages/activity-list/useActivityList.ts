import { onMounted, ref } from 'vue'
import { listActivities } from '@/api/activity'
import type { ActivityConfig } from '@/types/activity'

// 普通 composable（SPEC §6.1：activity-list 不用 vue-page-scope）。
export function useActivityList() {
  const loading = ref(false)
  const error = ref<string | null>(null)
  const activities = ref<ActivityConfig[]>([])

  async function load(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      activities.value = await listActivities()
    } catch (e) {
      error.value = e instanceof Error ? e.message : '加载失败'
    } finally {
      loading.value = false
    }
  }

  onMounted(load)

  return { loading, error, activities, load }
}
