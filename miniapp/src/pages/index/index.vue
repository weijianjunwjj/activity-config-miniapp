<template>
  <view class="container">
    <view v-if="phase === 'loading'" class="state">加载中…</view>

    <view v-else-if="phase === 'online' || phase === 'offline'" class="activity">
      <text class="title">{{ activity?.title }}</text>
      <text v-if="activity?.subtitle" class="subtitle">{{ activity?.subtitle }}</text>
      <view v-if="phase === 'offline'" class="ended-tag">已结束</view>
      <button
        class="apply-btn"
        :disabled="phase === 'offline'"
        @click="onApply"
      >
        {{ activity?.buttonText }}
      </button>
    </view>

    <view v-else class="state error">{{ message }}</view>
  </view>
</template>

<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { useIndex } from '../../composables/useIndex'
import { track } from '../../utils/track'

const { phase, activity, message, load } = useIndex()

onLoad((query) => {
  void load(query?.activityId as string | undefined)
})

// click_apply 是 index 职责（§8.2）。track 是 fire-and-forget（5.1 封装内部已吞失败），
// 埋点不阻塞、不挡跳转。
function onApply(): void {
  const id = activity.value?.id
  if (!id) return
  track('click_apply', { activityId: id })
  void uni.navigateTo({ url: `/pages/apply/apply?activityId=${id}` })
}
</script>

<style scoped>
.container {
  padding: 32rpx;
}
.state {
  padding: 80rpx 0;
  text-align: center;
  color: #999;
}
.state.error {
  color: #c0392b;
}
.activity {
  display: flex;
  flex-direction: column;
}
.title {
  font-size: 40rpx;
  font-weight: 600;
  margin-bottom: 16rpx;
}
.subtitle {
  font-size: 28rpx;
  color: #666;
  margin-bottom: 24rpx;
}
.ended-tag {
  align-self: flex-start;
  padding: 4rpx 16rpx;
  background: #eee;
  color: #999;
  border-radius: 8rpx;
  font-size: 24rpx;
  margin-bottom: 24rpx;
}
.apply-btn {
  margin-top: 24rpx;
  background: #07c160;
  color: #fff;
}
.apply-btn[disabled] {
  background: #ccc;
  color: #fff;
}
</style>
