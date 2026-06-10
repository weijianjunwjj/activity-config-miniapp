<script setup lang="ts">
import type { ActivityField } from '../../../types/activity'

const props = defineProps<{ field: ActivityField; value: string }>()
const emit = defineEmits<{ 'update:value': [value: string] }>()

// picker @change 回 detail.value=选中 index，对照 options 抛出选中的字符串（不是 index）。
function onChange(e: Event): void {
  const index = (e as unknown as { detail: { value: number } }).detail.value
  const options = props.field.options ?? []
  const selected = options[index]
  if (selected !== undefined) emit('update:value', selected)
}
</script>

<template>
  <view class="field">
    <text class="label">
      {{ props.field.label }}<text v-if="props.field.required" class="req">*</text>
    </text>
    <picker mode="selector" :range="props.field.options" @change="onChange">
      <view class="control" :class="{ placeholder: !props.value }">
        {{ props.value || '请选择' }}
      </view>
    </picker>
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
.control.placeholder {
  color: #999;
}
</style>
