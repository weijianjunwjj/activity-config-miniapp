<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { useApplicationsScope } from '@/scopes/applications.scope'
import type { ApplicationRecord } from '@/types/application'

const route = useRoute()
const router = useRouter()

const scope = useApplicationsScope()
scope.activityId = (route.params.activityId as string | undefined) ?? null

function formatTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('zh-CN')
}

// 按某条记录自己的 snapshot 字段取值；缺值显示「—」。
function cell(row: ApplicationRecord, key: string): string {
  const v = row.formData[key]
  if (v === undefined || v === null || v === '') return '—'
  return String(v)
}

function onBack(): void {
  router.push('/activities')
}
</script>

<template>
  <div v-loading="scope.loading" class="applications">
    <div class="applications__bar">
      <h2 class="applications__title">报名记录</h2>
      <div class="applications__actions">
        <span class="applications__total">共 {{ scope.total }} 条</span>
        <el-button @click="onBack">返回</el-button>
      </div>
    </div>

    <el-empty v-if="!scope.loading && scope.total === 0" description="暂无报名记录" />

    <el-alert
      v-if="scope.total > 50"
      class="applications__hint"
      type="info"
      :closable="false"
      show-icon
      :title="`仅展示最新 50 条（共 ${scope.total} 条）`"
    />

    <!-- 每个 schemaHash 一组，表头按该组 snapshot 渲染，互不串味（§3.2 / §8.1） -->
    <div v-for="group in scope.groupedRecords" :key="group.hash" class="applications__group">
      <div class="applications__group-header">
        <el-tag :type="group.isCurrent ? 'success' : 'info'">{{ group.label }}</el-tag>
        <span class="applications__hash">schemaHash: {{ group.hashShort }}</span>
        <span class="applications__count">{{ group.records.length }} 条</span>
      </div>
      <el-table :data="group.records" border stripe size="small">
        <el-table-column
          v-for="col in group.columns"
          :key="col.key"
          :label="col.label"
          min-width="120"
        >
          <template #default="{ row }">{{ cell(row, col.key) }}</template>
        </el-table-column>
        <el-table-column label="用户" width="150" prop="mockUserId" show-overflow-tooltip />
        <el-table-column label="提交时间" width="180">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<style scoped>
.applications {
  padding: 16px;
}
.applications__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.applications__title {
  margin: 0;
  font-size: 16px;
}
.applications__actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.applications__total {
  color: #909399;
  font-size: 13px;
}
.applications__hint {
  margin-bottom: 12px;
}
.applications__group {
  margin-bottom: 20px;
}
.applications__group-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.applications__hash {
  color: #909399;
  font-size: 12px;
  font-family: monospace;
}
.applications__count {
  color: #606266;
  font-size: 12px;
}
</style>
