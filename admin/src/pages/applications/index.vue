<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationsScope, type SchemaGroup } from '@/scopes/applications.scope'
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

// 当前版本字段作为历史组差异的参照（无当前组则不算差异）。
const currentFields = computed(() => scope.groupedRecords.find((g) => g.isCurrent)?.columns ?? [])
const currentKeySet = computed(() => new Set(currentFields.value.map((f) => f.key)))

interface SchemaDiff {
  added: string[] // 当前有、该历史组没有 → 之后新增的字段
  removed: string[] // 该历史组有、当前没有 → 之后删除的字段
  kept: string[] // 两边都有
}
function groupDiff(group: SchemaGroup): SchemaDiff | null {
  if (group.isCurrent || currentKeySet.value.size === 0) return null
  const groupKeys = new Set(group.columns.map((f) => f.key))
  return {
    kept: group.columns.filter((f) => currentKeySet.value.has(f.key)).map((f) => f.label),
    removed: group.columns.filter((f) => !currentKeySet.value.has(f.key)).map((f) => f.label),
    added: currentFields.value.filter((f) => !groupKeys.has(f.key)).map((f) => f.label),
  }
}

// 预算好每组 + 差异，避免模板内重复调用。
const groupsView = computed(() =>
  scope.groupedRecords.map((group) => ({ group, diff: groupDiff(group) })),
)
</script>

<template>
  <div v-loading="scope.loading" class="apps">
    <div class="apps__bar">
      <div>
        <h2 class="apps__title">报名记录</h2>
        <div class="apps__sub">每条记录按提交时的字段快照渲染，改字段不影响历史数据解释</div>
      </div>
      <div class="apps__actions">
        <span class="apps__total">共 {{ scope.total }} 条</span>
        <el-button @click="onBack">返回</el-button>
      </div>
    </div>

    <el-empty v-if="!scope.loading && scope.total === 0" description="暂无报名记录" />

    <el-alert
      v-if="scope.total > 50"
      class="apps__hint"
      type="info"
      :closable="false"
      show-icon
      :title="`仅展示最新 50 条（共 ${scope.total} 条）`"
    />

    <!-- 每个 schemaHash 一组，表头按该组 snapshot 渲染，互不串味（§3.2 / §8.1） -->
    <div
      v-for="{ group, diff } in groupsView"
      :key="group.hash"
      class="grp"
      :class="{ 'grp--current': group.isCurrent }"
    >
      <div class="grp__head">
        <el-tag :type="group.isCurrent ? 'success' : 'info'" effect="light" size="small">
          {{ group.label }}
        </el-tag>
        <span class="grp__hash">schemaHash {{ group.hashShort }}</span>
        <span class="grp__count">{{ group.records.length }} 条记录</span>
      </div>

      <!-- 字段列表 -->
      <div class="grp__fields">
        <span class="grp__rowlabel">字段</span>
        <span v-for="col in group.columns" :key="col.key" class="fchip">
          {{ col.label }}<em class="fchip__key">{{ col.key }}</em>
        </span>
      </div>

      <!-- 相比当前版本的差异（仅历史组） -->
      <div v-if="diff && (diff.added.length || diff.removed.length)" class="grp__diff">
        <span class="grp__rowlabel">相比当前</span>
        <span v-if="diff.added.length" class="dchip dchip--add">＋ 新增 {{ diff.added.join('、') }}</span>
        <span v-if="diff.removed.length" class="dchip dchip--del">－ 删除 {{ diff.removed.join('、') }}</span>
        <span v-if="diff.kept.length" class="dchip dchip--keep">＝ 保留 {{ diff.kept.join('、') }}</span>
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
.apps {
  padding: 20px 24px 40px;
  max-width: 1240px;
  margin: 0 auto;
}
.apps__bar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
}
.apps__title {
  margin: 0;
  font-size: 18px;
}
.apps__sub {
  margin-top: 6px;
  font-size: 12px;
  color: #9aa3b2;
}
.apps__actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.apps__total {
  color: #909399;
  font-size: 13px;
}
.apps__hint {
  margin-bottom: 12px;
}

/* ===== schema 分组卡 ===== */
.grp {
  background: #fff;
  border: 1px solid #eef0f5;
  border-radius: 14px;
  padding: 18px 20px;
  margin-bottom: 18px;
  box-shadow: 0 6px 20px rgba(40, 60, 110, 0.04);
}
.grp--current {
  border-color: #c8ead6;
  box-shadow: 0 6px 22px rgba(40, 160, 90, 0.08);
}
.grp__head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.grp__hash {
  color: #aab2c0;
  font-size: 12px;
  font-family: Consolas, monospace;
}
.grp__count {
  color: #606266;
  font-size: 12px;
}

/* 字段列表 + 差异行 */
.grp__fields,
.grp__diff {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.grp__rowlabel {
  font-size: 12px;
  color: #9aa3b2;
  flex-shrink: 0;
  margin-right: 2px;
}
.fchip {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  font-size: 13px;
  color: #5a6275;
  background: #f4f6fa;
  border-radius: 6px;
  padding: 3px 10px;
}
.fchip__key {
  font-family: Consolas, monospace;
  font-size: 11px;
  font-style: normal;
  color: #aab2c0;
}
.dchip {
  font-size: 12px;
  border-radius: 6px;
  padding: 3px 10px;
}
.dchip--add {
  color: #2f9e63;
  background: #eaf7f0;
}
.dchip--del {
  color: #e25c5c;
  background: #fdecec;
}
.dchip--keep {
  color: #8a93a6;
  background: #f2f4f8;
}
</style>
