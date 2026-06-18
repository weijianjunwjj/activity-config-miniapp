<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { EVENTS_PAGE, useFunnelScope } from '@/scopes/funnel.scope'
import type { TrackEventType } from '@/types/track'

const route = useRoute()
const router = useRouter()

const scope = useFunnelScope()
scope.activityId = (route.params.activityId as string | undefined) ?? null

const activeTab = ref<'funnel' | 'tracks'>('funnel')

// 纯 CSS 转化条：条宽按各 UV 占「最大 UV」的比例（无图表库，仍属数字+百分比，§12.1）。
const bars = computed(() => {
  const r = scope.response
  if (!r) return []
  const base = Math.max(r.viewUV, r.clickApplyUV, r.submitSuccessUV, r.submitFailedUV, 1)
  const pct = (n: number): number => (n / base) * 100
  return [
    { label: '浏览', uv: r.viewUV, pct: pct(r.viewUV), color: '#409eff', conv: '' },
    { label: '点击报名', uv: r.clickApplyUV, pct: pct(r.clickApplyUV), color: '#67c23a', conv: scope.clickRatePct },
    { label: '提交成功', uv: r.submitSuccessUV, pct: pct(r.submitSuccessUV), color: '#85ce61', conv: scope.submitRatePct },
    { label: '提交失败', uv: r.submitFailedUV, pct: pct(r.submitFailedUV), color: '#f56c6c', conv: scope.failRatePct },
  ]
})

const EVENT_META: Record<TrackEventType, { label: string; type: 'info' | 'primary' | 'success' | 'danger' }> = {
  view: { label: '浏览', type: 'info' },
  click_apply: { label: '点击报名', type: 'primary' },
  submit_success: { label: '提交成功', type: 'success' },
  submit_failed: { label: '提交失败', type: 'danger' },
}

const eventsPage = computed(() => Math.floor(scope.eventsOffset / EVENTS_PAGE) + 1)

function eventMeta(t: string): { label: string; type: 'info' | 'primary' | 'success' | 'danger' } {
  return EVENT_META[t as TrackEventType] ?? EVENT_META.view
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('zh-CN')
}
function payloadText(payload: Record<string, unknown> | null): string {
  return payload ? JSON.stringify(payload) : '—'
}

function onTabChange(name: string | number): void {
  // 切到流水 tab 时懒加载（首次才拉）
  if (name === 'tracks') scope.ensureEvents()
}
function onRefresh(): void {
  // 按当前 tab 刷新：流水重拉当前页，漏斗重拉数字
  if (activeTab.value === 'tracks') void scope.loadEvents(scope.eventsOffset)
  else void scope.refresh()
}
function onEventsPage(page: number): void {
  void scope.loadEvents((page - 1) * EVENTS_PAGE)
}
function onBack(): void {
  router.push('/activities')
}
</script>

