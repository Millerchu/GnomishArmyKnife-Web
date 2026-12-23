// @vitest-environment happy-dom

import {flushPromises, mount} from '@vue/test-utils'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import Register from '../Register.vue'
import {getPasswordPublicKeyApi, registerApi} from '@/api/auth'
import {alertDialog} from '@/components/systemDialog'

const routerPush = vi.fn()
const mountedWrappers = []

vi.mock('vue-router', () => ({
  useRouter: () => ({push: routerPush})
}))

vi.mock('@/api/auth', () => ({
  getPasswordPublicKeyApi: vi.fn(),
  registerApi: vi.fn()
}))

vi.mock('@/utils/rsaEncrypt', () => ({
  encryptPasswordByPublicKey: vi.fn(() => 'encrypted-register-password')
}))

vi.mock('@/components/systemDialog', () => ({
  alertDialog: vi.fn()
}))

function mountRegister() {
  const wrapper = mount(Register, {
    global: {
      stubs: {
        RouterLink: {
          props: ['to'],
          template: '<a :href="to"><slot /></a>'
        },
        Transition: true
      }
    }
  })
  mountedWrappers.push(wrapper)
  return wrapper
}

beforeEach(() => {
  vi.resetAllMocks()
  routerPush.mockReset()
  getPasswordPublicKeyApi.mockResolvedValue({data: {code: '0', data: {publicKey: 'pk'}}})
  registerApi.mockResolvedValue({data: {code: '0', data: null}})
  alertDialog.mockResolvedValue(true)
})

afterEach(() => {
  while (mountedWrappers.length > 0) {
    mountedWrappers.pop().unmount()
  }
})

describe('Register Apple-style alignment', () => {
  it('挂载 ThemeToggle 并提供全部 6 个显式中文标签且不含后端英文字段名', () => {
    const wrapper = mountRegister()

    expect(wrapper.find('.register-theme-toggle').exists()).toBe(true)

    const labelPairs = [
      ['register-username', '用户名'],
      ['register-password', '登录密码'],
      ['register-confirm-password', '确认密码'],
      ['register-display-name', '昵称'],
      ['register-phone', '手机号'],
      ['register-email', '邮箱']
    ]
    for (const [id, text] of labelPairs) {
      expect(wrapper.get(`label[for="${id}"]`).text()).toContain(text)
      expect(wrapper.find(`#${id}`).exists()).toBe(true)
    }

    const placeholders = wrapper.findAll('input').map((input) => input.attributes('placeholder') || '')
    for (const placeholder of placeholders) {
      expect(placeholder).not.toMatch(/username|displayName|phone|email/i)
    }
  })

  it('密码过短或两次输入不一致时以 role="alert" 即时提示', async () => {
    const wrapper = mountRegister()

    await wrapper.get('#register-username').setValue('newuser')
    await wrapper.get('#register-password').setValue('12345')
    await wrapper.get('#register-confirm-password').setValue('12345')
    await wrapper.get('form').trigger('submit')

    let errorTip = wrapper.get('#register-error')
    expect(errorTip.attributes('role')).toBe('alert')
    expect(errorTip.attributes('aria-live')).toBe('assertive')
    expect(errorTip.text()).toContain('不能少于 6 位')

    await wrapper.get('#register-password').setValue('123456')
    await wrapper.get('#register-confirm-password').setValue('654321')
    await wrapper.get('form').trigger('submit')

    errorTip = wrapper.get('#register-error')
    expect(errorTip.text()).toContain('两次输入的密码不一致')
    expect(registerApi).not.toHaveBeenCalled()
  })

  it('注册成功后通过 alertDialog 提示并跳转到登录页', async () => {
    const wrapper = mountRegister()

    await wrapper.get('#register-username').setValue('alice')
    await wrapper.get('#register-password').setValue('secret123')
    await wrapper.get('#register-confirm-password').setValue('secret123')
    await wrapper.get('#register-display-name').setValue('爱丽丝')
    await wrapper.get('#register-phone').setValue('13800000000')
    await wrapper.get('#register-email').setValue('alice@example.com')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(registerApi).toHaveBeenCalledWith({
      username: 'alice',
      encryptedPassword: 'encrypted-register-password',
      displayName: '爱丽丝',
      phone: '13800000000',
      email: 'alice@example.com'
    })
    expect(alertDialog).toHaveBeenCalledWith(
      '注册成功，请使用新账号登录。',
      expect.objectContaining({title: '注册成功', tone: 'success', confirmText: '去登录'})
    )
    expect(routerPush).toHaveBeenCalledWith('/login')
  })
})
