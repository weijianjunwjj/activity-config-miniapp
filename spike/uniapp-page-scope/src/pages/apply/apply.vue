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

    <!-- I 组真机探针:submit 重复点击 disabled(SPEC §5.3 前端边界,不做服务端幂等)。
         :disabled="submitting" 置灰 + 点击逻辑 submitting 守卫挡第二次。复用现有
         submitting 状态显示(上方第 7 行)。探针不进正式 miniapp。 -->
    <button class="btn ibtn" :disabled="scope.submitting" @tap="onSubmit">I: submit (1.5s, disabled 期间挡二次点击)</button>

    <!-- G 组真机探针:同页二次 push —— navigateTo apply?activityId=xyz,从本 apply 实例(abc)
         再压一个同页同 id 不同 query 的 apply 实例(xyz),制造类 B 并发画像。
         预期:第二实例 setup 二次跑(新 setupId 日志)、命中 registry-active 复用 owner1 的 scope,
         故第二实例页面显示的 activityId 仍为 abc(stale,非 xyz)。 -->
    <button class="btn gpush" @tap="goPushSamePage">G:同页二次 push → apply?activityId=xyz</button>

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

// I 组真机探针:submit 重复点击 disabled(SPEC §5.3 v0.1 前端边界,只验前端 disabled,
// 不做/不验服务端幂等 clientSubmitId / 唯一约束)。disabled 期间二次点击被 submitting 守卫挡住。
function onSubmit() {
  if (scope.submitting) {
    // disabled 语义:进行中再点直接 return,不发第二个请求。
    console.log('[I] submit ignored (submitting=true, disabled 守卫挡住二次点击)')
    return
  }
  scope.submitting = true
  console.log('[I] submit fired, submitting→true')
  setTimeout(() => {
    scope.submitting = false
    console.log('[I] submit done, submitting→false')
  }, 1500)
}

// G 组真机探针:同页二次 push。从当前 apply 实例(通常 activityId=abc)再 navigateTo 一个
// 同页同 id 不同 query 的 apply(activityId=xyz),不销毁当前实例(留栈,走 onHide)。
// 用于真机制造 mock 里 triggers 手工造的「两实例压栈」链路;只读展示层探针,不进正式 miniapp。
function goPushSamePage() {
  console.log('[G] navigateTo apply?activityId=xyz (同页二次 push,制造类 B 并发)')
  uni.navigateTo({ url: '/pages/apply/apply?activityId=xyz' })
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
.gpush {
  background-color: #e6f0ff;
}
.ibtn {
  background-color: #fff0e6;
}
</style>
