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

    <!-- C 组工装:两个 probe 子组件,各自 injectPageScope() 验 DI 通路(C3 多子组件场景)。 -->
    <SpikeCChildProbe probe-name="probe-A" />
    <SpikeCChildProbe probe-name="probe-B" />
  </view>
</template>

<script setup lang="ts">
import { useApplyScopeInMiniapp } from '../../page-scope-uniapp'
import SpikeCChildProbe from './SpikeCChildProbe.vue'
import { tagOfScope } from './spike-c-scope-tag'

const scope = useApplyScopeInMiniapp()

// C 组:页面 owner 拿到 scope(adapter 内部已 provide)那刻打 [C] 日志,标出 owner 的
// scope identity tag,供真机与下面两个 probe 子组件 inject 到的 tag 比对是否同一实例。
console.log('[C] page owner scope (provided)', tagOfScope(scope), 'routeSignature=', scope.$source.routeSignature)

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
