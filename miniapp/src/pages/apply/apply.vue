<script setup lang="ts">
import { useApplyScopeInMiniapp } from '../../page-scope-uniapp'
import DynamicForm from '../../components/DynamicForm/index.vue'

// adapter 托管生命周期：不写 onLoad/onShow/onHide/onUnload，不写 ref，状态全在 scope。
// scope 为扁访问形态（库实际 API）：state key / getter 都 hoist 到 scope 顶层，
// $source 直读。5.4 是 ref 版 → scope 版的等价重构，业务行为与 5.3 一致。
const scope = useApplyScopeInMiniapp()
</script>

<template>
  <view class="container">
    <view v-if="scope.$source.activityConfig?.status === 'online'">
      <DynamicForm :schema="scope.$source.activityConfig.fields" v-model="scope.formData" />
      <button class="submit-btn" :disabled="!scope.canSubmit" @click="scope.submit">
        {{ scope.$source.activityConfig.buttonText }}
      </button>
    </view>
    <view v-else class="state">
      <text>活动不可用</text>
    </view>
  </view>
</template>

<style scoped>
.container {
  padding: 32rpx;
}
.state {
  padding: 80rpx 0;
  text-align: center;
  color: #999;
}
.submit-btn {
  margin-top: 32rpx;
  background: #07c160;
  color: #fff;
}
.submit-btn[disabled] {
  background: #ccc;
  color: #fff;
}
</style>
