<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { useFunnelScope } from '@/scopes/funnel.scope'

const route = useRoute()
const router = useRouter()

const scope = useFunnelScope()
scope.activityId = (route.params.activityId as string | undefined) ?? null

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
      <!-- 四个 UV 数字 -->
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

      <!-- 失败原因 Top5 -->
      <el-card shadow="never" class="funnel__reasons">
        <template #header>失败原因 Top 5</template>
        <el-empty
          v-if="scope.response.failureReasons.length === 0"
          description="暂无失败记录"
        />
        <el-table v-else :data="scope.response.failureReasons" border size="small">
          <el-table-column type="index" label="#" width="50" />
          <el-table-column prop="reason" label="原因" />
          <el-table-column prop="count" label="次数" width="100" />
        </el-table>
      </el-card>
    </template>

    <el-empty v-else-if="!scope.loading" description="暂无漏斗数据" />
  </div>
</template>

<style scoped>
.funnel {
  padding: 16px;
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
.funnel__reasons {
  max-width: 640px;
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
