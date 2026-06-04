// uni.request 封装。dev 指向本地 server。
const BASE_URL = 'http://localhost:3000/api'

export interface RequestOptions {
  url: string // 相对 /api 的路径，如 '/activity/xxx'
  method?: 'GET' | 'POST' | 'PUT'
  data?: Record<string, unknown>
}

export interface RequestResult<T> {
  ok: boolean
  status: number // HTTP 状态码；网络层失败用 0
  data?: T
}

export function request<T>(opts: RequestOptions): Promise<RequestResult<T>> {
  return new Promise((resolve) => {
    uni.request({
      url: `${BASE_URL}${opts.url}`,
      method: opts.method ?? 'GET',
      data: opts.data,
      header: { 'Content-Type': 'application/json' },
      success: (res) => {
        const status = res.statusCode
        if (status >= 200 && status < 300) {
          resolve({ ok: true, status, data: res.data as T })
        } else {
          resolve({ ok: false, status, data: res.data as T })
        }
      },
      fail: () => {
        resolve({ ok: false, status: 0 }) // 网络层失败
      },
    })
  })
}
