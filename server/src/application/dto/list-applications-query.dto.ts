import { Type } from 'class-transformer'
import { IsInt, IsOptional, Max, Min } from 'class-validator'

// 分页 query（§5.4 默认 limit=50, offset=0）。ValidationPipe transform:true，
// 用 @Type 把 query string 转 number；limit 上限 200 防滥拉。
export class ListApplicationsQueryDto {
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
