// 漏斗聚合返回契约（SPEC §4.2）。三端类型独立维护，admin 端自行声明对应类型。

export interface FunnelFailureReason {
  reason: string
  count: number
}

export interface FunnelResult {
  viewUV: number
  clickApplyUV: number
  submitSuccessUV: number
  submitFailedUV: number
  clickRate: number // 0–1，原始浮点，不在服务端做四舍五入（展示层格式化）
  submitRate: number // 0–1
  failRate: number // 0–1
  failureReasons: FunnelFailureReason[] // 按 count 降序，Top 5
}
