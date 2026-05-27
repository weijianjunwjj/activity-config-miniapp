<template>
  <view class="content">
    <text class="title">spike apply 页</text>
    <text class="row">activityId: {{ scope.$source.activityId || '(empty)' }}</text>
    <text class="row">routeSignature: {{ scope.$source.routeSignature || '(empty)' }}</text>
    <text class="row">counter (interval driven): {{ scope.counter }}</text>
    <text class="row">submitting: {{ scope.submitting }}</text>
    <text class="row">canSubmit: {{ scope.canSubmit }}</text>
    <text class="row">$status.active: {{ scope.$status.active }}</text>
    <text class="row">$status.mounted: {{ scope.$status.mounted }}</text>
    <text class="row">$disposed: {{ scope.$disposed }}</text>

    <button class="btn" @tap="triggerAsync">simulateAsyncWrite (1.5s)</button>
    <button class="btn" @tap="goBack">navigateBack</button>
  </view>
</template>

<script setup lang="ts">
import { useApplyScopeInMiniapp } from '../../page-scope-uniapp'

const scope = useApplyScopeInMiniapp()

function triggerAsync() {
  scope.simulateAsyncWrite(1500)
}

function goBack() {
  uni.navigateBack()
}
</script>

<style>
.content {
  padding: 40rpx;
  display: flex;
  flex-direction: column;
}
.title {
  font-size: 36rpx;
  margin-bottom: 30rpx;
}
.row {
  font-size: 26rpx;
  margin-bottom: 12rpx;
  color: #333;
}
.btn {
  margin-top: 30rpx;
}
</style>
