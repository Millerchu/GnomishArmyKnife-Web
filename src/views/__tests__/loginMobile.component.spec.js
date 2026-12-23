// @vitest-environment happy-dom

import {flushPromises, mount} from '@vue/test-utils'
import {nextTick} from 'vue'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import Login from '../Login.vue'
import {
  changePasswordApi, confirmPasswordResetApi, getCaptchaApi, getPasswordPublicKeyApi,
  getPasswordResetCapabilitiesApi, loginApi, requestAdminPasswordResetApi, sendPasswordResetCodeApi
} from '@/api/auth'
import {getPublicKnowledgeHighlights} from '@/api/knowledgeBase'
import {readAuthState} from '@/utils/authStorage'

vi.mock('vue-router', () => ({
  useRouter: () => ({push: vi.fn()})
}))

vi.mock('@/api/auth', () => ({
  changePasswordApi: vi.fn(),
  confirmPasswordResetApi: vi.fn(),
  getCaptchaApi: vi.fn(),
  logoutApi: vi.fn(),
  getPasswordPublicKeyApi: vi.fn(),
  getPasswordResetCapabilitiesApi: vi.fn(),
  loginApi: vi.fn(),
  requestAdminPasswordResetApi: vi.fn(),
  sendPasswordResetCodeApi: vi.fn()
}))

vi.mock('@/api/knowledgeBase', () => ({
  getPublicKnowledgeHighlights: vi.fn()
}))

vi.mock('@/utils/rsaEncrypt', () => ({
  encryptPasswordByPublicKey: vi.fn(() => 'encrypted-password')
}))

const mountedWrappers = []

function buildApiResponse(payload) {
  return {data: {code: 200, message: 'success', data: payload}}
}

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  getCaptchaApi.mockResolvedValue(buildApiResponse({image: 'data:image/png;base64,AA=='}))
  getPasswordPublicKeyApi.mockResolvedValue(buildApiResponse({publicKey: 'public-key'}))
  getPublicKnowledgeHighlights.mockResolvedValue(buildApiResponse([]))
})

afterEach(() => {
  while (mountedWrappers.length > 0) {
    mountedWrappers.pop().unmount()
  }
  vi.useRealTimers()
})

async function mountLogin() {
  const wrapper = mount(Login, {
    global: {
      stubs: {
        RouterLink: {
          props: ['to'],
          template: '<a><slot /></a>'
        }
      }
    }
  })
  mountedWrappers.push(wrapper)
  await flushPromises()
  return wrapper
}

