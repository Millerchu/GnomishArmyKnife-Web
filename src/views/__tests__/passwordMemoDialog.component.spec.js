// @vitest-environment happy-dom

import {flushPromises, mount} from '@vue/test-utils'
import {nextTick} from 'vue'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import PasswordMemo from '../PasswordMemo.vue'
import QuickCreateDialog from '@/components/QuickCreateDialog.vue'
import {resolveQuickCreateTypes} from '@/constants/quickCreateRegistry'
import {
  createPasswordMemo,
  createPasswordMemoHistory,
  getPasswordMemoDetail,
  listPasswordMemos,
  updatePasswordMemoPassword,
  updatePasswordMemoHistory,
  verifyPasswordMemoAccess
} from '@/api/passwordMemo'
import {getPasswordPublicKeyApi} from '@/api/auth'
import {listDataDictionaryOptionsByUsage} from '@/api/dataDictionary'
import {encryptPasswordByPublicKey} from '@/utils/rsaEncrypt'

const mountedWrappers = []

vi.mock('vue-router', () => ({
  useRouter: () => ({push: vi.fn()})
}))

vi.mock('@/api/passwordMemo', () => ({
  createPasswordMemoHistory: vi.fn(),
  createPasswordMemo: vi.fn(),
  deletePasswordMemo: vi.fn(),
  deletePasswordMemoHistory: vi.fn(),
  getPasswordMemoDetail: vi.fn(),
  listPasswordMemos: vi.fn(),
  updatePasswordMemo: vi.fn(),
  updatePasswordMemoHistory: vi.fn(),
  updatePasswordMemoPassword: vi.fn(),
  verifyPasswordMemoAccess: vi.fn()
}))

vi.mock('@/api/auth', () => ({
  getPasswordPublicKeyApi: vi.fn()
}))

vi.mock('@/utils/rsaEncrypt', () => ({
  encryptPasswordByPublicKey: vi.fn((password) => `encrypted:${password}`)
}))

vi.mock('@/api/dataDictionary', () => ({
  listDataDictionaryOptionsByUsage: vi.fn()
}))

function buildApiResponse(payload) {
  return {data: {code: '0', message: 'success', data: payload}}
}

function createDeferred() {
  let resolvePromise
  let rejectPromise
  const promise = new Promise((resolve, reject) => {
    resolvePromise = resolve
    rejectPromise = reject
  })
  return {promise, resolve: resolvePromise, reject: rejectPromise}
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubGlobal('alert', vi.fn())
  getPasswordPublicKeyApi.mockResolvedValue(buildApiResponse({publicKey: 'public-key'}))
  encryptPasswordByPublicKey.mockImplementation((password) => `encrypted:${password}`)
  listPasswordMemos.mockResolvedValue(buildApiResponse({list: [], total: 0}))
  listDataDictionaryOptionsByUsage.mockResolvedValue(buildApiResponse([
    {itemLabel: '生活', itemValue: '生活', isDefault: true},
    {itemLabel: '工作', itemValue: '工作', isDefault: false}
  ]))
  getPasswordMemoDetail.mockResolvedValue(buildApiResponse({
    id: 7,
    category: '工作',
    siteName: 'GitHub',
    siteUrl: 'https://github.com',
    username: 'gnome',
    maskedPassword: '******'
  }))
})

