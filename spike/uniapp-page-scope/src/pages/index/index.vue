<template>
  <view class="content">
    <text class="title">vue-page-scope uni-app spike</text>
    <text class="hint">点击下方按钮进入 apply 页验证 page-scope 生命周期</text>

    <button class="btn" @tap="goApply('abc')">go apply?id=abc</button>
    <button class="btn" @tap="goApply('xyz')">go apply?id=xyz (re-push)</button>
    <!-- H 组探针:redirectTo / reLaunch 用 rdr / rel 区分来源(与 abc/xyz 一眼分开)。 -->
    <button class="btn hbtn" @tap="redirectApply('rdr')">H: redirectTo apply?id=rdr</button>
    <button class="btn hbtn" @tap="relaunchApply('rel')">H: reLaunch apply?id=rel</button>
  </view>
</template>

<script setup lang="ts">
function goApply(id: string) {
  uni.navigateTo({ url: `/pages/apply/apply?activityId=${id}` })
}
function redirectApply(id: string) {
  // H 组探针:redirectTo 替换当前页(index)、不留栈,被替换页应走 onUnload 销毁。
  console.log('[H] redirectTo apply?activityId=' + id + ' (替换 index 页,不留栈)')
  uni.redirectTo({ url: `/pages/apply/apply?activityId=${id}` })
}
function relaunchApply(id: string) {
  // H 组探针:reLaunch 清空整个页面栈、重启到 apply,栈内所有页(含原 apply 实例)应被清。
  console.log('[H] reLaunch apply?activityId=' + id + ' (清空整栈重启)')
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
.hbtn {
  background-color: #e6f0ff;
}
</style>