describe('Login mobile accessibility', () => {
  it('为登录控件提供可访问名称和初始化忙碌状态', async () => {
    const wrapper = await mountLogin()

    expect(wrapper.get('label[for="login-username"]').text()).toBe('用户名')
    expect(wrapper.get('label[for="login-password"]').text()).toBe('密码')
    expect(wrapper.get('label[for="login-captcha"]').text()).toBe('验证码')
    expect(wrapper.get('#login-username').attributes('autocomplete')).toBe('username')
    expect(wrapper.get('#login-password').attributes('autocomplete')).toBe('current-password')
    expect(wrapper.get('.glass-box').attributes('aria-busy')).toBe('false')
    expect(wrapper.get('.captcha-box').attributes('aria-label')).toBe('刷新验证码')
    expect(wrapper.get('.captcha-image').attributes('src')).toBe('data:image/png;base64,AA==')

    wrapper.vm.loading = true
    await nextTick()

    expect(wrapper.get('.glass-box').attributes('aria-busy')).toBe('true')
  })

  it('强制改密会话先提交新密码，再回到登录表单', async () => {
    loginApi.mockResolvedValue(buildApiResponse({
      token: 'restricted-token', user: {id: '7', username: 'tester', forceChangePassword: true}
    }))
    changePasswordApi.mockResolvedValue(buildApiResponse(null))
    const wrapper = await mountLogin()
    await wrapper.get('#login-username').setValue('tester')
    await wrapper.get('#login-password').setValue('initial-password')
    await wrapper.get('#login-captcha').setValue('ABCD')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('.title').text()).toBe('修改密码')
    expect(readAuthState().token).toBe('restricted-token')
    await wrapper.get('[aria-label="当前密码"]').setValue('initial-password')
    await wrapper.get('[aria-label="新密码"]').setValue('updated-password')
    await wrapper.get('[aria-label="确认新密码"]').setValue('updated-password')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(changePasswordApi).toHaveBeenCalledWith({
      oldEncryptedPassword: 'encrypted-password', newEncryptedPassword: 'encrypted-password'
    })
    expect(readAuthState().token).toBe('')
    expect(wrapper.get('.title').text()).toBe('登录')
  })

  it('以即时播报区域反馈表单校验错误', async () => {
    const wrapper = await mountLogin()

    expect(wrapper.find('#login-error').exists()).toBe(false)
    await wrapper.get('form').trigger('submit')

    const errorTip = wrapper.get('#login-error')
    expect(errorTip.text()).toBe('请输入用户名')
    expect(errorTip.attributes('role')).toBe('alert')
    expect(errorTip.attributes('aria-live')).toBe('assertive')
  })

  it('点击显示密码按钮可切换密码可见状态且跳过 Tab 聚焦顺序', async () => {
    const wrapper = await mountLogin()
    const toggleButton = wrapper.get('.password-toggle')

    expect(wrapper.get('#login-password').attributes('type')).toBe('password')
    expect(toggleButton.attributes('tabindex')).toBe('-1')
    expect(toggleButton.attributes('aria-label')).toBe('显示密码')
    expect(toggleButton.attributes('aria-pressed')).toBe('false')

    await toggleButton.trigger('click')

    expect(wrapper.get('#login-password').attributes('type')).toBe('text')
    expect(toggleButton.attributes('aria-label')).toBe('隐藏密码')
    expect(toggleButton.attributes('aria-pressed')).toBe('true')
  })

  it('提供深浅主题切换入口并支持今日经验切换与无障碍指示', async () => {
    getPublicKnowledgeHighlights.mockResolvedValue(buildApiResponse([
      {id: '1', title: '缓存策略', summary: '先读本地缓存，再后台静默刷新'},
      {id: '2', title: '表单反馈', summary: '在按下瞬间给出触感与状态反馈'}
    ]))

    const wrapper = await mountLogin()

    expect(wrapper.find('.login-theme-toggle').exists()).toBe(true)
    const dots = wrapper.findAll('.ticker-dot')
    expect(dots).toHaveLength(2)
    expect(dots[0].attributes('aria-current')).toBe('true')
    expect(dots[1].attributes('aria-current')).toBeUndefined()

    await dots[1].trigger('click')
    expect(wrapper.findAll('.ticker-dot')[1].attributes('aria-current')).toBe('true')
    expect(wrapper.get('.ticker-counter').text()).toBe('2 / 2')

    await wrapper.get('.ticker-switch').trigger('click')
    expect(wrapper.findAll('.ticker-dot')[0].attributes('aria-current')).toBe('true')
    expect(wrapper.get('.ticker-counter').text()).toBe('1 / 2')
  })
})

