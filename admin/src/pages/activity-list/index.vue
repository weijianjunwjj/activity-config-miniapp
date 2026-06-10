<script setup lang="ts">
import { ElMessage } from 'element-plus'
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

// applications / funnel 页随后续增量（step 8/10）落地，当前仅占位提示，不接死路由。
function todo(feature: string): void {
  ElMessage.info(`「${feature}」将在后续增量上线`)
}
</script>

<template>
  <div class="activity-list">
    <div class="activity-list__bar">
      <h2 class="activity-list__title">活动列表</h2>
      <div class="activity-list__actions">
        <el-button :loading="loading" @click="load">刷新</el-button>
        <el-button type="primary" @click="goCreate">新建活动</el-button>
      </div>
    </div>

    <el-alert
      v-if="error"
      class="activity-list__error"
      :title="`加载失败：${error}`"
      type="error"
      show-icon
      :closable="false"
    />

    <el-table v-loading="loading" :data="activities" border stripe>
      <el-table-column prop="title" label="标题" min-width="160" />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="STATUS_META[row.status as ActivityStatus].type">
            {{ STATUS_META[row.status as ActivityStatus].label }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="字段数" width="90">
        <template #default="{ row }">{{ row.fields?.length ?? 0 }}</template>
      </el-table-column>
      <el-table-column prop="buttonText" label="按钮文案" width="120" />
      <el-table-column label="更新时间" width="200">
        <template #default="{ row }">{{ formatTime(row.updatedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="240" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="goEdit(row.id)">编辑</el-button>
          <el-button link type="primary" @click="goApplications(row.id)">报名</el-button>
          <el-button link type="primary" @click="todo(`漏斗 ${row.title}`)">漏斗</el-button>
        </template>
      </el-table-column>
      <template #empty>暂无活动</template>
    </el-table>
  </div>
</template>

<style scoped>
.activity-list {
  padding: 16px;
}
.activity-list__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.activity-list__title {
  margin: 0;
  font-size: 16px;
}
.activity-list__error {
  margin-bottom: 12px;
}
</style>
