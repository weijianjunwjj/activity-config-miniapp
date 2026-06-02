import { IsArray, IsBoolean, IsIn, IsOptional, IsString } from 'class-validator'
import type { ActivityFieldType } from '../../common/activity-schema.types'

const FIELD_TYPES: ActivityFieldType[] = ['input', 'phone', 'select', 'textarea']

// 结构校验：key/label/type/required 必填，type 限四种，options 若传须为 string[]。
// 不做语义自检（不校验 select 必带 options、不校验 key 唯一）。
export class ActivityFieldDto {
  @IsString()
  key!: string

  @IsString()
  label!: string

  @IsIn(FIELD_TYPES)
  type!: ActivityFieldType

  @IsBoolean()
  required!: boolean

  @IsOptional()
  @IsString()
  placeholder?: string

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[]
}
