import { Type } from 'class-transformer'
import { IsInt, IsOptional, Max, Min } from 'class-validator'

// 分页 query（§5.4 默认 50/0，limit≤200）；与 applications 边界一致。
export class ListTracksQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number
}
