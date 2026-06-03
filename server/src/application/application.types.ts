import type { ValidationFailureReason } from '../common/schema-validator'

// 活动状态准入 reason，与字段校验 reason（ValidationFailureReason）分属两层，不可混。
export type ApplyRejectReason = 'activity_offline'

// apply 400 响应体可能携带的 reason：字段校验三类 或 活动状态准入
export type ApplyErrorReason = ValidationFailureReason | ApplyRejectReason
