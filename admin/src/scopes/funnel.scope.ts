import { definePageScope } from 'vue-page-scope'
import { ElMessage } from 'element-plus'
import { getFunnel } from '@/api/funnel'
import { listTracks } from '@/api/track'
import type { FunnelResult } from '@/types/funnel'
import type { TrackRecord } from '@/types/track'

const REFRESH_MS = 30000 // §6.2：enter 内 $setInterval 周期刷新，离开/销毁时库自动清理
export const EVENTS_PAGE = 20 // 流水分页大小

// 第三个 admin vue-page-scope 接入页（SPEC §6.2 / §8.1，复用 docs/admin-scope.md 范式）。
// 漏斗数字 + 埋点流水 tab（流水复用本 scope，§20.7 不新增 scope；events 用独立状态，
// 不与漏斗 loading / 30s 刷新互相阻塞——二审建议）。
export const useFunnelScope = definePageScope('funnel', {
  state: () => ({
    activityId: null as string | null,
    loading: false,
    response: null as FunnelResult | null,
    loadedId: null as string | null, // 防重复加载护栏
    // 流水独立状态（与漏斗互不阻塞）
    events: [] as TrackRecord[],
    eventsTotal: 0,
    eventsLoading: false,
    eventsOffset: 0,
    eventsLoaded: false, // 懒加载：首次切到流水 tab 才拉
  }),

  getters: {
    hasData(): boolean {
      return this.response !== null
    },
    // 转化率为 0–1（server 已算），展示层转百分比字符串。
    clickRatePct(): string {
      return toPct(this.response?.clickRate)
    },
    submitRatePct(): string {
      return toPct(this.response?.submitRate)
    },
    failRatePct(): string {
      return toPct(this.response?.failRate)
    },
  },

  actions: {
    // 首次加载（防重复：auto 生命周期下 enter 只该拉一次）。
    async loadFunnel(): Promise<void> {
      const id = this.activityId
      if (!id) return
      if (this.loading || this.loadedId === id) return
      this.loading = true
      try {
        this.response = await getFunnel(id)
        this.loadedId = id
      } catch (e) {
        ElMessage.error(e instanceof Error ? e.message : '加载漏斗失败')
      } finally {
        this.loading = false
      }
    },

    // 周期/手动刷新：强制重拉，不走 loadedId 护栏；自动刷新失败静默，不打断浏览。
    async refresh(): Promise<void> {
      const id = this.activityId
      if (!id) return
      try {
        this.response = await getFunnel(id)
      } catch {
        /* auto-refresh 静默 */
      }
    },

    // 流水加载（独立 eventsLoading，不阻塞漏斗）。offset 默认 0，分页时传入。
    async loadEvents(offset = 0): Promise<void> {
      const id = this.activityId
      if (!id) return
      this.eventsLoading = true
      try {
        const r = await listTracks(id, { limit: EVENTS_PAGE, offset })
        this.events = r.items
        this.eventsTotal = r.total
        this.eventsOffset = offset
        this.eventsLoaded = true
      } catch (e) {
        ElMessage.error(e instanceof Error ? e.message : '加载流水失败')
      } finally {
        this.eventsLoading = false
      }
    },

    // tab 切到流水时调用：首次懒加载，已加载则不重复拉。
    ensureEvents(): void {
      if (!this.eventsLoaded && !this.eventsLoading) void this.loadEvents(0)
    },
  },

  enter() {
    void this.loadFunnel()
    this.$setInterval(() => {
      void this.refresh()
    }, REFRESH_MS)
  },
})

function toPct(rate: number | undefined): string {
  if (rate === undefined) return '—'
  return (rate * 100).toFixed(1) + '%'
}