<template>
  <div class="page-wrap funnel">
    <div class="ph">
      <div>
        <div class="ph__eyebrow">FUNNEL ANALYSIS</div>
        <div class="ph__title">漏斗分析</div>
        <div class="ph__desc">UV 按 mockUserId 去重，逐环节定位掉人点 · 自动 30s 刷新</div>
      </div>
      <div class="ph__actions">
        <el-button @click="onRefresh">刷新</el-button>
        <el-button @click="onBack">返回</el-button>
      </div>
    </div>

    <el-tabs v-model="activeTab" class="funnel__tabs" @tab-change="onTabChange">
      <el-tab-pane label="漏斗" name="funnel">
        <div v-loading="scope.loading">
          <el-alert
            class="funnel__hint"
            type="info"
            :closable="false"
            show-icon
            title="漏斗回答「哪里掉人」：UV 按 mockUserId 去重，每个 eventType 单独计数；转化率为相邻环节 UV 比值，自动每 30s 刷新。"
          />

          <template v-if="scope.hasData && scope.response">
            <!-- 顶部 KPI 数字卡 -->
            <div class="funnel__stats">
        <div class="kpi">
          <div class="kpi__num mono">{{ scope.response.viewUV }}</div>
          <div class="kpi__label">浏览 UV</div>
        </div>
        <div class="kpi">
          <div class="kpi__num mono">{{ scope.response.clickApplyUV }}</div>
          <div class="kpi__label">点击报名 UV</div>
          <div class="kpi__rate">点击率 {{ scope.clickRatePct }}</div>
        </div>
        <div class="kpi">
          <div class="kpi__num mono">{{ scope.response.submitSuccessUV }}</div>
          <div class="kpi__label">提交成功 UV</div>
          <div class="kpi__rate">提交率 {{ scope.submitRatePct }}</div>
        </div>
        <div class="kpi kpi--warn">
          <div class="kpi__num mono">{{ scope.response.submitFailedUV }}</div>
          <div class="kpi__label">提交失败 UV</div>
          <div class="kpi__rate">失败率 {{ scope.failRatePct }}</div>
        </div>
      </div>

      <!-- 下方：转化漏斗 + 失败原因 左右并排 -->
      <div class="funnel__lower">
        <div class="dashboard-card funnel__chart">
          <div class="dashboard-card__head"><span class="bar" />转化漏斗</div>
          <div class="dashboard-card__body">
          <div v-for="b in bars" :key="b.label" class="funnel__bar-row">
            <span class="funnel__bar-label">{{ b.label }} UV</span>
            <div class="funnel__bar-track">
              <div class="funnel__bar-fill" :style="{ width: b.pct + '%', background: b.color }" />
            </div>
            <span class="funnel__bar-meta">
              <b>{{ b.uv }}</b>
              <em v-if="b.conv">{{ b.conv }}</em>
            </span>
          </div>
          </div>
        </div>

        <div class="dashboard-card funnel__reasons">
          <div class="dashboard-card__head"><span class="bar" />失败原因 Top 5</div>
          <div class="dashboard-card__body">
          <el-empty
            v-if="scope.response.failureReasons.length === 0"
            description="暂无失败记录"
          />
          <el-table v-else :data="scope.response.failureReasons" border size="small">
            <el-table-column type="index" label="#" width="50" />
            <el-table-column prop="reason" label="原因" />
            <el-table-column prop="count" label="次数" width="80" />
          </el-table>
          </div>
        </div>
      </div>
          </template>

          <el-empty v-else-if="!scope.loading" description="暂无漏斗数据" />
        </div>
      </el-tab-pane>

      <el-tab-pane label="埋点流水" name="tracks">
        <div v-loading="scope.eventsLoading">
          <el-table :data="scope.events" border stripe size="small">
            <el-table-column label="时间" width="190">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="事件" width="120">
              <template #default="{ row }">
                <el-tag :type="eventMeta(row.eventType).type" size="small">
                  {{ eventMeta(row.eventType).label }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="用户" width="160" prop="mockUserId" show-overflow-tooltip />
            <el-table-column label="内容 (payload)">
              <template #default="{ row }">{{ payloadText(row.payload) }}</template>
            </el-table-column>
            <template #empty>暂无埋点</template>
          </el-table>
          <div class="funnel__pager">
            <el-pagination
              layout="prev, pager, next, total"
              :total="scope.eventsTotal"
              :page-size="EVENTS_PAGE"
              :current-page="eventsPage"
              @current-change="onEventsPage"
            />
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped>
.funnel__tabs {
  margin-top: 4px;
}
.funnel__hint {
  margin-bottom: 16px;
}
.funnel__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
  margin-bottom: 16px;
}
/* KPI 数字卡 */
.kpi {
  background: var(--d-surface);
  border: 1px solid var(--d-border-soft);
  border-radius: var(--d-radius);
  box-shadow: var(--d-shadow);
  padding: 18px 16px;
  text-align: center;
  position: relative;
  overflow: hidden;
}
.kpi::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--d-accent);
}
.kpi--warn::before {
  background: #f56c6c;
}
.kpi__num {
  font-size: 30px;
  font-weight: 700;
  color: var(--d-text);
  line-height: 1.1;
}
.kpi__label {
  margin-top: 6px;
  color: var(--d-text-2);
  font-size: 13px;
}
.kpi__rate {
  margin-top: 6px;
  color: var(--d-accent);
  font-size: 12px;
}
.kpi--warn .kpi__rate {
  color: #f56c6c;
}
.funnel__lower {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.funnel__chart {
  flex: 1;
  min-width: 0;
}
.funnel__bar-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
}
.funnel__bar-label {
  width: 84px;
  flex-shrink: 0;
  color: #606266;
  font-size: 13px;
  text-align: right;
}
.funnel__bar-track {
  flex: 1;
  height: 22px;
  background: #f0f2f5;
  border-radius: 4px;
  overflow: hidden;
}
.funnel__bar-fill {
  height: 100%;
  border-radius: 4px;
  min-width: 2px;
  transition: width 0.3s ease;
}
.funnel__bar-meta {
  width: 130px;
  flex-shrink: 0;
  font-size: 13px;
  color: #303133;
}
.funnel__bar-meta b {
  font-weight: 700;
}
.funnel__bar-meta em {
  margin-left: 8px;
  font-style: normal;
  color: #909399;
  font-size: 12px;
}
.funnel__reasons {
  width: 360px;
  flex-shrink: 0;
}
.funnel__pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
