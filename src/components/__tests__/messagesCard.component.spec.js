// @vitest-environment happy-dom
import {flushPromises, mount} from '@vue/test-utils'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

const push = vi.fn()
vi.mock('vue-router', () => ({useRouter: () => ({push})}))
vi.mock('@/api/messages', () => ({
  getMessageSummary: vi.fn(),
  consumeMessageStream: vi.fn(() => new Promise(() => {})),
  markAllMessagesRead: vi.fn(),
  listInbox: vi.fn()
}))

import {listInbox} from '@/api/messages'
import {messageState, refreshMessages} from '@/features/messages/state'
import MessagesCard from '../workbench/MessagesCard.vue'

function resetMessageState() {
  Object.assign(messageState, {
    unreadCount: 0,
    recent: [],
    categoryCounts: {},
    loading: false,
    error: '',
    connected: false,
    notice: null,
    revision: 0
  })
}

const wrappers = []
function renderCard() {
  const wrapper = mount(MessagesCard)
  wrappers.push(wrapper)
  return wrapper
}

describe('工作台我的消息卡片', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetMessageState()
  })

  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount())
    resetMessageState()
  })

  it('默认展示未读消息 tab，可切换到全部消息 tab', async () => {
    Object.assign(messageState, {
      unreadCount: 2,
      revision: 1,
      recent: [
        {id: 1, title: '未读一', receivedAt: '2026-12-21T10:00:00', readAt: null},
        {id: 2, title: '已读一', receivedAt: '2026-12-21T09:00:00', readAt: '2026-12-21T09:30:00'},
        {id: 3, title: '未读二', receivedAt: '2026-12-21T08:00:00', readAt: null},
        {id: 4, title: '已读二', receivedAt: '2026-12-21T07:00:00', readAt: '2026-12-21T07:30:00'}
      ]
    })

    const wrapper = renderCard()
    await flushPromises()

    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs).toHaveLength(2)
    expect(tabs[0].text()).toContain('未读消息')
    expect(tabs[0].text()).toContain('2')
    expect(tabs[0].attributes('aria-selected')).toBe('true')
    expect(tabs[1].text()).toContain('全部消息')
    expect(tabs[1].attributes('aria-selected')).toBe('false')

    expect(wrapper.findAll('.wb-message-row strong').map(node => node.text())).toEqual(['未读一', '未读二'])
    expect(listInbox).not.toHaveBeenCalled()

    await tabs[1].trigger('click')
    expect(tabs[0].attributes('aria-selected')).toBe('false')
    expect(tabs[1].attributes('aria-selected')).toBe('true')
    expect(wrapper.findAll('.wb-message-row strong').map(node => node.text())).toEqual(['未读一', '已读一', '未读二'])
  })

  it('没有未读消息时默认 tab 展示暂无未读消息，切到全部消息仍可查看已读消息', async () => {
    Object.assign(messageState, {
      unreadCount: 0,
      revision: 1,
      recent: [
        {id: 10, title: '历史已读消息', receivedAt: '2026-12-21T08:00:00', readAt: '2026-12-21T08:05:00'}
      ]
    })

    const wrapper = renderCard()
    await flushPromises()

    expect(wrapper.find('.wb-message-tab-badge').exists()).toBe(false)
    expect(wrapper.text()).toContain('暂无未读消息')
    expect(wrapper.findAll('.wb-message-row')).toHaveLength(0)

    await wrapper.findAll('[role="tab"]')[1].trigger('click')
    expect(wrapper.findAll('.wb-message-row strong').map(node => node.text())).toEqual(['历史已读消息'])
  })

  it('未读消息落在最近摘要之外时自动补查未读收件箱', async () => {
    listInbox.mockResolvedValue({
      list: [{id: 99, title: '较早的未读消息', receivedAt: '2026-12-20T08:00:00', readAt: null}],
      total: 1
    })
    Object.assign(messageState, {
      unreadCount: 1,
      revision: 1,
      recent: [
        {id: 1, title: '最新已读', receivedAt: '2026-12-21T10:00:00', readAt: '2026-12-21T10:05:00'}
      ]
    })

    const wrapper = renderCard()
    await flushPromises()

    expect(listInbox).toHaveBeenCalledWith({pageNo: 1, pageSize: 3, unread: true})
    expect(wrapper.findAll('.wb-message-row strong').map(node => node.text())).toEqual(['较早的未读消息'])
  })

  it('点击消息行与查看全部消息跳转到对应页面', async () => {
    Object.assign(messageState, {
      unreadCount: 1,
      revision: 1,
      recent: [{id: 42, title: '系统通知', receivedAt: '2026-12-21T10:00:00', readAt: null}]
    })

    const wrapper = renderCard()
    await flushPromises()

    await wrapper.get('.wb-message-row').trigger('click')
    expect(push).toHaveBeenCalledWith({path: '/messages', query: {message: '42'}})

    await wrapper.get('.wb-card-footer button').trigger('click')
    expect(push).toHaveBeenCalledWith('/messages')
  })
})