describe('忘记密码', () => {
  const response = data => ({data: {code: '0', data}})

  it('验证码冷却后要求重新获取图形验证码，公钥过期时重拉并重试一次', async () => {
    getPasswordResetCapabilitiesApi.mockResolvedValue(response({enabledChannels: ['EMAIL'], adminAssistEnabled: true}))
    sendPasswordResetCodeApi.mockResolvedValue(response({
      nextStep: 'VERIFY_CODE', maskedTarget: 'm***@qq.com', cooldownSeconds: 60
    }))
    confirmPasswordResetApi.mockRejectedValueOnce({response: {data: {code: 'PASSWORD_DECRYPT_FAILED'}}})
      .mockResolvedValueOnce(response(null))
    const wrapper = await mountLogin()
    vi.useFakeTimers({toFake: ['Date', 'setInterval', 'clearInterval']})
    await wrapper.get('#login-username').setValue('member')
    await wrapper.get('.forgot-trigger').trigger('click')
    await flushPromises()
    expect(wrapper.get('[aria-label="用户名"]').element.value).toBe('member')
    await wrapper.get('input[aria-label="图形验证码"]').setValue('ABCD')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(sendPasswordResetCodeApi).toHaveBeenCalledWith({username: 'member', captcha: 'ABCD', channelType: 'EMAIL'})
    expect(wrapper.get('.card-subtitle').text()).toContain('m***@qq.com')
    expect(wrapper.get('.recovery-code-row button').attributes('disabled')).toBeDefined()
    vi.advanceTimersByTime(60_000)
    await nextTick()
    await wrapper.get('.recovery-code-row button').trigger('click')
    await flushPromises()
    expect(wrapper.get('input[aria-label="图形验证码"]').element.value).toBe('')
    await wrapper.get('input[aria-label="图形验证码"]').setValue('WXYZ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(sendPasswordResetCodeApi).toHaveBeenLastCalledWith({username: 'member', captcha: 'WXYZ', channelType: 'EMAIL'})
    await wrapper.get('[aria-label="邮箱验证码"]').setValue('123456')
    await wrapper.get('[aria-label="新密码"]').setValue('new-password')
    await wrapper.get('[aria-label="确认新密码"]').setValue('new-password')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(getPasswordPublicKeyApi).toHaveBeenCalledTimes(2)
    expect(confirmPasswordResetApi).toHaveBeenCalledTimes(2)
    expect(confirmPasswordResetApi).toHaveBeenLastCalledWith({
      username: 'member', channelType: 'EMAIL', verificationCode: '123456', encryptedNewPassword: 'encrypted-password'
    })
    expect(wrapper.get('#login-username').element.value).toBe('member')
    expect(wrapper.get('[role="status"]').text()).toContain('密码已重置')
  })

  it('SMTP 关闭时直接展示申请表单，并显示管理员协助回执', async () => {
    getPasswordResetCapabilitiesApi.mockResolvedValue(response({enabledChannels: [], adminAssistEnabled: true}))
    requestAdminPasswordResetApi.mockResolvedValue(response({
      nextStep: 'ADMIN_NOTIFIED', tip: '已发送站内重置申请'
    }))
    const wrapper = await mountLogin()
    await wrapper.get('.forgot-trigger').trigger('click')
    await flushPromises()
    await wrapper.get('[aria-label="用户名"]').setValue('member')
    await wrapper.get('input[aria-label="图形验证码"]').setValue('ABCD')
    await wrapper.get('[aria-label="备注或联系方式"]').setValue('请联系我')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(sendPasswordResetCodeApi).not.toHaveBeenCalled()
    expect(requestAdminPasswordResetApi).toHaveBeenCalledWith({username: 'member', captcha: 'ABCD', contactNote: '请联系我'})
    expect(wrapper.get('[role="status"]').text()).toContain('已发送站内重置申请')
    await wrapper.get('.recovery-form .secondary-btn').trigger('click')
    await flushPromises()
    expect(wrapper.get('#login-username').element.value).toBe('member')
  })

  it('邮箱找回不可用时刷新图形验证码，提交错误继续留在申请页', async () => {
    getPasswordResetCapabilitiesApi.mockResolvedValue(response({enabledChannels: ['EMAIL'], adminAssistEnabled: true}))
    sendPasswordResetCodeApi.mockResolvedValue(response({nextStep: 'ADMIN_ASSIST_AVAILABLE', tip: '请向管理员申请'}))
    requestAdminPasswordResetApi.mockRejectedValue({response: {data: {message: '系统中无其他管理员可处理申请'}}})
    const wrapper = await mountLogin()
    await wrapper.get('.forgot-trigger').trigger('click')
    await flushPromises()
    await wrapper.get('[aria-label="用户名"]').setValue('admin')
    await wrapper.get('input[aria-label="图形验证码"]').setValue('ABCD')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toBe('请向管理员申请')
    expect(wrapper.get('input[aria-label="图形验证码"]').element.value).toBe('')
    await wrapper.get('input[aria-label="图形验证码"]').setValue('WXYZ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('#login-error').text()).toBe('系统中无其他管理员可处理申请')
    expect(wrapper.get('input[aria-label="图形验证码"]').element.value).toBe('')
  })
})
