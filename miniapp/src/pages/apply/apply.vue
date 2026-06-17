<script setup lang="ts">
import { computed } from 'vue'
import { useApplyScopeInMiniapp } from '../../page-scope-uniapp'
import DynamicForm from '../../components/DynamicForm/index.vue'
import type { ActivityConfig } from '../../types/activity'

// adapter 托管生命周期：不写 onLoad/onShow/onHide/onUnload，状态全在 scope。
const scope = useApplyScopeInMiniapp()

const cfg = computed<ActivityConfig | null>(() => scope.$source.activityConfig)
const fieldCount = computed(() => cfg.value?.fields?.length ?? 0)
const requiredCount = computed(() => cfg.value?.fields?.filter((f) => f.required).length ?? 0)
</script>

<template>
  <view class="page">
    <!-- 加载态 -->
    <view v-if="scope.loadState === 'loading'" class="center">
      <view class="spinner" />
      <text class="center__hint">正在读取活动配置…</text>
    </view>

    <!-- 错误 / 不存在 -->
    <view v-else-if="scope.loadState === 'error' || !cfg" class="center">
      <view class="empty">
        <text class="empty__icon">⚠️</text>
        <text class="empty__title">活动不可用</text>
        <text class="empty__sub">活动可能不存在或已下线</text>
      </view>
    </view>

    <!-- 已结束 -->
    <view v-else-if="cfg?.status === 'offline'" class="center">
      <view class="empty">
        <text class="empty__icon">🔒</text>
        <text class="empty__title">活动已结束</text>
        <text class="empty__sub">该活动已停止报名</text>
      </view>
    </view>

    <!-- 报名表单（online） -->
    <view v-else class="apply">
      <view class="apply__head">
        <text class="apply__title">{{ cfg.title }}</text>
        <text class="apply__desc">
          本表单由后台活动配置生成 · 共 {{ fieldCount }} 项，{{ requiredCount }} 项必填
        </text>
      </view>

      <view class="card">
        <DynamicForm :schema="cfg.fields" v-model="scope.formData" />
      </view>

      <view v-if="scope.submitError" class="err">
        <text class="err__dot">!</text>
        <text class="err__text">{{ scope.submitError }}</text>
      </view>

      <button class="submit-btn" :disabled="!scope.canSubmit" @click="scope.submit">
        {{ cfg.buttonText || '提交报名' }}
      </button>

      <text class="watermark">由活动配置中心动态生成</text>
    </view>
  </view>
</template>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f6fa;
  padding: 32rpx;
  box-sizing: border-box;
}

/* 居中态 */
.center {
  min-height: 72vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.spinner {
  width: 56rpx;
  height: 56rpx;
  border: 6rpx solid #e3e8f0;
  border-top-color: #5b8def;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
.center__hint {
  margin-top: 24rpx;
  color: #8a93a6;
  font-size: 28rpx;
}
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.empty__icon {
  font-size: 96rpx;
  margin-bottom: 16rpx;
}
.empty__title {
  font-size: 34rpx;
  font-weight: 600;
  color: #2b2f3a;
}
.empty__sub {
  margin-top: 12rpx;
  font-size: 26rpx;
  color: #9aa3b2;
}

/* 报名 */
.apply {
  display: flex;
  flex-direction: column;
}
.apply__head {
  margin-bottom: 24rpx;
}
.apply__title {
  font-size: 42rpx;
  font-weight: 700;
  color: #2b2f3a;
  line-height: 1.3;
}
.apply__desc {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #9aa3b2;
}
.card {
  background: #fff;
  border-radius: 24rpx;
  padding: 36rpx 32rpx 12rpx;
  box-shadow: 0 10rpx 30rpx rgba(40, 60, 110, 0.06);
}

/* inline 错误 */
.err {
  display: flex;
  align-items: center;
  margin-top: 24rpx;
  padding: 18rpx 24rpx;
  background: #fef0f0;
  border: 1px solid #fde2e2;
  border-radius: 14rpx;
}
.err__dot {
  flex-shrink: 0;
  width: 32rpx;
  height: 32rpx;
  line-height: 32rpx;
  text-align: center;
  border-radius: 50%;
  background: #f56c6c;
  color: #fff;
  font-size: 22rpx;
  font-weight: 700;
  margin-right: 14rpx;
}
.err__text {
  color: #e25c5c;
  font-size: 26rpx;
}

/* 主按钮 */
.submit-btn {
  margin-top: 36rpx;
  height: 92rpx;
  line-height: 92rpx;
  border-radius: 18rpx;
  background: linear-gradient(135deg, #07c160 0%, #05a050 100%);
  color: #fff;
  font-size: 32rpx;
  font-weight: 600;
  box-shadow: 0 12rpx 28rpx rgba(7, 193, 96, 0.28);
}
.submit-btn::after { border: none; }
.submit-btn[disabled] {
  background: #cfd5df;
  color: #fff;
  box-shadow: none;
}

.watermark {
  display: block;
  text-align: center;
  margin-top: 32rpx;
  font-size: 22rpx;
  color: #c2c9d6;
}
</style>
