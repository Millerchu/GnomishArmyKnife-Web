// @vitest-environment happy-dom
import {flushPromises, mount} from '@vue/test-utils'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import PermissionManagement from '../PermissionManagement.vue'
import {getUserAppPermissions, listPermissionApps, listPermissionUsers, saveUserAppPermissions} from '@/api/permission'

vi.mock('vue-router', () => ({useRouter: () => ({push: vi.fn()})}))
vi.mock('@/api/permission', () => ({
  getUserAppPermissions: vi.fn(),
  listPermissionApps: vi.fn(),
  listPermissionUsers: vi.fn(),
  saveUserAppPermissions: vi.fn()
}))

const ok = data => ({data: {code: '0', data}})
const permissions = (...accessibleFeatureCodes) => ok({accessibleFeatureCodes})
let wrapper

beforeEach(() => {
  listPermissionUsers.mockResolvedValue(ok({list: [
    {id: 'A', username: 'user-a', displayName: '用户 A'},
    {id: 'B', username: 'user-b', displayName: '用户 B'}
  ], total: 2}))
  listPermissionApps.mockResolvedValue(ok([
    {featureCode: 'APP_A', name: '应用 A'},
    {featureCode: 'APP_B', name: '应用 B'}
  ]))
  getUserAppPermissions.mockResolvedValue(permissions('APP_A'))
  saveUserAppPermissions.mockResolvedValue(ok(null))
})

afterEach(() => {
  wrapper?.unmount()
  localStorage.clear()
  vi.resetAllMocks()
})

async function mountPage() {
  wrapper = mount(PermissionManagement, {global: {stubs: {AppPageHeader: true, AppIconImage: true}}})
  await flushPromises()
}

const saveButton = () => wrapper.get('.grant-actions .action-btn')

describe('权限管理切换用户', () => {
  it('成功保存当前管理员的权限才通知入口刷新', async () => {
    localStorage.setItem('token', 'local-test-token')
    localStorage.setItem('user', JSON.stringify({id: 'A'}))
    const dispatcher = vi.spyOn(window, 'dispatchEvent')
    try {
      await mountPage()
      await saveButton().trigger('click')
      await flushPromises()
      expect(dispatcher.mock.calls.filter(([event]) => event.type === 'gak:permissions-changed')).toHaveLength(1)
      await wrapper.findAll('.user-card')[1].trigger('click')
      await flushPromises()
      await saveButton().trigger('click')
      await flushPromises()
      expect(dispatcher.mock.calls.filter(([event]) => event.type === 'gak:permissions-changed')).toHaveLength(1)
    } finally {
      dispatcher.mockRestore()
    }
  })

  it('B 已加载后才收到的 A 授权不会覆盖 B 或被保存到 B', async () => {
    const older = Promise.withResolvers()
    const latest = Promise.withResolvers()
    await mountPage()
    getUserAppPermissions.mockReturnValueOnce(older.promise).mockReturnValueOnce(latest.promise)
    const [userA, userB] = wrapper.findAll('.user-card')
    await userA.trigger('click')
    await userB.trigger('click')
    expect(saveButton().element.disabled).toBe(true)

    latest.resolve(permissions('APP_B'))
    await flushPromises()
    older.resolve(permissions('APP_A'))
    await flushPromises()

    expect(wrapper.get('.selected-user-name').text()).toBe('用户 B')
    expect(wrapper.get('.app-card.granted').text()).toContain('应用 B')
    await saveButton().trigger('click')
    expect(saveUserAppPermissions).toHaveBeenCalledExactlyOnceWith('B', expect.objectContaining({
      grantedFeatureCodes: ['APP_B'], grantedAppCodes: ['APP_B']
    }))
  })

  it('A 的迟到错误不能解除 B 的加载状态，B 读取失败时禁止覆盖保存', async () => {
    const older = Promise.withResolvers()
    const latest = Promise.withResolvers()
    await mountPage()
    getUserAppPermissions.mockReturnValueOnce(older.promise).mockReturnValueOnce(latest.promise)
    const [userA, userB] = wrapper.findAll('.user-card')
    await userA.trigger('click')
    await userB.trigger('click')

    older.reject(new Error('A 读取失败'))
    await flushPromises()
    expect(wrapper.text()).not.toContain('A 读取失败')
    expect(saveButton().element.disabled).toBe(true)
    expect(wrapper.text()).toContain('正在读取授权信息')

    latest.resolve({data: {code: '403', message: 'B 暂不可读', data: null}})
    await flushPromises()
    expect(wrapper.text()).toContain('B 暂不可读')
    expect(saveButton().element.disabled).toBe(true)
    await saveButton().trigger('click')
    expect(saveUserAppPermissions).not.toHaveBeenCalled()
  })
})
