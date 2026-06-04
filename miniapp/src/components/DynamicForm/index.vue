<script setup lang="ts">
import type { ActivityField } from '../../types/activity'
import InputRenderer from './renderers/InputRenderer.vue'
import PhoneRenderer from './renderers/PhoneRenderer.vue'
import SelectRenderer from './renderers/SelectRenderer.vue'
import TextareaRenderer from './renderers/TextareaRenderer.vue'

const props = defineProps<{
  schema: ActivityField[]
  modelValue: Record<string, string>
}>()
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, string>] }>()

// 纯受控：基于父级当前 modelValue 合成新对象抛出，DynamicForm 自己不存状态。
function onFieldUpdate(key: string, value: string): void {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}
</script>

<template>
  <!-- 分发用 v-if 四分支静态渲染：mp-weixin 编译器不支持 <component :is>（编译期被拒）。
       四字段类型是 v0.1 固定集合（§3.1），不增长，故无需 rendererMap。 -->
  <view>
    <template v-for="field in props.schema" :key="field.key">
      <InputRenderer
        v-if="field.type === 'input'"
        :field="field"
        :value="props.modelValue[field.key] ?? ''"
        @update:value="(v: string) => onFieldUpdate(field.key, v)"
      />
      <PhoneRenderer
        v-else-if="field.type === 'phone'"
        :field="field"
        :value="props.modelValue[field.key] ?? ''"
        @update:value="(v: string) => onFieldUpdate(field.key, v)"
      />
      <SelectRenderer
        v-else-if="field.type === 'select'"
        :field="field"
        :value="props.modelValue[field.key] ?? ''"
        @update:value="(v: string) => onFieldUpdate(field.key, v)"
      />
      <TextareaRenderer
        v-else-if="field.type === 'textarea'"
        :field="field"
        :value="props.modelValue[field.key] ?? ''"
        @update:value="(v: string) => onFieldUpdate(field.key, v)"
      />
    </template>
  </view>
</template>
