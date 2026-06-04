import { IsIn, IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator'

export const TRACK_EVENT_TYPES = ['view', 'click_apply', 'submit_success', 'submit_failed'] as const
export type TrackEventType = (typeof TRACK_EVENT_TYPES)[number]

// 结构校验：三件套必填 + eventType 限四类。payload 用 @IsObject 整体收下，
// 内部不深入（submit_failed 的 reason 业务约束在 service 层做）。
export class CreateTrackDto {
  @IsString()
  @IsNotEmpty()
  activityId!: string

  @IsString()
  @IsNotEmpty()
  mockUserId!: string // UV 去重键的一部分（§4.2），不能为空

  @IsIn(TRACK_EVENT_TYPES)
  eventType!: TrackEventType

  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>
}
