// 镜像 server GET /admin/activities/:id/funnel 响应（SPEC §4.2；三端类型独立维护）。
export interface FunnelFailureReason {
  reason: string
  count: number
}

export interface FunnelResult {
  viewUV: number
  clickApplyUV: number
  submitSuccessUV: number
  submitFailedUV: number
  clickRate: number // 0–1，server 已算（原始浮点，展示层格式化）
  submitRate: number // 0–1
  failRate: number // 0–1
  failureReasons: FunnelFailureReason[] // Top5，count 降序
}
