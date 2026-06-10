<script setup lang="ts">
import type { ActivityField } from '../../../types/activity'

const props = defineProps<{ field: ActivityField; value: string }>()
const emit = defineEmits<{ 'update:value': [value: string] }>()

// type="number" 仅作数字键盘提示，不做格式校验（校验留 5.3）。
// uni-app <input> 的 @input 在各端把值放在 event.detail.value。
function onInput(e: Event): void {
  emit('update:value', (e as unknown as { detail: { value: string } }).detail.value)
}
</script>

<template>
  <view class="field">
    <text class="label">
      {{ props.field.label }}<text v-if="props.field.required" class="req">*</text>
    </text>
    <input
      class="control"
      type="number"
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
  min-height: 76rpx;
  line-height: 44rpx;
  padding: 16rpx;
  border: 1rpx solid #ddd;
  border-radius: 8rpx;
  font-size: 28rpx;
}
</style>
