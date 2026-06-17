<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useActivityList } from './useActivityList'
import type { ActivityStatus } from '@/types/activity'

const router = useRouter()
const { loading, error, activities, load } = useActivityList()

function goCreate(): void {
  router.push('/activity-edit')
}
function goEdit(id: string): void {
  router.push(`/activity-edit/${id}`)
}
function goApplications(id: string): void {
  router.push(`/applications/${id}`)
}
function goFunnel(id: string): void {
  router.push(`/funnel/${id}`)
}

const STATUS_META: Record<ActivityStatus, { label: string; type: 'info' | 'success' | 'warning' }> =
  {
    draft: { label: '草稿', type: 'info' },
    online: { label: '上线', type: 'success' },
    offline: { label: '已结束', type: 'warning' },
  }

function formatTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('zh-CN')
}
</script>

<template>
  <div class="page-wrap">
    <div class="ph">
      <div>
        <div class="ph__eyebrow">ACTIVITY LIST</div>
        <div class="ph__title">活动列表</div>
        <div class="ph__desc">配置驱动的活动总览 · 共 {{ activities.length }} 个活动</div>
      </div>
      <div class="ph__actions">
        <el-button :loading="loading" @click="load">刷新</el-button>
        <el-button type="primary" @click="goCreate">新建活动</el-button>
      </div>
    </div>

    <el-alert
      v-if="error"
      class="al-error"
      :title="`加载失败：${error}`"
      type="error"
      show-icon
      :closable="false"
    />

    <div class="dashboard-card al-tablecard">
      <el-table v-loading="loading" :data="activities" stripe>
        <el-table-column prop="title" label="标题" min-width="200">
          <template #default="{ row }">
            <span class="al-title">{{ row.title }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="STATUS_META[row.status as ActivityStatus].type" effect="light">
              {{ STATUS_META[row.status as ActivityStatus].label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="字段数" width="90">
          <template #default="{ row }">{{ row.fields?.length ?? 0 }}</template>
        </el-table-column>
        <el-table-column prop="buttonText" label="按钮文案" width="130" />
        <el-table-column label="更新时间" width="200">
          <template #default="{ row }">
            <span class="al-time">{{ formatTime(row.updatedAt) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="goEdit(row.id)">编辑</el-button>
            <el-button link type="primary" @click="goApplications(row.id)">报名</el-button>
            <el-button link type="primary" @click="goFunnel(row.id)">漏斗</el-button>
          </template>
        </el-table-column>
        <template #empty>暂无活动</template>
      </el-table>
    </div>
  </div>
</template>

<style scoped>
.al-error {
  margin: 16px 0 0;
}
.al-tablecard {
  margin-top: 20px;
  padding: 6px;
  overflow: hidden;
}
.al-title {
  font-weight: 600;
  color: var(--d-text);
}
.al-time {
  color: var(--d-muted);
  font-size: 12px;
}
</style>
