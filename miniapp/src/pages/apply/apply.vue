<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import DynamicForm from '../../components/DynamicForm/index.vue'
import { request } from '../../utils/request'
import { track } from '../../utils/track'
import { getMockUserId } from '../../utils/userId'
import type { ActivityConfig, ActivityField } from '../../types/activity'

// apply 页普通 ref + onLoad（§6.1 page-scope 留 5.4 才接）。
// 取数/提交直接走 5.1 已封的 request（与 useIndex 同源，不新增 getActivity/submitApply 封装）。
const activityId = ref('')
const config = ref<ActivityConfig | null>(null)
const formData = ref<Record<string, string>>({})
const submitting = ref(false)

onLoad((query) => {
  activityId.value = (query as Record<string, string> | undefined)?.activityId ?? ''
  void loadActivity()
})

async function loadActivity(): Promise<void> {
  // 404 等失败 → config 置空，模板兜底显示「活动不可用」（完整四态是 index 职责，apply 只渲染 online）
  const res = await request<ActivityConfig>({ url: `/activity/${activityId.value}` })
  config.value = res.ok ? (res.data as ActivityConfig) : null
}

// 仅校 required: true 非空（trim 后）。不校 type（type 校验是服务端二次校验的事，§4.3）。
// 按 schema 顺序返回第一个缺失字段。
function validateRequired(
  schema: ActivityField[],
  data: Record<string, string>,
): { ok: true } | { ok: false; field: ActivityField } {
  for (const f of schema) {
    if (!f.required) continue
    const v = data[f.key]
    if (v == null || String(v).trim() === '') {
      return { ok: false, field: f }
    }
  }
  return { ok: true }
}

async function onSubmit(): Promise<void> {
  if (submitting.value) return // §5.3 防重复：:disabled + JS 守卫双保险
  if (!config.value) return

  // ① 前端 required 校验。失败打稳定码 missing_required（与 server 同源同名），
  //    fieldKey/label 进 payload 备查（track 失败事件 payload 必含 reason，Step 4 约束）。
  const v = validateRequired(config.value.fields, formData.value)
  if (!v.ok) {
    track('submit_failed', {
      activityId: activityId.value,
      payload: { reason: 'missing_required', fieldKey: v.field.key, label: v.field.label },
    })
    void uni.showToast({ title: `${v.field.label}不能为空`, icon: 'none' })
    return
  }

  // ② 提交。request 不 throw，按 res.ok 分支：失败时 server 400 的 reason 在 res.data.reason，
  //    直接透传（不造码、不转码映射表）；网络层失败（status 0，无 data）兜底 'unknown'。
  submitting.value = true
  try {
    const res = await request<{ id: string }>({
      url: `/activity/${activityId.value}/apply`,
      method: 'POST',
      data: { mockUserId: getMockUserId(), formData: formData.value },
    })
    if (res.ok) {
      track('submit_success', { activityId: activityId.value })
      void uni.showToast({ title: '报名成功', icon: 'success' })
    } else {
      const body = res.data as { reason?: string; message?: string } | undefined
      const reason = body?.reason ?? 'unknown'
      track('submit_failed', { activityId: activityId.value, payload: { reason } })
      void uni.showToast({ title: body?.message ?? '提交失败', icon: 'none' })
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <view class="container">
    <view v-if="config && config.status === 'online'">
      <DynamicForm :schema="config.fields" v-model="formData" />
      <button class="submit-btn" :disabled="submitting" @click="onSubmit">
        {{ config.buttonText }}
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
