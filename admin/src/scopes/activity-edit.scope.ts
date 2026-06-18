import { definePageScope } from 'vue-page-scope'
import { ElMessage } from 'element-plus'
import {
  createActivity,
  getActivity,
  updateActivity,
  type ActivityWritePayload,
} from '@/api/activity'
import type { ActivityConfig, ActivityField, ActivityStatus } from '@/types/activity'

interface EditForm {
  title: string
  subtitle: string
  coverImage: string
  buttonText: string
  status: ActivityStatus
}

function emptyForm(): EditForm {
  return { title: '', subtitle: '', coverImage: '', buttonText: '提交报名', status: 'draft' }
}

export function emptyField(): ActivityField {
  return { key: '', label: '', type: 'input', required: false, placeholder: '', options: [] }
}

// 客户端保存前校验（不改 server 契约，server DTO 故意宽松）。返回首条错误文案，无错返回 null。
// 覆盖：title / buttonText 非空；每个字段 key 非空且唯一、label 非空、type 非空、
//       select 至少一个非空 option（options 去空后判断）。
function validateBeforeSave(form: EditForm, fields: ActivityField[]): string | null {
  if (!form.title.trim()) return '请填写活动标题'
  if (!form.buttonText.trim()) return '请填写按钮文案'

  const seen = new Set<string>()
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i]
    const key = f.key.trim()
    if (!key) return `字段 ${i + 1} 缺少字段 key`
    if (!f.label.trim()) return `字段 ${i + 1}（${key}）缺少展示名 label`
    if (seen.has(key)) return `存在重复字段 key：${key}`
    seen.add(key)
    if (!f.type) return `字段 ${i + 1}（${key}）缺少字段类型`
    if (f.type === 'select') {
      const opts = (f.options ?? []).map((o) => o.trim()).filter((o) => o !== '')
      if (opts.length === 0) return `下拉字段「${f.label || key}」至少需要一个选项`
    }
  }
  return null
}

// 保存前规整：trim、空 placeholder 省略、options 仅 select 保留并去空。
function normalizeFieldsForSave(fields: ActivityField[]): ActivityField[] {
  return fields.map((f) => {
    const out: ActivityField = {
      key: f.key.trim(),
      label: f.label.trim(),
      type: f.type,
      required: f.required,
    }
    const ph = f.placeholder?.trim()
    if (ph) out.placeholder = ph
    if (f.type === 'select') {
      const opts = (f.options ?? []).map((o) => o.trim()).filter((o) => o !== '')
      if (opts.length) out.options = opts
    }
    return out
  })
}

// 首个 admin vue-page-scope 接入页（SPEC §6.2，按真实库 API 适配）。
// 路由参数经 state.activityId 注入（setup 内赋值），不用 injected（避免显式泛型）；
// 配合 App.vue router-view :key=fullPath 每路由重挂载，scope 天然不串味。
// lifecycle 默认 'auto'：Vue Router 下库自动驱动 init/enter/leave/destroy。
export const useActivityEditScope = definePageScope('activity-edit', {
  state: () => ({
    activityId: null as string | null, // setup 内从 route.params.id 注入
    form: emptyForm(),
    fields: [] as ActivityField[],
    loading: false,
    saving: false,
    loadedId: null as string | null, // 防重复加载护栏
  }),

  getters: {
    isEdit(): boolean {
      return this.activityId !== null && this.activityId !== ''
    },
    canSave(): boolean {
      return this.form.title.trim() !== '' && this.form.buttonText.trim() !== '' && !this.saving
    },
  },

  actions: {
    async loadActivity(): Promise<void> {
      const id = this.activityId
      if (!id) return
      // 防重复：auto 生命周期下 enter 可能重触发；正在加载或同 id 已载则跳过。
      if (this.loading || this.loadedId === id) return
      this.loading = true
      try {
        const a: ActivityConfig = await getActivity(id)
        this.form = {
          title: a.title,
          subtitle: a.subtitle ?? '',
          coverImage: a.coverImage ?? '',
          buttonText: a.buttonText,
          status: a.status,
        }
        this.fields = a.fields.map((f) => ({
          ...f,
          options: f.options ? [...f.options] : [],
        }))
        this.loadedId = id
      } catch (e) {
        ElMessage.error(e instanceof Error ? e.message : '加载活动失败')
      } finally {
        this.loading = false
      }
    },

    addField(): void {
      this.fields.push(emptyField())
    },

    removeField(index: number): void {
      this.fields.splice(index, 1)
    },

    // 上移 / 下移（delta = -1 / +1）。越界忽略。字段顺序是 schema 的一部分（影响 schemaHash）。
    moveField(index: number, delta: number): void {
      const to = index + delta
      if (to < 0 || to >= this.fields.length) return
      const [f] = this.fields.splice(index, 1)
      this.fields.splice(to, 0, f)
    },

    // 返回保存后的活动供页面决定跳转；校验/请求失败返回 null。
    async saveActivity(): Promise<ActivityConfig | null> {
      const err = validateBeforeSave(this.form, this.fields)
      if (err) {
        ElMessage.warning(err)
        return null
      }
      this.saving = true
      try {
        const payload: ActivityWritePayload = {
          title: this.form.title.trim(),
          buttonText: this.form.buttonText.trim(),
          status: this.form.status,
          subtitle: this.form.subtitle.trim() || undefined,
          coverImage: this.form.coverImage.trim() || undefined,
          fields: normalizeFieldsForSave(this.fields),
        }
        const id = this.activityId
        const saved = id
          ? await updateActivity(id, payload)
          : await createActivity(payload)
        ElMessage.success(id ? '已保存' : '已创建')
        return saved
      } catch (e) {
        ElMessage.error(e instanceof Error ? e.message : '保存失败')
        return null
      } finally {
        this.saving = false
      }
    },
  },

  enter() {
    // 仅编辑态加载；loadActivity 内已防重复。
    if (this.isEdit) void this.loadActivity()
  },
})
