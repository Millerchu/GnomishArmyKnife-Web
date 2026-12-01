// @vitest-environment happy-dom
import {mount, flushPromises} from '@vue/test-utils'
import {afterEach, expect, it, vi} from 'vitest'
import GlassSelect from '../GlassSelect.vue'
import GrowthRecordEditor from '../GrowthRecordEditor.vue'
import LegacyHealthReportFile from '../LegacyHealthReportFile.vue'
import {downloadAttachment} from '@/api/attachment'

vi.mock('@/api/attachment', () => ({downloadAttachment: vi.fn()}))

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

it('下拉框在触发按钮提供名称，方向键移动焦点，Esc 返回按钮', async () => {
  const wrapper = mount(GlassSelect, {
    attachTo: document.body,
    attrs: {'aria-label': '每页条数'},
    props: {modelValue: 20, options: [{value: 20, label: '20 条'}, {value: 50, label: '50 条'}]}
  })
  const trigger = wrapper.get('.glass-select-trigger')
  expect(trigger.attributes('aria-label')).toBe('每页条数')
  expect(wrapper.attributes('aria-label')).toBeUndefined()

  trigger.element.focus()
  await trigger.trigger('keydown', {key: 'ArrowDown'})
  await flushPromises()
  const options = wrapper.findAll('[role="option"]')
  expect(document.activeElement).toBe(options[0].element)

  await options[0].trigger('keydown', {key: 'ArrowDown'})
  await flushPromises()
  expect(document.activeElement).toBe(options[1].element)
  await options[1].trigger('click')
  expect(wrapper.emitted('update:modelValue')).toEqual([[50]])
  expect(document.activeElement).toBe(trigger.element)

  await trigger.trigger('keydown', {key: 'ArrowUp'})
  await flushPromises()
  wrapper.findAll('[role="option"]')[0].element.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}))
  await wrapper.vm.$nextTick()
  expect(trigger.attributes('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger.element)
  wrapper.unmount()
})

it('成长记录表单跨当地零点时刷新可选上限', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 1, 23, 59, 59))
  const wrapper = mount(GrowthRecordEditor, {
    props: {open: true, kind: 'measurement', form: {}},
    global: {stubs: {MacDialog: {template: '<div><slot /></div>'}}}
  })
  const date = wrapper.get('input[type="date"]')
  expect(date.attributes('max')).toBe('2026-12-01')
  await vi.advanceTimersByTimeAsync(1000)
  expect(date.attributes('max')).toBe('2026-12-02')
  wrapper.unmount()
})

it('历史报告附件按字符串 ID 下载，外部链接只允许 HTTP(S)', async () => {
  const wrapper = mount(LegacyHealthReportFile, {props: {
    url: '/api/attachments/90071992547409993/content',
    name: 'report.pdf',
    label: '查看历史报告'
  }})
  await wrapper.get('button').trigger('click')
  expect(downloadAttachment).toHaveBeenCalledWith({id: '90071992547409993', originalFileName: 'report.pdf'})
  await wrapper.setProps({url: 'javascript:void(0)'})
  expect(wrapper.find('a').exists()).toBe(false)
  await wrapper.setProps({url: 'https://example.com/report.pdf'})
  expect(wrapper.get('a').attributes('href')).toBe('https://example.com/report.pdf')
  wrapper.unmount()
})
