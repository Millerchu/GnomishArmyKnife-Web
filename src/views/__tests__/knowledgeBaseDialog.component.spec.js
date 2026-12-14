// @vitest-environment happy-dom

import {flushPromises, mount} from '@vue/test-utils'
import {nextTick} from 'vue'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import KnowledgeBase from '../KnowledgeBase.vue'
import {discardPendingAttachments, uploadAttachment} from '@/api/attachment'
import {
  createKnowledgeEntry,
  getKnowledgeEntryDetail,
  getKnowledgeHighlights,
  listKnowledgeEntries,
  publishKnowledgeEntry
} from '@/api/knowledgeBase'

const mountedWrappers = []
const navigation = vi.hoisted(() => ({currentRoute: {value: {query: {}}}}))
const pendingEntry = {
  id: 18,
  ownerUserId: 7,
  title: '待审核经验',
  category: '工作',
  scenario: '测试',
  summary: '审核弹窗状态测试',
  content: '完整内容',
  status: 'PENDING'
}

function createMemoryStorage() {
  const storedValues = new Map()
  return {
    clear: () => storedValues.clear(),
    getItem: (key) => storedValues.has(key) ? storedValues.get(key) : null,
    removeItem: (key) => storedValues.delete(key),
    setItem: (key, value) => storedValues.set(key, String(value))
  }
}

vi.mock('vue-router', () => ({
  useRouter: () => ({...navigation, push: vi.fn()})
}))

vi.mock('@/api/attachment', () => ({
  discardPendingAttachments: vi.fn(),
  getAttachmentBlob: vi.fn(),
  uploadAttachment: vi.fn()
}))

vi.mock('@/api/knowledgeBase', () => ({
  createKnowledgeEntry: vi.fn(),
  deleteKnowledgeEntry: vi.fn(),
  getKnowledgeEntryDetail: vi.fn(),
  getKnowledgeHighlights: vi.fn(),
  listKnowledgeEntries: vi.fn(),
  publishKnowledgeEntry: vi.fn(),
  rejectKnowledgeEntry: vi.fn(),
  updateKnowledgeEntry: vi.fn()
}))

function buildApiResponse(payload) {
  return {data: {code: '0', message: 'success', data: payload}}
}

async function openPendingDetail() {
  const wrapper = mount(KnowledgeBase, {
    attachTo: document.body,
    global: {stubs: {transition: true}}
  })
  mountedWrappers.push(wrapper)
  await flushPromises()
  await wrapper.vm.openDetailDialog(pendingEntry)
  await nextTick()
  return wrapper
}

beforeEach(() => {
  vi.resetAllMocks()
  navigation.currentRoute.value.query = {}
  vi.stubGlobal('localStorage', createMemoryStorage())
  localStorage.setItem('user', JSON.stringify({id: 1, username: 'admin', roleCode: 'ADMIN'}))
  listKnowledgeEntries.mockResolvedValue(buildApiResponse({list: [], total: 0}))
  getKnowledgeHighlights.mockResolvedValue(buildApiResponse([]))
  getKnowledgeEntryDetail.mockResolvedValue(buildApiResponse(pendingEntry))
})

