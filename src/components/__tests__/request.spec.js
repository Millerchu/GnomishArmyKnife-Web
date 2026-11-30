import {AxiosError} from 'axios'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import request, {redirectToLogin} from '@/api/request'

const session = new Map()
const replaceLocation = vi.fn()
const reloadLocation = vi.fn()
const dispatchEvent = vi.fn()

function seedSession() {
  session.set('token', 'session-token')
  session.set('user', '{"id":"1"}')
}

function makeRequest(data, {status = 200, url = '/protected'} = {}) {
  return request.get(url, {
    adapter: async (config) => {
      const response = {status, data, config, headers: {}}
      if (status >= 400) {
        throw new AxiosError('HTTP ' + status, 'ERR_BAD_REQUEST', config, undefined, response)
      }
      return response
    }
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  seedSession()
  vi.stubGlobal('localStorage', {
    getItem: key => session.get(key),
    removeItem: key => session.delete(key)
  })
  vi.stubGlobal('window', {
    location: {pathname: '/home', replace: replaceLocation, reload: reloadLocation},
    dispatchEvent
  })
})

afterEach(() => {
  vi.runOnlyPendingTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  session.clear()
})

describe('请求鉴权与业务错误', () => {
  it('受保护接口 HTTP 401 触发登出，即使响应没有业务码', async () => {
    await expect(makeRequest({}, {status: 401})).rejects.toThrow('登录状态已失效')
    expect(session.size).toBe(0)
    expect(replaceLocation).toHaveBeenCalledExactlyOnceWith('/login')
  })

  it.each([{code: '401'}, {code: 'TOKEN_EXPIRED'}, {errorCode: 'TOKEN_INVALID'}])(
    '受保护接口的明确鉴权码 %j 触发登出',
    async (data) => {
      await expect(makeRequest(data)).rejects.toThrow('登录状态已失效')
      expect(replaceLocation).toHaveBeenCalledExactlyOnceWith('/login')
      expect(session.size).toBe(0)
    }
  )

  it('公开登录接口的 401 保留原错误和当前会话', async () => {
    const data = {code: '401', message: '凭据校验失败', data: null}
    await expect(makeRequest(data, {status: 401, url: '/auth/login'})).rejects.toMatchObject({
      response: {status: 401, data}
    })
    expect(replaceLocation).not.toHaveBeenCalled()
    expect(session.get('token')).toBe('session-token')
  })

  it.each([
    ['message', 'AI 供应商认证失败，token已过期'],
    ['msg', '第三方服务 token无效'],
    ['error', '业务记录提示请重新登录']
  ])('业务错误文案字段 %s 不触发登出', async (field, message) => {
    const data = {code: '403', [field]: message, data: null}
    await expect(makeRequest(data, {status: 403})).rejects.toMatchObject({
      response: {status: 403, data}
    })
    expect(replaceLocation).not.toHaveBeenCalled()
    expect(dispatchEvent).not.toHaveBeenCalled()
    expect(session.get('token')).toBe('session-token')
  })

  it('HTTP 200 的业务错误保留后端提示和响应，成功仍返回 Axios response', async () => {
    const data = {code: 'PROVIDER_FAILED', message: '外部服务认证失败，token无效', data: null}
    await expect(makeRequest(data)).rejects.toMatchObject({
      message: data.message, code: data.code, response: {status: 200, data}
    })
    expect(replaceLocation).not.toHaveBeenCalled()
    expect(session.get('token')).toBe('session-token')
    const success = {code: '0', data: {list: [], total: 0}}
    await expect(makeRequest(success)).resolves.toMatchObject({status: 200, data: success})
  })

  it('同批失效只跳转一次，浏览器未刷新时后续失效仍能清理新会话', async () => {
    await expect(makeRequest({code: '401'})).rejects.toThrow('登录状态已失效')
    redirectToLogin()
    expect(replaceLocation).toHaveBeenCalledTimes(1)
    expect(dispatchEvent).toHaveBeenCalledTimes(1)

    vi.runOnlyPendingTimers()
    seedSession()
    window.location.pathname = '/login'
    await expect(makeRequest({}, {status: 401})).rejects.toThrow('登录状态已失效')
    expect(session.size).toBe(0)
    expect(reloadLocation).toHaveBeenCalledOnce()
    expect(dispatchEvent).toHaveBeenCalledTimes(2)
  })
})
