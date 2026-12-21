// @vitest-environment happy-dom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'
import {defineComponent, h} from 'vue'
import {createMemoryHistory, createRouter, RouterView} from 'vue-router'
vi.mock('../../api/messages', () => ({getMessageSummary: vi.fn(), consumeMessageStream: vi.fn(() => new Promise(() => {})), markAllMessagesRead: vi.fn()}))
import {consumeMessageStream, getMessageSummary} from '../../api/messages'
import {messageState, stopMessageSession} from '../../features/messages/state'
import {inlineMessageHostCount, useMessageSession} from '../../features/messages/useMessageSession'
import MessageHost from '../MessageHost.vue'

const Page = defineComponent({
  props: {inline: Boolean},
  setup: (props) => () => h('div', [h(MessageHost, {inline: props.inline})])
})
const Root = defineComponent({
  setup() {
    useMessageSession()
    return () => h(RouterView)
  }
})

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {path: '/home', component: Page, props: {inline: true}},
      {path: '/messages', component: Page, props: {inline: false}}
    ]
  })
}

describe('消息会话生命周期', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    localStorage.setItem('token', 'alice-token')
    localStorage.setItem('user', JSON.stringify({id: 1, username: 'alice'}))
    getMessageSummary.mockResolvedValue({unreadCount: 1, recent: [{id: 1, messageId: 1, title: '第一条', source: 'PERMISSION', readAt: null}], categoryCounts: {}, permissionRevision: '0'})
  })
  afterEach(() => { stopMessageSession(); localStorage.clear() })

  it('从子页面进入首页时，旧 MessageHost 卸载不会终止会话', async () => {
    const router = createTestRouter()
    await router.push('/messages')
    await router.isReady()
    const wrapper = mount(Root, {global: {plugins: [router]}})
    await flushPromises()
    expect(messageState.unreadCount).toBe(1)
    expect(consumeMessageStream).toHaveBeenCalledTimes(1)
    const signal = consumeMessageStream.mock.calls[0][0].signal

    await router.push('/home')
    await flushPromises()
    expect(messageState.unreadCount).toBe(1)
    expect(signal.aborted).toBe(false)
    expect(consumeMessageStream).toHaveBeenCalledTimes(1)

    wrapper.unmount()
    expect(messageState.unreadCount).toBe(0)
    expect(signal.aborted).toBe(true)
  })

  it('切换账号时旧会话被新 Token 的会话替换', async () => {
    const router = createTestRouter()
    await router.push('/messages')
    await router.isReady()
    const wrapper = mount(Root, {global: {plugins: [router]}})
    await flushPromises()
    const firstSignal = consumeMessageStream.mock.calls[0][0].signal

    localStorage.setItem('token', 'bob-token')
    window.dispatchEvent(new Event('gak:auth-changed'))
    await flushPromises()
    expect(firstSignal.aborted).toBe(true)
    expect(consumeMessageStream).toHaveBeenCalledTimes(2)
    expect(consumeMessageStream.mock.calls[1][0].token).toBe('bob-token')
    wrapper.unmount()
  })

  it('挂载内联 MessageHost 时自动计数以隐藏全局悬浮铃铛，卸载后归零', async () => {
    const router = createTestRouter()
    await router.push('/home')
    await router.isReady()
    expect(inlineMessageHostCount.value).toBe(0)

    const wrapper = mount(Root, {global: {plugins: [router]}})
    await flushPromises()
    expect(inlineMessageHostCount.value).toBe(1)

    await router.push('/messages')
    await flushPromises()
    expect(inlineMessageHostCount.value).toBe(0)

    wrapper.unmount()
    expect(inlineMessageHostCount.value).toBe(0)
  })
})
