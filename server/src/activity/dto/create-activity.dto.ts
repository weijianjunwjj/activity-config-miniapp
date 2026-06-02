import { Type } from 'class-transformer'
import { IsArray, IsIn, IsOptional, IsString, ValidateNested } from 'class-validator'
import { ActivityFieldDto } from './activity-field.dto'
import type { ActivityStatus } from '../../common/activity-schema.types'

const STATUSES: ActivityStatus[] = ['draft', 'online', 'offline']

export class CreateActivityDto {
  @IsString()
  title!: string

  @IsOptional()
  @IsString()
  subtitle?: string

  @IsOptional()
  @IsString()
  coverImage?: string

  @IsString()
  buttonText!: string

  @IsOptional()
  @IsIn(STATUSES)
  status?: ActivityStatus // 缺省时 service 落 'draft'

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ActivityFieldDto)
  fields!: ActivityFieldDto[]
}
