import { definePageScope } from 'vue-page-scope'
import { ElMessage } from 'element-plus'
import { listApplications } from '@/api/application'
import type { ActivityField } from '@/types/activity'
import type { ApplicationRecord, ApplicationsResponse } from '@/types/application'

const PAGE_LIMIT = 50 // v0.1 仅拉首页，不做分页 UI（边界：不做复杂表格增强）

export interface SchemaGroup {
  hash: string
  hashShort: string
  label: string
  isCurrent: boolean
  columns: ActivityField[] // 表头取该组首条 snapshot（§8.1）
  records: ApplicationRecord[]
}

// 第二个 admin vue-page-scope 接入页（SPEC §6.2 / §8.1，复用 docs/admin-scope.md 范式）。
// activityId 经 state 注入（setup 内赋值）；分组在 client scope getter 做，server 只给扁平记录 + currentSchemaHash。
export const useApplicationsScope = definePageScope('applications', {
  state: () => ({
    activityId: null as string | null,
    loading: false,
    response: null as ApplicationsResponse | null,
    loadedId: null as string | null, // 防重复加载护栏
  }),

  getters: {
    total(): number {
      return this.response?.total ?? 0
    },

    // 按 schemaHash 分组：当前组置顶并标「当前 schema」，历史组按组内最近 createdAt 倒序、编号 #2…。
    // 全历史（无组匹配 currentSchemaHash）时历史从 #1 起。
    groupedRecords(): SchemaGroup[] {
      const resp = this.response
      if (!resp) return []

      const byHash = new Map<string, ApplicationRecord[]>()
      for (const it of resp.items) {
        const arr = byHash.get(it.schemaHash)
        if (arr) arr.push(it)
        else byHash.set(it.schemaHash, [it])
      }

      const groups = [...byHash.entries()].map(([hash, records]) => ({
        hash,
        hashShort: hash.slice(0, 8),
        isCurrent: hash === resp.currentSchemaHash,
        columns: records[0].fieldsSnapshot,
        records,
      }))

      // items 已 createdAt desc → records[0] 是组内最新；当前组优先，其余按最新时间倒序。
      groups.sort((a, b) => {
        if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1
        return b.records[0].createdAt.localeCompare(a.records[0].createdAt)
      })

      const hasCurrent = groups.some((g) => g.isCurrent)
      let histNo = hasCurrent ? 2 : 1
      return groups.map((g) => ({
        ...g,
        label: g.isCurrent ? '当前 schema' : `历史 schema #${histNo++}`,
      }))
    },
  },

  actions: {
    async loadRecords(): Promise<void> {
      const id = this.activityId
      if (!id) return
      if (this.loading || this.loadedId === id) return // 防重复（auto 生命周期）
      this.loading = true
      try {
        this.response = await listApplications(id, { limit: PAGE_LIMIT, offset: 0 })
        this.loadedId = id
      } catch (e) {
        ElMessage.error(e instanceof Error ? e.message : '加载报名记录失败')
      } finally {
        this.loading = false
      }
    },
  },

  enter() {
    void this.loadRecords()
  },
})
