import type { ActivityField } from '../types/activity'

// Step 5.2 本地 mock schema：跑通 rendererMap，亦留作后续表单回归基准。
export const mockFields: ActivityField[] = [
  { key: 'name', label: '姓名', type: 'input', required: true, placeholder: '请输入姓名' },
  { key: 'phone', label: '手机号', type: 'phone', required: true, placeholder: '请输入手机号' },
  { key: 'city', label: '城市', type: 'select', required: true, options: ['北京', '上海', '广州'] },
  { key: 'note', label: '备注', type: 'textarea', required: false, placeholder: '选填' },
]
