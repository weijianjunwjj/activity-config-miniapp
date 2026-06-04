<script setup lang="ts">
import type { ActivityField } from '../../../types/activity'

const props = defineProps<{ field: ActivityField; value: string }>()
const emit = defineEmits<{ 'update:value': [value: string] }>()

// uni-app <textarea> 的 @input 在各端把值放在 event.detail.value。
function onInput(e: Event): void {
  emit('update:value', (e as unknown as { detail: { value: string } }).detail.value)
}
</script>

<template>
  <view class="field">
    <text class="label">
      {{ props.field.label }}<text v-if="props.field.required" class="req">*</text>
    </text>
    <textarea
      class="control"
      :value="props.value"
      :placeholder="props.field.placeholder"
      @input="onInput"
    />
  </view>
</template>

<style scoped>
.field {
  margin-bottom: 24rpx;
}
.label {
  display: block;
  font-size: 28rpx;
  color: #333;
  margin-bottom: 8rpx;
}
.req {
  color: #c0392b;
  margin-left: 4rpx;
}
.control {
  width: 100%;
  box-sizing: border-box;
  padding: 16rpx;
  border: 1rpx solid #ddd;
  border-radius: 8rpx;
  font-size: 28rpx;
  min-height: 120rpx;
}
</style>
