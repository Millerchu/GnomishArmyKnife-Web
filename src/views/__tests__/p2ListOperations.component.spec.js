// @vitest-environment happy-dom
import {flushPromises, mount} from '@vue/test-utils'
import {afterEach, expect, it, vi} from 'vitest'
import SoftwareRepo from '../SoftwareRepo.vue'
import UserManagement from '../UserManagement.vue'
import {getSoftwareRepoSummary, listSoftwarePackages} from '@/api/softwareRepo'
import {listSystemUsers, updateSystemUserStatus} from '@/api/systemUser'
import {alertDialog, confirmDialog} from '@/components/systemDialog'

vi.mock('vue-router', () => ({useRouter: () => ({push: vi.fn()})}))
vi.mock('@/components/systemDialog', () => ({alertDialog: vi.fn(), confirmDialog: vi.fn()}))
vi.mock('@/api/softwareRepo', () => ({
  createSoftwarePackage: vi.fn(), createSoftwareVersion: vi.fn(), deleteSoftwarePackage: vi.fn(),
  deleteSoftwareVersion: vi.fn(), getSoftwareRepoSummary: vi.fn(), listSoftwarePackages: vi.fn(),
  updateSoftwarePackage: vi.fn(), updateSoftwareVersion: vi.fn(), uploadSoftwarePackageFile: vi.fn()
}))
vi.mock('@/api/systemUser', () => ({
  createSystemUser: vi.fn(), deleteSystemUser: vi.fn(), listSystemUsers: vi.fn(),
  resetSystemUserPassword: vi.fn(), updateSystemUser: vi.fn(), updateSystemUserStatus: vi.fn()
}))

const ok = data => ({data: {code: '0', data}})
const wrappers = []
function mountPage(component) {
  const wrapper = mount(component, {global: {stubs: {AppPageHeader: true, MacDialog: true}}})
  wrappers.push(wrapper)
  return wrapper
}
afterEach(() => {
  wrappers.splice(0).forEach(wrapper => wrapper.unmount())
  vi.resetAllMocks()
})

it('软件仓库使用未筛选的分类统计，筛选结果不改变分类选项', async () => {
  const packageItem = {id: '1', softwareName: '示例软件', categoryName: '开发工具'}
  listSoftwarePackages.mockResolvedValue(ok({list: [packageItem], total: 1}))
  getSoftwareRepoSummary
    .mockResolvedValueOnce(ok({categoryStats: [{categoryName: '开发工具'}, {categoryName: '数据库工具'}]}))
    .mockResolvedValueOnce(ok({categoryStats: [{categoryName: '开发工具'}]}))
  const wrapper = mountPage(SoftwareRepo)
  await flushPromises()
  const categories = ['开发工具', '数据库工具']
  expect(wrapper.vm.categoryOptions).toEqual(categories)

  wrapper.vm.query.categoryName = '开发工具'
  wrapper.vm.handleSearch()
  await flushPromises()

  expect(getSoftwareRepoSummary).toHaveBeenLastCalledWith(expect.objectContaining({categoryName: '开发工具'}))
  expect(wrapper.vm.categoryOptions).toEqual(categories)
})

it('批量用户操作等待所有写请求结束，再回读并提示部分失败', async () => {
  listSystemUsers.mockResolvedValue(ok({list: [
    {id: '1', username: 'first'}, {id: '2', username: 'second'}
  ], total: 2}))
  confirmDialog.mockResolvedValue(true)
  let completeLastUser
  const lastUser = new Promise(resolve => { completeLastUser = resolve })
  updateSystemUserStatus
    .mockRejectedValueOnce({response: {data: {message: '用户状态已变更，请刷新'}}})
    .mockReturnValueOnce(lastUser)
  const wrapper = mountPage(UserManagement)
  await flushPromises()
  wrapper.vm.toggleAll(true)

  const request = wrapper.vm.batchUpdateStatus('DISABLED')
  await flushPromises()
  expect(updateSystemUserStatus).toHaveBeenCalledTimes(2)
  expect(listSystemUsers).toHaveBeenCalledTimes(1)

  completeLastUser(ok(null))
  await request
  expect(listSystemUsers).toHaveBeenCalledTimes(2)
  expect(alertDialog).toHaveBeenLastCalledWith('有 1 个用户操作失败：用户状态已变更，请刷新')
})

it('用户列表行与移动卡片双击打开对应用户，行内复选框和按钮双击不打开表单', async () => {
  listSystemUsers.mockResolvedValue(ok({list: [
    {id: '9223372036854775806', username: 'first', displayName: '第一位'},
    {id: '9223372036854775807', username: 'second', displayName: '第二位'}
  ], total: 2}))
  const wrapper = mountPage(UserManagement)
  await flushPromises()

  const row = wrapper.get('tbody tr')
  await row.get('input').trigger('dblclick')
  await row.get('button').trigger('dblclick')
  await wrapper.get('.mobile-user-card .mobile-check span').trigger('dblclick')
  expect(wrapper.vm.showEditDialog).toBe(false)

  await row.get('td:nth-child(2)').trigger('dblclick')
  expect(wrapper.vm.showEditDialog).toBe(true)
  expect(wrapper.vm.editForm.id).toBe('9223372036854775806')
  wrapper.vm.closeEditDialog()

  await wrapper.findAll('.mobile-user-card')[1].get('.mobile-card-grid strong').trigger('dblclick')
  expect(wrapper.vm.showEditDialog).toBe(true)
  expect(wrapper.vm.editForm.id).toBe('9223372036854775807')
})

it('软件版本行双击只打开版本详情，软件行仍可单独打开软件资料', async () => {
  listSoftwarePackages.mockResolvedValue(ok({list: [
    {id: '1', softwareName: '示例软件', categoryName: '开发工具', versions: [
      {id: '2', versionName: '2.0', changelog: '版本更新说明'}
    ]}
  ], total: 1}))
  getSoftwareRepoSummary.mockResolvedValue(ok({}))
  const wrapper = mountPage(SoftwareRepo)
  await flushPromises()

  await wrapper.get('.software-actions button').trigger('click')
  await wrapper.get('.version-table tbody button').trigger('dblclick')
  expect(wrapper.vm.versionDetails).toBeNull()
  expect(wrapper.vm.showSoftwareDialog).toBe(false)

  await wrapper.get('.version-table tbody td').trigger('dblclick')
  expect(wrapper.vm.versionDetails.fields).toContainEqual(['版本', '2.0'])
  expect(wrapper.vm.showSoftwareDialog).toBe(false)

  await wrapper.get('.software-title').trigger('dblclick')
  expect(wrapper.vm.showSoftwareDialog).toBe(true)
})
