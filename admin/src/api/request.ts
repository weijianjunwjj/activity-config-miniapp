import axios from 'axios'

// baseURL '/api'：dev 经 vite proxy 转发到 NestJS（见 vite.config.ts）。
export const request = axios.create({
  baseURL: '/api',
  timeout: 10000,
})