afterEach(() => {
  while (mountedWrappers.length > 0) {
    mountedWrappers.pop().unmount()
  }
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('PasswordMemo MacDialog integration', () => {
  it('records the initial edit form after details load and detects only later edits', async () => {
    const detail = {id: 7, category: '工作', siteName: 'GitHub', siteUrl: 'https://github.com', username: 'gnome'}
    const loading = createDeferred()
    getPasswordMemoDetail.mockReturnValueOnce(loading.promise)
    const wrapper = mount(PasswordMemo, {
      attachTo: document.body,
      global: {stubs: {transition: true}}
    })
    mountedWrappers.push(wrapper)
    await flushPromises()

    const opening = wrapper.vm.openEditDialog(detail)
    await nextTick()
    expect(document.getElementById('password-memo-edit-dialog-form').hasAttribute('inert')).toBe(true)
    loading.resolve(buildApiResponse(detail))
    await opening
    await flushPromises()
    document.querySelector('.password-memo-edit-dialog .mac-window-dot.close').click()
    await flushPromises()
    expect(wrapper.vm.showEditDialog).toBe(false)
    expect(document.querySelector('.mac-dialog-confirm-card')).toBeNull()

    await wrapper.vm.openEditDialog(detail)
    await flushPromises()
    wrapper.vm.form.siteName = 'GitHub Enterprise'
    await nextTick()
    document.querySelector('.password-memo-edit-dialog .mac-window-dot.close').click()
    await flushPromises()
    expect(wrapper.vm.showEditDialog).toBe(true)
    expect(document.querySelector('.mac-dialog-confirm-card')).not.toBeNull()
  })

  it('从数据字典加载类别并用于列表筛选', async () => {
    const wrapper = mount(PasswordMemo, {
      attachTo: document.body,
      global: {stubs: {transition: true}}
    })
    mountedWrappers.push(wrapper)
    await flushPromises()

    expect(listDataDictionaryOptionsByUsage).toHaveBeenCalledWith({
      appCode: 'APP_PASSWORD_MEMO',
      moduleCode: 'PASSWORD_MEMO',
      bizFieldCode: 'category'
    })
    expect(wrapper.vm.categoryOptions.map((item) => item.value)).toEqual(['生活', '工作'])

    wrapper.vm.query.category = '工作'
    wrapper.vm.handleSearch()
    await flushPromises()
    expect(listPasswordMemos).toHaveBeenLastCalledWith(expect.objectContaining({category: '工作'}))
  })

  it('新增与更新密码框仅在按住按钮期间显示明文', async () => {
    const wrapper = mount(PasswordMemo, {
      attachTo: document.body,
      global: {stubs: {transition: true}}
    })
    mountedWrappers.push(wrapper)
    await flushPromises()

    wrapper.vm.openCreateDialog()
    await nextTick()
    const createInput = document.body.querySelector('#password-memo-create-password')
    const createRevealButton = document.body.querySelector('button[aria-label="按住显示密码"]')
    expect(createInput.type).toBe('password')
    createRevealButton.dispatchEvent(new Event('pointerdown', {bubbles: true}))
    await nextTick()
    expect(createInput.type).toBe('text')
    createRevealButton.dispatchEvent(new Event('pointerup', {bubbles: true}))
    await nextTick()
    expect(createInput.type).toBe('password')

    wrapper.vm.closeEditDialog()
    await wrapper.vm.openDetailDialog({id: 7})
    wrapper.vm.openUpdatePasswordDialog()
    await nextTick()
    const updateInput = document.body.querySelector('#password-memo-update-password')
    const updateRevealButton = document.body.querySelector('button[aria-label="按住显示新密码"]')
    updateRevealButton.dispatchEvent(new Event('pointerdown', {bubbles: true}))
    await nextTick()
    expect(updateInput.type).toBe('text')
    updateRevealButton.dispatchEvent(new Event('pointerleave', {bubbles: true}))
    await nextTick()
    expect(updateInput.type).toBe('password')
  })

  it('安全验证期间锁定关闭，并在验证失败后保留详情与错误提示', async () => {
    const deferred = createDeferred()
    verifyPasswordMemoAccess.mockReturnValue(deferred.promise)
    const wrapper = mount(PasswordMemo, {
      attachTo: document.body,
      global: {stubs: {transition: true}}
    })
    mountedWrappers.push(wrapper)
    await flushPromises()

    await wrapper.vm.openDetailDialog({id: 7})
    await nextTick()
    await nextTick()

    const panel = document.body.querySelector('.mac-dialog-panel.password-memo-verify-dialog')
    expect(panel).not.toBeNull()
    const passwordInput = panel.querySelector('input[autocomplete="current-password"]')
    const verifyButton = panel.querySelector('button[form="password-memo-verify-form"]')
    passwordInput.value = 'wrong-password'
    passwordInput.dispatchEvent(new Event('input', {bubbles: true}))
    await nextTick()
    verifyButton.click()
    await nextTick()

    expect(panel.querySelector('.mac-window-dot.close').disabled).toBe(true)
    expect(panel.querySelector('.mac-window-dot.minimize').disabled).toBe(true)
    expect(verifyButton.disabled).toBe(true)
    panel.querySelector('.mac-window-dot.close').click()
    expect(document.body.querySelector('.mac-dialog-panel.password-memo-verify-dialog')).not.toBeNull()

    deferred.reject({response: {data: {message: '当前用户密码错误'}}})
    await flushPromises()
    await nextTick()

    expect(verifyPasswordMemoAccess).toHaveBeenCalledWith(7, {encryptedLoginPassword: 'encrypted:wrong-password'})
    expect(panel.textContent).toContain('当前用户密码错误')
    expect(panel.querySelector('.mac-window-dot.close').disabled).toBe(false)
    expect(document.body.querySelector('.mac-dialog-panel.password-memo-verify-dialog')).not.toBeNull()
    expect(passwordInput.value).toBe('')
  })

  it('校验成功后自动复制密码且页面仅保留首字符掩码', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', {...navigator, clipboard: {writeText}})
    verifyPasswordMemoAccess.mockResolvedValue(buildApiResponse({
      password: 'gnome-secret',
      maskedPassword: 'g**********'
    }))
    const wrapper = mount(PasswordMemo, {
      attachTo: document.body,
      global: {stubs: {transition: true}}
    })
    mountedWrappers.push(wrapper)
    await flushPromises()

    await wrapper.vm.openDetailDialog({id: 7})
    await nextTick()
    const panel = document.body.querySelector('.mac-dialog-panel.password-memo-verify-dialog')
    const passwordInput = panel.querySelector('input[autocomplete="current-password"]')
    passwordInput.value = 'login-password'
    passwordInput.dispatchEvent(new Event('input', {bubbles: true}))
    panel.querySelector('button[form="password-memo-verify-form"]').click()
    await flushPromises()

    expect(writeText).toHaveBeenCalledWith('gnome-secret')
    expect(panel.textContent).toContain('g**********')
    expect(panel.textContent).toContain('账号密码已自动复制到剪贴板')
    expect([...panel.querySelectorAll('button')].some((button) => button.textContent.trim() === '复制密码')).toBe(false)
  })

  it.each(['', '   ', ' secret '])('新增备忘录时原样提交密码', async (password) => {
    const wrapper = mount(PasswordMemo, {
      attachTo: document.body,
      global: {stubs: {transition: true}}
    })
    mountedWrappers.push(wrapper)
    await flushPromises()
    wrapper.vm.openCreateDialog()
    Object.assign(wrapper.vm.form, {siteName: '示例站点', siteUrl: 'https://example.test', username: 'test-user', password})
    await nextTick()
    expect(document.body.querySelector('#password-memo-create-password').required).toBe(false)
    await wrapper.vm.submitEditDialog()

    expect(createPasswordMemo).toHaveBeenCalledWith(expect.objectContaining({password}))
  })

  it.each(['', '   '])('首页快速新增原样提交可选密码', async (password) => {
    const wrapper = mount(QuickCreateDialog, {
      props: {
        modelValue: true,
        initialTypeCode: 'PASSWORD_MEMO',
        currentUser: {id: '1'},
        types: resolveQuickCreateTypes(['APP_PASSWORD_MEMO'])
      },
      global: {stubs: {MacDialog: {template: '<div><slot/><slot name="footer"/></div>'}}}
    })
    mountedWrappers.push(wrapper)
    await flushPromises()
    await wrapper.get('.field-siteName input').setValue('示例站点')
    await wrapper.get('.field-siteUrl input').setValue('https://example.test')
    await wrapper.get('.field-username input').setValue('test-user')
    const input = wrapper.get('.field-password input')
    expect(input.element.required).toBe(false)
    await input.setValue(password)
    await wrapper.get('#quick-create-form').trigger('submit')
    await flushPromises()

    expect(createPasswordMemo).toHaveBeenCalledWith(expect.objectContaining({password}))
  })

  it('校验空密码后显示未设置并保留剪贴板', async () => {
    const writeText = vi.fn()
    vi.stubGlobal('navigator', {...navigator, clipboard: {writeText}})
    verifyPasswordMemoAccess.mockResolvedValue(buildApiResponse({password: '', maskedPassword: '未设置'}))
    const wrapper = mount(PasswordMemo, {
      attachTo: document.body,
      global: {stubs: {transition: true}}
    })
    mountedWrappers.push(wrapper)
    await wrapper.vm.openDetailDialog({id: 7})
    wrapper.vm.verifyForm.loginPassword = 'login-password'
    await wrapper.vm.verifyAndRevealPassword()

    const panel = document.body.querySelector('.password-memo-verify-dialog')
    expect(panel.querySelector('.password-value').textContent).toBe('未设置')
    expect(panel.querySelector('.copy-status-badge')).toBeNull()
    expect(panel.textContent).toContain('此账号未设置密码')
    expect(writeText).not.toHaveBeenCalled()
  })

  it.each(['new-secret', '', '   '])('专用更新密码表单原样调用独立接口', async (password) => {
    updatePasswordMemoPassword.mockResolvedValue(buildApiResponse({
      id: 7,
      siteName: 'GitHub',
      siteUrl: 'https://github.com',
      username: 'gnome',
      maskedPassword: '********',
      passwordHistory: [{id: 9, maskedPassword: '********'}]
    }))
    const wrapper = mount(PasswordMemo, {
      attachTo: document.body,
      global: {stubs: {transition: true}}
    })
    mountedWrappers.push(wrapper)
    await flushPromises()
    await wrapper.vm.openDetailDialog({id: 7})
    wrapper.vm.openUpdatePasswordDialog()
    wrapper.vm.passwordUpdateForm.newPassword = password
    wrapper.vm.passwordUpdateForm.confirmPassword = password
    await nextTick()
    expect(document.body.querySelector('#password-memo-update-password').required).toBe(false)
    expect(document.body.querySelector('#password-memo-confirm-password').required).toBe(false)

    await wrapper.vm.submitPasswordUpdate()

    expect(updatePasswordMemoPassword).toHaveBeenCalledWith(7, {newPassword: password})
    expect(wrapper.vm.activeDetail.passwordHistory).toHaveLength(1)
  })

  it.each(['old-secret', '', '   '])('支持手工新增历史密码并在编辑留空时仅更新使用周期', async (password) => {
    const historyResponse = buildApiResponse({
      id: 7,
      siteName: 'GitHub',
      siteUrl: 'https://github.com',
      username: 'gnome',
      passwordHistory: [{
        id: 21,
        maskedPassword: '********',
        usageStartedAt: '2026-01-01 08:00:00',
        usageEndedAt: '2026-02-01 08:00:00'
      }]
    })
    createPasswordMemoHistory.mockResolvedValue(historyResponse)
    updatePasswordMemoHistory.mockResolvedValue(historyResponse)
    const wrapper = mount(PasswordMemo, {
      attachTo: document.body,
      global: {stubs: {transition: true}}
    })
    mountedWrappers.push(wrapper)
    await flushPromises()
    await wrapper.vm.openDetailDialog({id: 7})

    wrapper.vm.openCreateHistoryDialog()
    wrapper.vm.historyForm.password = password
    wrapper.vm.historyForm.usageStartedAt = '2026-01-01T08:00'
    wrapper.vm.historyForm.usageEndedAt = '2026-02-01T08:00'
    await wrapper.vm.submitHistoryForm()

    expect(createPasswordMemoHistory).toHaveBeenCalledWith(7, {
      password,
      usageStartedAt: '2026-01-01T08:00',
      usageEndedAt: '2026-02-01T08:00'
    })

    wrapper.vm.openEditHistoryDialog(wrapper.vm.activeDetail.passwordHistory[0])
    wrapper.vm.historyForm.usageEndedAt = '2026-03-01T08:00'
    await wrapper.vm.submitHistoryForm()

    expect(updatePasswordMemoHistory).toHaveBeenCalledWith(7, 21, {
      password: undefined,
      usageStartedAt: '2026-01-01T08:00',
      usageEndedAt: '2026-03-01T08:00'
    })
  })
})
