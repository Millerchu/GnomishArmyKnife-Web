import axios from 'axios'
import {unwrapResponse} from '@/utils/unwrapResponse'
import {clearAuthState} from '@/utils/authStorage'

export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api'
// 与 nginx.conf 的 300s 代理超时对齐，安装包/迁移包等大文件传输单独使用。
export const LONG_TRANSFER_TIMEOUT = 300000
const PUBLIC_REQUEST_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/captcha',
  '/auth/password-public-key',
  '/auth/password-reset/',
  '/knowledge-base/public-highlights'
]
// 后端统一返回 401，同时保留已经支持的明确鉴权码。
const AUTH_EXPIRED_CODES = new Set([
  '401',
  '40101',
  '40102',
  'UNAUTHORIZED',
  'TOKEN_EXPIRED',
  'TOKEN_INVALID',
  'LOGIN_EXPIRED',
  'NOT_LOGIN',
  'NO_LOGIN'
])
let authRedirecting = false

function isPublicAuthRequest(url = '') {
  return PUBLIC_REQUEST_PATHS.some((path) => url.includes(path))
}

function isAuthExpiredCode(code) {
  return AUTH_EXPIRED_CODES.has(String(code ?? '').trim().toUpperCase())
}

export function redirectToLogin() {
  if (authRedirecting) {
    return
  }
  authRedirecting = true
  try {
    clearAuthState(localStorage)
    if (window.location.pathname !== '/login') {
      window.location.replace('/login')
    } else {
      window.location.reload()
    }
  } finally {
    // 同一批响应只触发一次跳转，浏览器未离开当前页面时也能再次处理失效。
    setTimeout(() => { authRedirecting = false }, 0)
  }
}

function shouldForceLogout(payload, status, url = '') {
  if (isPublicAuthRequest(url)) {
    return false
  }

  if (status === 401) {
    return true
  }

  return isAuthExpiredCode(payload?.code) || isAuthExpiredCode(payload?.errorCode)
}

// responseType: 'blob' 的请求出错时响应体仍是 Blob，先还原成 JSON 才能读取后端提示。
async function parseBlobErrorResponse(error) {
  const data = error?.response?.data
  if (!(data instanceof Blob) || data.size === 0 || (data.type && !/json$/i.test(data.type))) {
    return
  }
  try {
    error.response.data = JSON.parse(await data.text())
  } catch (parseError) {
    // 非 JSON 内容保留原始 Blob，由业务侧自行处理。
  }
}

// 全局请求实例统一处理基础路径、超时和登录态透传。
const request = axios.create({
  baseURL: apiBaseUrl,
  timeout: 8000,
  withCredentials: true
})

request.interceptors.request.use((config) => {
  // 登录成功后自动附带 Bearer Token，业务接口无需重复处理鉴权头。
  const token = localStorage.getItem('token')
  if (token) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

request.interceptors.response.use(
  (response) => {
    if (shouldForceLogout(response?.data, response?.status, response?.config?.url || '')) {
      redirectToLogin()
      return Promise.reject(new Error('登录状态已失效'))
    }
    // 保留 Axios response，并在业务层处理前拦截 2xx 错误包（含不读取返回值的写操作）。
    unwrapResponse(response)
    return response
  },
  async (error) => {
    await parseBlobErrorResponse(error)
    const traceId = error?.response?.headers?.['x-trace-id']
    if (typeof traceId === 'string' && /^[0-9a-f]{32}$/.test(traceId)) {
      error.traceId = traceId
    }
    if (shouldForceLogout(error?.response?.data, error?.response?.status, error?.config?.url || '')) {
      redirectToLogin()
      return Promise.reject(new Error('登录状态已失效'))
    }
    return Promise.reject(error)
  }
)

export default request
