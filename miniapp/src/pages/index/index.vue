<template>
  <view class="page">
    <!-- 加载态 -->
    <view v-if="phase === 'loading'" class="center">
      <view class="spinner" />
      <text class="center__hint">正在读取活动配置…</text>
    </view>

    <!-- 空态 / 不存在 / 错误：高级兜底 -->
    <view
      v-else-if="phase === 'empty' || phase === 'notFound' || phase === 'error'"
      class="center"
    >
      <view class="empty">
        <text class="empty__icon">{{ phase === 'error' ? '⚠️' : '📭' }}</text>
        <text class="empty__title">{{ emptyTitle }}</text>
        <text class="empty__sub">{{ emptySub }}</text>
      </view>
    </view>

    <!-- 活动页（online / offline） -->
    <view v-else class="activity">
      <!-- Hero 视觉区 -->
      <view class="hero">
        <image
          v-if="hasCover"
          class="hero__bg"
          :src="activity!.coverImage"
          mode="aspectFill"
        />
        <view v-else class="hero__bg hero__bg--grad" />
        <view class="hero__mask" />
        <view class="hero__content">
          <view
            class="capsule"
            :class="phase === 'online' ? 'capsule--on' : 'capsule--off'"
          >
            <view class="capsule__dot" />
            <text>{{ phase === 'online' ? '报名中' : '活动已结束' }}</text>
          </view>
          <view class="hero__bottom">
            <text class="hero__title">{{ activity?.title }}</text>
            <text v-if="activity?.subtitle" class="hero__sub">{{ activity?.subtitle }}</text>
          </view>
        </view>
      </view>

      <!-- 报名信息摘要卡 -->
      <view class="card">
        <view class="stats">
          <view class="stat">
            <text class="stat__num">{{ fieldCount }}</text>
            <text class="stat__label">报名信息</text>
          </view>
          <view class="stat__divider" />
          <view class="stat">
            <text class="stat__num">{{ requiredCount }}</text>
            <text class="stat__label">必填项</text>
          </view>
        </view>
        <text class="card__note">本页内容由后台活动配置动态生成</text>
      </view>

      <!-- 主按钮 -->
      <button
        class="apply-btn"
        :class="{ 'apply-btn--off': phase === 'offline' }"
        :disabled="phase === 'offline'"
        @click="onApply"
      >
        {{ phase === 'offline' ? '报名已结束' : (activity?.buttonText || '立即报名') }}
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useIndex } from '../../composables/useIndex'
import { track } from '../../utils/track'

const { phase, activity, message, load } = useIndex()

onLoad((query) => {
  // 有 activityId 走指定活动；无则走 demo 兜底（useIndex 内请求 /activity/default）。
  void load(query?.activityId as string | undefined)
})

const hasCover = computed(() => !!activity.value?.coverImage)
const fieldCount = computed(() => activity.value?.fields?.length ?? 0)
const requiredCount = computed(
  () => activity.value?.fields?.filter((f) => f.required).length ?? 0,
)

const emptyTitle = computed(() => {
  if (phase.value === 'empty') return '暂无上线活动'
  if (phase.value === 'notFound') return '活动不存在或已下线'
  return message.value || '加载失败'
})
const emptySub = computed(() => {
  if (phase.value === 'empty') return '请先在后台将活动状态设为「上线」'
  if (phase.value === 'notFound') return '该活动可能尚未发布，或已经结束'
  return '请稍后重试，或检查网络连接'
})

// click_apply 是 index 职责（§8.2）。track 是 fire-and-forget，不阻塞、不挡跳转。
function onApply(): void {
  const id = activity.value?.id
  if (!id) return
  track('click_apply', { activityId: id })
  void uni.navigateTo({ url: `/pages/apply/apply?activityId=${id}` })
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f6fa;
  padding: 32rpx;
  box-sizing: border-box;
}

/* ===== 居中态（加载 / 空） ===== */
.center {
  min-height: 70vh;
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
  padding: 48rpx;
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

/* ===== Hero ===== */
.hero {
  position: relative;
  height: 340rpx;
  border-radius: 28rpx;
  overflow: hidden;
  box-shadow: 0 16rpx 40rpx rgba(40, 60, 110, 0.16);
}
.hero__bg {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}
.hero__bg--grad {
  background: linear-gradient(135deg, #5b8def 0%, #6a5bef 55%, #2b2f67 100%);
}
.hero__mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: linear-gradient(to top, rgba(10, 16, 34, 0.62) 0%, rgba(10, 16, 34, 0.05) 55%, rgba(10, 16, 34, 0) 100%);
}
.hero__content {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  padding: 28rpx;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.hero__bottom {
  display: flex;
  flex-direction: column;
}
.hero__title {
  font-size: 46rpx;
  font-weight: 700;
  color: #fff;
  line-height: 1.25;
}
.hero__sub {
  margin-top: 10rpx;
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.85);
}

/* 状态胶囊 */
.capsule {
  align-self: flex-start;
  display: flex;
  align-items: center;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  font-size: 24rpx;
  color: #fff;
  backdrop-filter: blur(6rpx);
}
.capsule--on { background: rgba(7, 193, 96, 0.92); }
.capsule--off { background: rgba(120, 130, 150, 0.85); }
.capsule__dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: #fff;
  margin-right: 10rpx;
}

/* ===== 信息卡 ===== */
.card {
  margin-top: 28rpx;
  background: #fff;
  border-radius: 24rpx;
  padding: 36rpx 32rpx 28rpx;
  box-shadow: 0 10rpx 30rpx rgba(40, 60, 110, 0.06);
}
.stats {
  display: flex;
  align-items: center;
}
.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.stat__num {
  font-size: 52rpx;
  font-weight: 700;
  color: #2b2f3a;
}
.stat__label {
  margin-top: 6rpx;
  font-size: 24rpx;
  color: #9aa3b2;
}
.stat__divider {
  width: 1px;
  height: 56rpx;
  background: #eef1f6;
}
.card__note {
  display: block;
  margin-top: 26rpx;
  padding-top: 22rpx;
  border-top: 1px solid #f2f4f8;
  text-align: center;
  font-size: 24rpx;
  color: #aab2c0;
}

/* ===== 主按钮 ===== */
.apply-btn {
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
.apply-btn::after { border: none; }
.apply-btn--off {
  background: #cfd5df;
  color: #fff;
  box-shadow: none;
}
</style>
