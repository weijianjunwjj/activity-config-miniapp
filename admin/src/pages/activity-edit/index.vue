<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { useActivityEditScope } from '@/scopes/activity-edit.scope'
import type { ActivityField, ActivityFieldType, ActivityStatus } from '@/types/activity'

const route = useRoute()
const router = useRouter()

const scope = useActivityEditScope()
// 路由参数注入 state（setup 同步执行，早于 auto 生命周期的 enter）。
scope.activityId = (route.params.id as string | undefined) ?? null

const STATUS_OPTIONS: Array<{ value: ActivityStatus; label: string }> = [
  { value: 'draft', label: '草稿' },
  { value: 'online', label: '上线' },
  { value: 'offline', label: '已结束' },
]

const FIELD_TYPE_OPTIONS: Array<{ value: ActivityFieldType; label: string }> = [
  { value: 'input', label: '单行文本' },
  { value: 'phone', label: '手机号' },
  { value: 'select', label: '下拉选择' },
  { value: 'textarea', label: '多行文本' },
]

// select 选项以「每行一个」编辑，state 内仍存 string[]；不在录入时 trim（保存时规整）。
function optionsText(field: ActivityField): string {
  return (field.options ?? []).join('\n')
}
function setOptions(field: ActivityField, text: string): void {
  field.options = text.split('\n')
}

async function onSave(): Promise<void> {
  const isCreate = !scope.isEdit
  const saved = await scope.saveActivity()
  if (!saved) return
  if (isCreate) {
    // 新建成功：切到编辑态（replace 触发 router-view key 变化 → 重挂载加载）。
    router.replace(`/activity-edit/${saved.id}`)
  }
  // 编辑成功：留在当前页，toast 已在 action 内提示。
}

function onBack(): void {
  router.push('/activities')
}
</script>

<template>
  <div v-loading="scope.loading" class="activity-edit">
    <div class="activity-edit__bar">
      <h2 class="activity-edit__title">{{ scope.isEdit ? '编辑活动' : '新建活动' }}</h2>
      <div>
        <el-button @click="onBack">返回</el-button>
        <el-button type="primary" :loading="scope.saving" :disabled="!scope.canSave" @click="onSave">
          保存
        </el-button>
      </div>
    </div>

    <el-form label-width="96px" class="activity-edit__form">
      <el-card shadow="never" class="activity-edit__card">
        <template #header>基础信息</template>
        <el-form-item label="标题" required>
          <el-input v-model="scope.form.title" maxlength="60" show-word-limit placeholder="活动标题" />
        </el-form-item>
        <el-form-item label="副标题">
          <el-input v-model="scope.form.subtitle" placeholder="可选" />
        </el-form-item>
        <el-form-item label="封面图 URL">
          <el-input v-model="scope.form.coverImage" placeholder="可选" />
        </el-form-item>
        <el-form-item label="按钮文案" required>
          <el-input v-model="scope.form.buttonText" maxlength="20" placeholder="如：提交报名" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="scope.form.status" style="width: 160px">
            <el-option v-for="o in STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
      </el-card>

      <el-card shadow="never" class="activity-edit__card">
        <template #header>
          <div class="activity-edit__fields-header">
            <span>字段配置</span>
            <el-button size="small" type="primary" plain @click="scope.addField()">新增字段</el-button>
          </div>
        </template>

        <el-empty v-if="scope.fields.length === 0" description="暂无字段，点击「新增字段」添加" />

        <div v-for="(field, i) in scope.fields" :key="i" class="activity-edit__field">
          <div class="activity-edit__field-row">
            <el-input v-model="field.key" class="activity-edit__cell" placeholder="key（英文唯一）" />
            <el-input v-model="field.label" class="activity-edit__cell" placeholder="label（展示名）" />
            <el-select v-model="field.type" class="activity-edit__cell" style="width: 130px">
              <el-option
                v-for="t in FIELD_TYPE_OPTIONS"
                :key="t.value"
                :label="t.label"
                :value="t.value"
              />
            </el-select>
            <el-switch v-model="field.required" active-text="必填" inactive-text="选填" inline-prompt />
            <el-button type="danger" link @click="scope.removeField(i)">删除</el-button>
          </div>
          <div class="activity-edit__field-extra">
            <el-input v-model="field.placeholder" placeholder="placeholder（可选）" />
            <el-input
              v-if="field.type === 'select'"
              type="textarea"
              :rows="3"
              :model-value="optionsText(field)"
              placeholder="下拉选项，每行一个"
              @update:model-value="(v: string) => setOptions(field, v)"
            />
          </div>
        </div>
      </el-card>
    </el-form>
  </div>
</template>

<style scoped>
.activity-edit {
  padding: 16px;
}
/* 满宽布局，但基础信息表单输入框限可读宽度（字段配置行仍铺满） */
.activity-edit__card .el-form-item__content .el-input,
.activity-edit__card .el-form-item__content .el-select {
  max-width: 520px;
}
.activity-edit__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.activity-edit__title {
  margin: 0;
  font-size: 16px;
}
.activity-edit__card {
  margin-bottom: 16px;
}
.activity-edit__fields-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.activity-edit__field {
  padding: 12px 0;
  border-bottom: 1px dashed #e4e7ed;
}
.activity-edit__field:last-child {
  border-bottom: none;
}
.activity-edit__field-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.activity-edit__cell {
  flex: 1;
}
.activity-edit__field-extra {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}
</style>
