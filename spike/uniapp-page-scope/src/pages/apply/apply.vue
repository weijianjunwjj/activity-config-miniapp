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

    <!-- E 组真机探针:$loading 两个 key 实时显示,肉眼看 true→false 归位(resolve / reject 双路径)。 -->
    <text class="row loading">$loading.simulateAsyncWrite: {{ scope.$loading.simulateAsyncWrite === undefined ? '(未触发)' : scope.$loading.simulateAsyncWrite }}</text>
    <text class="row loading">$loading.simulateAsyncReject: {{ scope.$loading.simulateAsyncReject === undefined ? '(未触发)' : scope.$loading.simulateAsyncReject }}</text>

    <button class="btn" @tap="triggerAsync">simulateAsyncWrite (1.5s, resolve)</button>
    <button class="btn" @tap="triggerReject">simulateAsyncReject (1.5s, reject)</button>
    <button class="btn" @tap="goBack">navigateBack</button>

    <!-- reject 探针提示:点 reject 按钮后控制台会有一条 Uncaught (in promise) Error: x,是探针故意 reject,预期内非 bug。 -->
    <text class="row note">注:点 reject 按钮后控制台报 "Uncaught Error: x" 为探针故意 reject,预期内,非 bug。</text>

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

function triggerReject() {
  // E 组真机探针:reject 路径。action 返回的 Promise 故意 reject,这里 catch 掉,
  // 避免页面层冒出未处理 rejection;但库 action 包装层内部已先接住 reject 归位 $loading,
  // 故控制台仍可能见到库包装的 Promise 的 "Uncaught (in promise) Error: x" —— 预期内,非 bug。
  scope.simulateAsyncReject(1500).catch((e: any) => {
    console.log('[apply page] simulateAsyncReject rejected (预期内):', e && e.message)
  })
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
.loading {
  color: #c00;
  font-weight: bold;
}
.note {
  color: #999;
  font-size: 22rpx;
  margin-top: 16rpx;
}
.btn {
  margin-top: 30rpx;
}
</style>
