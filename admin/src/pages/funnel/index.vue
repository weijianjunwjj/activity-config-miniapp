<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFunnelScope } from '@/scopes/funnel.scope'

const route = useRoute()
const router = useRouter()

const scope = useFunnelScope()
scope.activityId = (route.params.activityId as string | undefined) ?? null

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

function onBack(): void {
  router.push('/activities')
}
</script>

<template>
  <div v-loading="scope.loading" class="funnel">
    <div class="funnel__bar">
      <h2 class="funnel__title">漏斗分析</h2>
      <div class="funnel__actions">
        <el-button @click="scope.refresh()">刷新</el-button>
        <el-button @click="onBack">返回</el-button>
      </div>
    </div>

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
        <el-card shadow="never" class="funnel__stat">
          <div class="funnel__stat-num">{{ scope.response.viewUV }}</div>
          <div class="funnel__stat-label">浏览 UV</div>
        </el-card>
        <el-card shadow="never" class="funnel__stat">
          <div class="funnel__stat-num">{{ scope.response.clickApplyUV }}</div>
          <div class="funnel__stat-label">点击报名 UV</div>
          <div class="funnel__stat-rate">点击率 {{ scope.clickRatePct }}</div>
        </el-card>
        <el-card shadow="never" class="funnel__stat">
          <div class="funnel__stat-num">{{ scope.response.submitSuccessUV }}</div>
          <div class="funnel__stat-label">提交成功 UV</div>
          <div class="funnel__stat-rate">提交率 {{ scope.submitRatePct }}</div>
        </el-card>
        <el-card shadow="never" class="funnel__stat">
          <div class="funnel__stat-num">{{ scope.response.submitFailedUV }}</div>
          <div class="funnel__stat-label">提交失败 UV</div>
          <div class="funnel__stat-rate">失败率 {{ scope.failRatePct }}</div>
        </el-card>
      </div>

      <!-- 下方：转化漏斗 + 失败原因 左右并排 -->
      <div class="funnel__lower">
        <el-card shadow="never" class="funnel__chart">
          <template #header>转化漏斗</template>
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
        </el-card>

        <el-card shadow="never" class="funnel__reasons">
          <template #header>失败原因 Top 5</template>
          <el-empty
            v-if="scope.response.failureReasons.length === 0"
            description="暂无失败记录"
          />
          <el-table v-else :data="scope.response.failureReasons" border size="small">
            <el-table-column type="index" label="#" width="50" />
            <el-table-column prop="reason" label="原因" />
            <el-table-column prop="count" label="次数" width="80" />
          </el-table>
        </el-card>
      </div>
    </template>

    <el-empty v-else-if="!scope.loading" description="暂无漏斗数据" />
  </div>
</template>

<style scoped>
.funnel {
  padding: 16px;
  max-width: 1160px;
  margin: 0 auto;
}
.funnel__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.funnel__title {
  margin: 0;
  font-size: 16px;
}
.funnel__hint {
  margin-bottom: 16px;
}
.funnel__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 16px;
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
.funnel__stat {
  text-align: center;
}
.funnel__stat-num {
  font-size: 28px;
  font-weight: 700;
  color: #303133;
}
.funnel__stat-label {
  margin-top: 4px;
  color: #606266;
  font-size: 13px;
}
.funnel__stat-rate {
  margin-top: 6px;
  color: #409eff;
  font-size: 12px;
}
</style>
