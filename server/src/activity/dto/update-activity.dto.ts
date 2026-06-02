import { PartialType } from '@nestjs/mapped-types'
import { CreateActivityDto } from './create-activity.dto'

// 全字段可选。service 按 PATCH 语义：未传的字段不覆盖（fields 未传则不动 fieldsJson）。
export class UpdateActivityDto extends PartialType(CreateActivityDto) {}
