<script setup lang="ts">
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { useActivityEditScope } from '@/scopes/activity-edit.scope'
import type { ActivityField, ActivityFieldType, ActivityStatus } from '@/types/activity'

const route = useRoute()
const router = useRouter()

const scope = useActivityEditScope()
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
const FIELD_TYPE_LABEL: Record<ActivityFieldType, string> = {
  input: '单行文本',
  phone: '手机号',
  select: '下拉选择',
  textarea: '多行文本',
}
const STATUS_META: Record<ActivityStatus, { label: string; type: 'info' | 'success' | 'warning'; desc: string }> = {
  draft: { label: '草稿', type: 'info', desc: '草稿不会被 public 接口读取' },
  online: { label: '上线', type: 'success', desc: '小程序可访问并报名' },
  offline: { label: '已结束', type: 'warning', desc: '小程序可展示「已结束」，但不可报名' },
}

const fieldCount = computed(() => scope.fields.length)
const requiredCount = computed(() => scope.fields.filter((f) => f.required).length)
const typeDist = computed(() => {
  const m = new Map<ActivityFieldType, number>()
  for (const f of scope.fields) m.set(f.type, (m.get(f.type) ?? 0) + 1)
  return [...m.entries()].map(([type, count]) => ({ label: FIELD_TYPE_LABEL[type], count }))
})

function pad2(n: number): string {
  return String(n + 1).padStart(2, '0')
}
function optionsText(field: ActivityField): string {
  return (field.options ?? []).join('\n')
}
function setOptions(field: ActivityField, text: string): void {
  field.options = text.split('\n')
}

const miniappPath = computed(() => `/pages/index/index?activityId=${scope.activityId ?? '<id>'}`)
async function copyPath(): Promise<void> {
  if (!scope.isEdit) return
  try {
    await navigator.clipboard.writeText(miniappPath.value)
    ElMessage.success(`已复制：${miniappPath.value}`)
  } catch {
    ElMessage.warning(`复制失败，请手动复制：${miniappPath.value}`)
  }
}

async function onSave(): Promise<void> {
  const isCreate = !scope.isEdit
  const saved = await scope.saveActivity()
  if (!saved) return
  if (isCreate) router.replace(`/activity-edit/${saved.id}`)
}
function onBack(): void {
  router.push('/activities')
}
</script>