afterEach(() => {
  while (mountedWrappers.length > 0) {
    mountedWrappers.pop().unmount()
  }
  document.body.innerHTML = ''
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('KnowledgeBase MacDialog review flow', () => {
  it('首页条目带记录 ID 进入时直接读取对应详情，无需出现在当前列表中', async () => {
    const id = '9223372036854775806'
    navigation.currentRoute.value.query = {recordId: id}
    getKnowledgeEntryDetail.mockResolvedValue(buildApiResponse({...pendingEntry, id, title: '首页经验'}))
    const wrapper = mount(KnowledgeBase, {
      attachTo: document.body,
      global: {stubs: {transition: true}}
    })
    mountedWrappers.push(wrapper)
    await flushPromises()

    expect(getKnowledgeEntryDetail).toHaveBeenCalledWith(id)
    expect(document.querySelector('.knowledge-entry-detail-dialog').textContent).toContain('首页经验')
  })

  it('异步载入待审核详情后未修改可直接关闭', async () => {
    const wrapper = await openPendingDetail()
    document.querySelector('.knowledge-entry-detail-dialog .mac-window-dot.close').click()
    await nextTick()
    expect(wrapper.vm.showDetailDialog).toBe(false)
    expect(document.querySelector('.mac-dialog-confirm-card')).toBeNull()
  })

  it('审核备注修改后提醒，恢复原文后不提醒', async () => {
    const wrapper = await openPendingDetail()
    wrapper.vm.reviewForm.reviewRemark = '请补充说明'
    await nextTick()
    document.querySelector('.knowledge-entry-detail-dialog .mac-window-dot.close').click()
    await nextTick()
    expect(document.querySelector('.mac-dialog-confirm-card')).not.toBeNull()
    document.querySelector('.mac-dialog-confirm-keep').click()
    wrapper.vm.reviewForm.reviewRemark = ''
    await nextTick()
    document.querySelector('.knowledge-entry-detail-dialog .mac-window-dot.close').click()
    await nextTick()
    expect(wrapper.vm.showDetailDialog).toBe(false)
  })

  it('审核成功后关闭详情弹窗并清理当前详情', async () => {
    publishKnowledgeEntry.mockResolvedValue(buildApiResponse({}))
    const wrapper = await openPendingDetail()

    await wrapper.vm.reviewEntry(wrapper.vm.activeDetail, 'publish')
    await flushPromises()
    await nextTick()

    expect(publishKnowledgeEntry).toHaveBeenCalledWith(18, {reviewRemark: ''})
    expect(wrapper.vm.showDetailDialog).toBe(false)
    expect(wrapper.vm.activeDetail).toBeNull()
    expect(document.body.querySelector('.mac-dialog-panel.knowledge-entry-detail-dialog')).toBeNull()
  })

  it('审核失败后保留详情弹窗并解除关闭锁定', async () => {
    publishKnowledgeEntry.mockRejectedValue(new Error('publish failed'))
    const wrapper = await openPendingDetail()

    await wrapper.vm.reviewEntry(wrapper.vm.activeDetail, 'publish')
    await flushPromises()
    await nextTick()

    const panel = document.body.querySelector('.mac-dialog-panel.knowledge-entry-detail-dialog')
    expect(wrapper.vm.showDetailDialog).toBe(true)
    expect(wrapper.vm.activeDetail?.id).toBe(18)
    expect(wrapper.vm.reviewSubmitting).toBe(false)
    expect(panel).not.toBeNull()
    expect(panel.querySelector('.mac-window-dot.close').disabled).toBe(false)
  })

  it('列表快捷审核使用空备注，详情审核仍使用详情自己的备注', async () => {
    const anotherEntry = {...pendingEntry, id: 28, title: '另一条待审核经验'}
    listKnowledgeEntries.mockImplementation(async ({view}) => buildApiResponse({
      list: view === 'pending-review' ? [anotherEntry] : [],
      total: view === 'pending-review' ? 1 : 0
    }))
    publishKnowledgeEntry.mockResolvedValue(buildApiResponse({}))
    const wrapper = await openPendingDetail()
    wrapper.vm.reviewForm.reviewRemark = '只属于详情条目'
    await nextTick()
    document.querySelector('.knowledge-entry-detail-dialog .mac-window-dot.minimize').click()
    await nextTick()

    await wrapper.get('.admin-panel .approve').trigger('click')
    await flushPromises()

    expect(publishKnowledgeEntry).toHaveBeenNthCalledWith(1, 28, {reviewRemark: ''})
    expect(wrapper.vm.reviewForm.reviewRemark).toBe('只属于详情条目')
    document.querySelector('.mac-dialog-minimized').click()
    await nextTick()
    document.querySelector('.knowledge-entry-detail-dialog .review-box .approve').click()
    await flushPromises()
    expect(publishKnowledgeEntry).toHaveBeenNthCalledWith(2, 18, {reviewRemark: '只属于详情条目'})
  })
})

describe('KnowledgeBase pagination', () => {
  it('三个列表独立翻页，审核后回到仍存在的末页', async () => {
    let pendingTotal = 21
    listKnowledgeEntries.mockImplementation(async ({view, pageNo, pageSize}) => {
      const total = view === 'pending-review' ? pendingTotal : pageSize + 1
      return buildApiResponse({
        total,
        list: pageNo > Math.ceil(total / pageSize) ? [] : [{...pendingEntry, title: `${view} page ${pageNo}`}]
      })
    })
    publishKnowledgeEntry.mockImplementation(async () => {
      pendingTotal = 20
      return buildApiResponse({})
    })
    const wrapper = await openPendingDetail()
    wrapper.vm.closeDetailDialog()

    const pages = [
      ['公共经验库分页', 'published', 12],
      ['我的投稿分页', 'my-submissions', 20],
      ['待审核投稿分页', 'pending-review', 20]
    ]
    for (const [label, view, pageSize] of pages) {
      const nav = wrapper.get(`nav[aria-label="${label}"]`)
      expect(nav.findAll('button')[0].element.disabled).toBe(true)
      await nav.findAll('button')[1].trigger('click')
      await flushPromises()
      expect(listKnowledgeEntries).toHaveBeenLastCalledWith({view, pageNo: 2, pageSize})
      expect(nav.text()).toContain('第 2 / 2 页')
      expect(nav.findAll('button')[1].element.disabled).toBe(true)
    }

    await wrapper.get('.admin-panel .approve').trigger('click')
    await flushPromises()
    expect(listKnowledgeEntries.mock.calls.filter(([params]) => params.view === 'pending-review').map(([params]) => params.pageNo))
      .toEqual([1, 2, 2, 1])
    expect(wrapper.find('nav[aria-label="待审核投稿分页"]').exists()).toBe(false)
    expect(wrapper.get('nav[aria-label="我的投稿分页"]').text()).toContain('第 2 / 2 页')
  })
})

describe('KnowledgeBase MacDialog edit flow', () => {
  it('新增保存成功后关闭弹窗并清理表单', async () => {
    createKnowledgeEntry.mockResolvedValue(buildApiResponse({id: 21}))
    const wrapper = await openPendingDetail()
    wrapper.vm.closeDetailDialog()
    wrapper.vm.openCreateDialog()
    Object.assign(wrapper.vm.form, {
      title: '新增经验',
      category: '工作',
      scenario: '集成测试',
      source: '组件测试',
      tagsText: '弹窗,保存',
      summary: '验证成功后关闭',
      content: '保存成功后应清理编辑状态'
    })

    await wrapper.vm.submitEditDialog()
    await flushPromises()
    await nextTick()

    expect(createKnowledgeEntry).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.showEditDialog).toBe(false)
    expect(wrapper.vm.form.title).toBe('')
    expect(document.body.querySelector('.mac-dialog-panel.knowledge-entry-dialog')).toBeNull()
  })

  it('新增保存失败后保留弹窗并解除关闭锁定', async () => {
    createKnowledgeEntry.mockRejectedValue(new Error('create failed'))
    const wrapper = await openPendingDetail()
    wrapper.vm.closeDetailDialog()
    wrapper.vm.openCreateDialog()
    wrapper.vm.form.title = '保留的草稿'

    await wrapper.vm.submitEditDialog()
    await flushPromises()
    await nextTick()

    const panel = document.body.querySelector('.mac-dialog-panel.knowledge-entry-dialog')
    expect(wrapper.vm.showEditDialog).toBe(true)
    expect(wrapper.vm.form.title).toBe('保留的草稿')
    expect(wrapper.vm.submitting).toBe(false)
    expect(panel).not.toBeNull()
    expect(panel.querySelector('.mac-window-dot.close').disabled).toBe(false)
  })

  it('上传时阻止保存和关闭，放弃编辑时清理新上传草稿', async () => {
    let finishUpload
    uploadAttachment.mockReturnValue(new Promise((resolve) => { finishUpload = resolve }))
    const wrapper = await openPendingDetail()
    wrapper.vm.closeDetailDialog()
    wrapper.vm.openEditDialog({id: 18, attachments: [{id: 'attached', originalFileName: '已绑定.txt'}]})
    await nextTick()

    const panel = document.querySelector('.knowledge-entry-dialog')
    const input = panel.querySelector('input[type="file"]')
    Object.defineProperty(input, 'files', {value: [new File(['image'], '新截图.png', {type: 'image/png'})]})
    input.dispatchEvent(new Event('change', {bubbles: true}))
    await nextTick()
    expect(panel.querySelector('.mac-window-dot.close').disabled).toBe(true)
    expect(panel.querySelector('button[type="submit"]').disabled).toBe(true)
    await wrapper.vm.submitEditDialog()
    wrapper.vm.closeEditDialog()
    expect(wrapper.vm.showEditDialog).toBe(true)

    finishUpload(buildApiResponse({id: 'pending', originalFileName: '新截图.png'}))
    await flushPromises()
    expect(panel.querySelector('button[type="submit"]').disabled).toBe(false)
    panel.querySelector('.mac-window-dot.close').click()
    await nextTick()
    document.querySelector('.mac-dialog-confirm-discard').click()
    await nextTick()

    expect(discardPendingAttachments).toHaveBeenLastCalledWith([
      expect.objectContaining({id: 'attached'}),
      expect.objectContaining({id: 'pending', _pending: true})
    ])
    expect(wrapper.vm.showEditDialog).toBe(false)
  })
})
