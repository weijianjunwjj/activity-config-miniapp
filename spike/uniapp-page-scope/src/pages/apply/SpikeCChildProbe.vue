<!--
  SpikeCChildProbe —— A–I 真机清单 C 组(owner 模型与依赖注入)专用 probe 子组件。

  命名带 Spike/Probe 标记,与业务组件划清:本组件只服务 C 组真机验证,不进正式 miniapp/。
  职责单一:在自己的 setup 里 injectPageScope() 拿父页面 provide 的 scope,把 scope identity
  标记打到 Console(前缀 [C]),供真机比对「子组件 inject 到的是否就是页面 provide 的同一个」。

  identity 标记说明:JS 对象没有稳定可读 id,这里用共享 tag 工具(spike-c-scope-tag)
  给每个见过的 scope 对象分配一个短 tag(c-scope-1 / -2 …)。页面 owner 与各子组件取得
  同一对象时得到同一 tag,真机 Console 直接比对 tag 字符串即可判断 identity 是否一致。
-->
<template>
  <view class="probe-row">
    <text>[C] probe "{{ probeName }}" → scope {{ scopeTag }}</text>
  </view>
</template>

<script setup lang="ts">
import { injectPageScope } from 'vue-page-scope'
import { tagOfScope } from './spike-c-scope-tag'

const props = defineProps<{ probeName: string }>()

const scope = injectPageScope()
const scopeTag = tagOfScope(scope)

// 真机 Console 过滤前缀 [C]:子组件 inject 拿到的 scope identity 标记 + 它的 routeSignature
// (附带:跨组件读 state——若 init 已跑,这里能读到页面 owner init 写入的同一 source)。
console.log(
  '[C] inject got scope',
  scopeTag,
  'probe=', props.probeName,
  'routeSignature=', scope ? scope.$source.routeSignature : '<null>',
  'disposed=', scope ? scope.$disposed : '<null>',
)
</script>

<style>
.probe-row {
  font-size: 24rpx;
  color: #888;
  margin-top: 8rpx;
}
</style>
