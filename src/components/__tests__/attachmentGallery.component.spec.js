// @vitest-environment happy-dom

import {flushPromises, mount} from '@vue/test-utils'
import {afterEach, describe, expect, it, vi} from 'vitest'
import AttachmentGallery from '../AttachmentGallery.vue'
import request from '@/api/request'
import {discardPendingAttachments} from '@/api/attachment'
import {downloadBlob} from '@/utils/downloadBlob'

vi.mock('@/api/request', () => ({default: {get: vi.fn(), delete: vi.fn()}}))

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('attachment lifecycle and preview', () => {
  it('在页面内切换原图预览，下载不可预览文件失败时提示原因', async () => {
    request.get.mockRejectedValueOnce(new Error('network failure'))
    const wrapper = mount(AttachmentGallery, {
      props: {attachments: [
        {id: 'image', contentType: 'image/png', originalFileName: '截图.png'},
        {id: 'pdf', contentType: 'application/pdf', originalFileName: '附件.pdf'}
      ]},
      global: {stubs: {
        AuthenticatedImage: {
          props: ['attachmentId', 'thumbnail'],
          template: '<span :data-id="attachmentId" :data-thumbnail="thumbnail" />'
        }
      }}
    })
    await wrapper.get('button[aria-pressed="false"]').trigger('click')
    const preview = wrapper.get('[aria-label="原图预览"]')
    expect(preview.get('[data-id="image"]').attributes('data-thumbnail')).toBe('false')
    expect(wrapper.get('button[aria-pressed="true"]').exists()).toBe(true)
    await preview.get('button').trigger('click')
    expect(wrapper.find('[aria-label="原图预览"]').exists()).toBe(false)

    await wrapper.findAll('.attachment-gallery > button')[1].trigger('click')
    await flushPromises()
    expect(request.get).toHaveBeenCalledWith('/attachments/pdf/content', expect.objectContaining({responseType: 'blob'}))
    expect(wrapper.get('[role="alert"]').text()).toBe('附件下载失败，请稍后重试')
    wrapper.unmount()
  })

  it('触发下载时保留对象地址 10 秒，再释放地址', () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:report')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      expect(this.isConnected).toBe(true)
      expect(this.download).toBe('检查报告.pdf')
    })
    vi.useFakeTimers()
    const blob = new Blob(['report'])

    downloadBlob(blob, '检查报告.pdf')

    expect(create).toHaveBeenCalledWith(blob)
    expect(click).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(9999)
    expect(revoke).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(revoke).toHaveBeenCalledWith('blob:report')
    expect(document.querySelector('a[download="检查报告.pdf"]')).toBeNull()
  })

  it('仅删除未绑定的草稿附件，并允许删除失败时由后端兜底', async () => {
    request.delete.mockRejectedValueOnce(new Error('delete failed'))
    const results = await discardPendingAttachments([
      {id: 'existing'},
      {id: '90071992547409925', _pending: true},
      {_pending: true}
    ])

    expect(request.delete).toHaveBeenCalledExactlyOnceWith('/attachments/90071992547409925')
    expect(results).toEqual([expect.objectContaining({status: 'rejected'})])
  })
})
