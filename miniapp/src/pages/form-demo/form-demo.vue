<script setup lang="ts">
import { ref } from 'vue'
import DynamicForm from '../../components/DynamicForm/index.vue'
import { mockFields } from '../../mock/form-schema'

// 普通 ref，不挂 page-scope（5.4 才接）。本页留作 DynamicForm 活文档。
const formData = ref<Record<string, string>>({})
</script>

<template>
  <view class="container">
    <DynamicForm :schema="mockFields" v-model="formData" />
    <view class="echo">
      <text class="echo-label">formData</text>
      <text class="echo-json">{{ JSON.stringify(formData) }}</text>
    </view>
  </view>
</template>

<style scoped>
.container {
  padding: 32rpx;
}
.echo {
  margin-top: 32rpx;
  padding: 16rpx;
  background: #f5f5f5;
  border-radius: 8rpx;
}
.echo-label {
  display: block;
  font-size: 24rpx;
  color: #999;
  margin-bottom: 8rpx;
}
.echo-json {
  font-size: 24rpx;
  color: #333;
  word-break: break-all;
}
</style>