<template>
  <div v-loading="scope.loading" class="cc">
    <!-- Hero / Header -->
    <div class="cc-hero">
      <div class="cc-hero__left">
        <div class="cc-hero__eyebrow">ACTIVITY CONFIG CENTER</div>
        <div class="cc-hero__title">
          活动配置中心
          <el-tag size="small" :type="STATUS_META[scope.form.status].type" effect="light">
            {{ STATUS_META[scope.form.status].label }}
          </el-tag>
        </div>
        <div class="cc-hero__desc">配置活动信息与报名字段，小程序按当前 schema 动态渲染</div>
      </div>
      <div class="cc-hero__actions">
        <el-button @click="onBack">返回</el-button>
        <el-button v-if="scope.isEdit" @click="copyPath">复制小程序路径</el-button>
        <el-button type="primary" :loading="scope.saving" :disabled="!scope.canSave" @click="onSave">
          保存配置
        </el-button>
      </div>
    </div>

    <!-- 主体：左编辑 / 右摘要 -->
    <div class="cc-body">
      <!-- 左：配置编辑区 -->
      <div class="cc-main">
        <!-- 基础信息 -->
        <section class="cc-panel">
          <div class="cc-panel__head"><span class="cc-panel__bar" />基础信息</div>
          <div class="cc-form">
            <div class="cc-field">
              <label class="cc-label">活动标题 <span class="cc-req">*</span></label>
              <el-input v-model="scope.form.title" maxlength="60" show-word-limit placeholder="活动标题" />
            </div>
            <div class="cc-field">
              <label class="cc-label">副标题</label>
              <el-input v-model="scope.form.subtitle" placeholder="可选，活动一句话说明" />
            </div>
            <div class="cc-field">
              <label class="cc-label">封面图 URL</label>
              <el-input v-model="scope.form.coverImage" placeholder="可选，留空小程序用默认渐变头图" />
            </div>
            <div class="cc-field">
              <label class="cc-label">按钮文案 <span class="cc-req">*</span></label>
              <el-input v-model="scope.form.buttonText" maxlength="20" placeholder="如：立即报名" />
            </div>
            <div class="cc-field">
              <label class="cc-label">活动状态</label>
              <div class="cc-status">
                <el-select v-model="scope.form.status" style="width: 160px">
                  <el-option v-for="o in STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
                </el-select>
                <span class="cc-status__desc">{{ STATUS_META[scope.form.status].desc }}</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 报名字段配置 -->
        <section class="cc-panel">
          <div class="cc-panel__head">
            <span class="cc-panel__bar" />报名字段配置
            <span class="cc-panel__count">{{ fieldCount }} 个字段</span>
            <div class="cc-panel__spacer" />
            <el-button size="small" type="primary" plain @click="scope.addField()">+ 新增字段</el-button>
          </div>

          <el-empty
            v-if="scope.fields.length === 0"
            description="暂无字段，点击「新增字段」添加报名项"
          />

          <div v-for="(field, i) in scope.fields" :key="i" class="cc-node">
            <div class="cc-node__head">
              <span class="cc-node__no">FIELD {{ pad2(i) }}</span>
              <el-tag size="small" effect="plain">{{ FIELD_TYPE_LABEL[field.type] }}</el-tag>
              <el-tag v-if="field.required" size="small" type="danger" effect="light">必填</el-tag>
              <div class="cc-node__spacer" />
              <el-button text size="small" :disabled="i === 0" @click="scope.moveField(i, -1)">↑</el-button>
              <el-button text size="small" :disabled="i === scope.fields.length - 1" @click="scope.moveField(i, 1)">↓</el-button>
              <el-button text size="small" type="danger" @click="scope.removeField(i)">删除</el-button>
            </div>
            <div class="cc-node__body">
              <div class="cc-node__row">
                <div class="cc-node__cell">
                  <label class="cc-mini">展示名 label</label>
                  <el-input v-model="field.label" placeholder="如：姓名" />
                </div>
                <div class="cc-node__cell">
                  <label class="cc-mini">字段 key</label>
                  <el-input v-model="field.key" class="cc-mono" placeholder="如：name（英文唯一）" />
                </div>
              </div>
              <div class="cc-node__row">
                <div class="cc-node__cell">
                  <label class="cc-mini">字段类型</label>
                  <el-select v-model="field.type" style="width: 100%">
                    <el-option v-for="t in FIELD_TYPE_OPTIONS" :key="t.value" :label="t.label" :value="t.value" />
                  </el-select>
                </div>
                <div class="cc-node__cell cc-node__cell--switch">
                  <label class="cc-mini">是否必填</label>
                  <el-switch v-model="field.required" active-text="必填" inactive-text="选填" inline-prompt />
                </div>
              </div>
              <div class="cc-node__cell">
                <label class="cc-mini">placeholder（占位提示）</label>
                <el-input v-model="field.placeholder" placeholder="如：请输入姓名" />
              </div>
              <div v-if="field.type === 'select'" class="cc-node__cell">
                <label class="cc-mini">下拉选项（每行一个）</label>
                <el-input
                  type="textarea"
                  :rows="3"
                  :model-value="optionsText(field)"
                  placeholder="北京&#10;上海&#10;广州"
                  @update:model-value="(v: string) => setOptions(field, v)"
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- 右：配置摘要面板 -->
      <aside class="cc-side">
        <div class="cc-console">
          <div class="cc-console__title">配置摘要</div>

          <div class="cc-console__row">
            <span class="cc-console__k">当前状态</span>
            <el-tag size="small" :type="STATUS_META[scope.form.status].type" effect="light">
              {{ STATUS_META[scope.form.status].label }}
            </el-tag>
          </div>
          <div class="cc-console__row">
            <span class="cc-console__k">报名字段</span>
            <span class="cc-console__v">{{ fieldCount }} 个</span>
          </div>
          <div class="cc-console__row">
            <span class="cc-console__k">必填字段</span>
            <span class="cc-console__v">{{ requiredCount }} 个</span>
          </div>
          <div class="cc-console__row cc-console__row--top">
            <span class="cc-console__k">字段类型</span>
            <span class="cc-console__v cc-console__dist">
              <template v-if="typeDist.length">
                <span v-for="d in typeDist" :key="d.label" class="cc-chip">{{ d.label }} × {{ d.count }}</span>
              </template>
              <span v-else class="cc-console__muted">—</span>
            </span>
          </div>

          <div class="cc-console__sep" />

          <div class="cc-console__row">
            <span class="cc-console__k">渲染端</span>
            <span class="cc-console__v">微信小程序</span>
          </div>
          <div class="cc-console__row cc-console__row--top">
            <span class="cc-console__k">小程序路径</span>
            <span class="cc-console__v cc-console__path">{{ miniappPath }}</span>
          </div>
          <div class="cc-console__row cc-console__row--top">
            <span class="cc-console__k">数据策略</span>
            <span class="cc-console__v cc-console__muted">提交时保存 fieldsSnapshotJson 与 schemaHash</span>
          </div>

          <div class="cc-console__sep" />

          <div class="cc-console__note">
            上线后，小程序将按当前配置动态渲染活动页与报名表单。报名记录会保存提交时的字段快照，后续修改字段不影响历史数据的解释。
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.cc {
  padding: 20px 24px 40px;
  max-width: 1240px;
  margin: 0 auto;
}

