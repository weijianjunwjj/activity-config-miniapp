<template>
  <view class="content">
    <text class="title">vue-page-scope uni-app spike</text>
    <text class="hint">点击下方按钮进入 apply 页验证 page-scope 生命周期</text>

    <button class="btn" @tap="goApply('abc')">go apply?id=abc</button>
    <button class="btn" @tap="goApply('xyz')">go apply?id=xyz (re-push)</button>
    <button class="btn" @tap="redirectApply('abc')">redirectTo apply?id=abc</button>
    <button class="btn" @tap="relaunchApply('abc')">reLaunch apply?id=abc</button>
  </view>
</template>

<script setup lang="ts">
function goApply(id: string) {
  uni.navigateTo({ url: `/pages/apply/apply?activityId=${id}` })
}
function redirectApply(id: string) {
  uni.redirectTo({ url: `/pages/apply/apply?activityId=${id}` })
}
function relaunchApply(id: string) {
  uni.reLaunch({ url: `/pages/apply/apply?activityId=${id}` })
}
</script>

<style>
.content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40rpx;
}
.title {
  font-size: 36rpx;
  margin-top: 40rpx;
  margin-bottom: 20rpx;
}
.hint {
  font-size: 26rpx;
  color: #888;
  margin-bottom: 40rpx;
  text-align: center;
}
.btn {
  width: 80%;
  margin-top: 20rpx;
}
</style>
