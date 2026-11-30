// @vitest-environment happy-dom
import {mount} from '@vue/test-utils'
import {expect, it} from 'vitest'
import SystemAppIcon from '@/components/SystemAppIcon.vue'

it('上传图标使用鉴权组件并保留 URL 中的完整附件 ID', async () => {
  const app = {name: '示例应用', iconType: 'UPLOAD', iconUrl: '/api/attachments/90071992547409931/content'}
  const wrapper = mount(SystemAppIcon, {
    props: {app}, global: {stubs: {AuthenticatedImage: true, AppIconImage: true}}
  })
  expect(wrapper.getComponent({name: 'AuthenticatedImage'}).props('attachmentId')).toBe('90071992547409931')
  await wrapper.setProps({app: {...app, iconAttachmentId: '90071992547409932'}})
  expect(wrapper.getComponent({name: 'AuthenticatedImage'}).props('attachmentId')).toBe('90071992547409932')
  await wrapper.setProps({app: {...app, iconType: 'URL', iconUrl: '/app-icons/example.svg'}})
  expect(wrapper.getComponent({name: 'AppIconImage'}).props('src')).toBe('/app-icons/example.svg')
  wrapper.unmount()
})