/* ===== Hero ===== */
.cc-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  background: linear-gradient(120deg, #1f2746 0%, #2b3566 100%);
  border-radius: 16px;
  padding: 24px 28px;
  color: #fff;
  box-shadow: 0 14px 40px rgba(31, 39, 70, 0.22);
}
.cc-hero__eyebrow {
  font-family: Consolas, monospace;
  font-size: 12px;
  letter-spacing: 2px;
  color: #8ea0d8;
}
.cc-hero__title {
  margin-top: 8px;
  font-size: 26px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 12px;
}
.cc-hero__desc {
  margin-top: 8px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.7);
}
.cc-hero__actions {
  flex-shrink: 0;
  display: flex;
  gap: 10px;
}

/* ===== Body ===== */
.cc-body {
  display: flex;
  gap: 20px;
  align-items: flex-start;
  margin-top: 20px;
}
.cc-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.cc-side {
  width: 320px;
  flex-shrink: 0;
  position: sticky;
  top: 16px;
}

/* ===== Panel（左侧卡片） ===== */
.cc-panel {
  background: #fff;
  border: 1px solid #eef0f5;
  border-radius: 14px;
  padding: 20px 22px;
  box-shadow: 0 6px 20px rgba(40, 60, 110, 0.04);
}
.cc-panel__head {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
  font-weight: 600;
  color: #2b2f3a;
  margin-bottom: 18px;
}
.cc-panel__bar {
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: #5b8def;
}
.cc-panel__count {
  font-size: 12px;
  font-weight: 400;
  color: #9aa3b2;
}
.cc-panel__spacer {
  flex: 1;
}

/* 基础信息 form */
.cc-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.cc-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 560px;
}
.cc-label {
  font-size: 13px;
  color: #5a6275;
}
.cc-req {
  color: #f56c6c;
}
.cc-status {
  display: flex;
  align-items: center;
  gap: 12px;
}
.cc-status__desc {
  font-size: 12px;
  color: #9aa3b2;
}

/* ===== 字段节点卡片 ===== */
.cc-node {
  border: 1px solid #eef0f5;
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 14px;
  transition: box-shadow 0.2s, border-color 0.2s;
  background: #fcfdff;
}
.cc-node:last-child {
  margin-bottom: 0;
}
.cc-node:hover {
  border-color: #d6e0f5;
  box-shadow: 0 8px 22px rgba(40, 60, 110, 0.08);
}
.cc-node__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}
.cc-node__no {
  font-family: Consolas, monospace;
  font-size: 12px;
  letter-spacing: 1px;
  color: #5b8def;
  background: #eef3ff;
  padding: 3px 10px;
  border-radius: 6px;
  font-weight: 600;
}
.cc-node__spacer {
  flex: 1;
}
.cc-node__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cc-node__row {
  display: flex;
  gap: 12px;
}
.cc-node__cell {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.cc-node__cell--switch {
  flex: 0 0 200px;
}
.cc-mini {
  font-size: 12px;
  color: #8a93a6;
}
.cc-mono :deep(.el-input__inner) {
  font-family: Consolas, monospace;
}

/* ===== 右侧控制台面板 ===== */
.cc-console {
  background: #f8fafc;
  border: 1px solid #eef0f5;
  border-radius: 14px;
  padding: 20px;
}
.cc-console__title {
  font-size: 14px;
  font-weight: 600;
  color: #2b2f3a;
  margin-bottom: 16px;
}
.cc-console__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 0;
  font-size: 13px;
}
.cc-console__row--top {
  align-items: flex-start;
}
.cc-console__k {
  color: #8a93a6;
  flex-shrink: 0;
}
.cc-console__v {
  color: #2b2f3a;
  text-align: right;
  font-weight: 500;
}
.cc-console__muted {
  color: #aab2c0;
  font-weight: 400;
}
.cc-console__path {
  font-family: Consolas, monospace;
  font-size: 11px;
  color: #5b6b8f;
  word-break: break-all;
}
.cc-console__dist {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: flex-end;
}
.cc-chip {
  font-size: 11px;
  color: #5a6275;
  background: #eef1f6;
  border-radius: 6px;
  padding: 2px 8px;
}
.cc-console__sep {
  height: 1px;
  background: #eef0f5;
  margin: 12px 0;
}
.cc-console__note {
  font-size: 12px;
  line-height: 1.7;
  color: #8a93a6;
}
</style>
