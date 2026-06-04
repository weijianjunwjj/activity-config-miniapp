// mockUserId 持久化（SPEC §5.2）。所有埋点与报名请求统一从此处取。
const KEY = 'mock_user_id'

function generateUUID(): string {
  // 简易 UUID v4（小程序端无 crypto.randomUUID 保证，自实现）
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function getMockUserId(): string {
  let id = uni.getStorageSync(KEY) as string
  if (!id) {
    id = generateUUID()
    uni.setStorageSync(KEY, id)
  }
  return id
}
