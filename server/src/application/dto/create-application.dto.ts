import { IsObject, IsNotEmpty, IsString } from 'class-validator'

// 顶层只校验 mockUserId + formData。formData 用 @IsObject 整体收下，
// 动态键不被 whitelist 剥离——内部按 schema 的校验交给 validateFormData。
export class CreateApplicationDto {
  @IsString()
  @IsNotEmpty()
  mockUserId!: string

  @IsObject()
  formData!: Record<string, unknown>
}
