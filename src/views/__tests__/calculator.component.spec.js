// @vitest-environment happy-dom
import {mount} from '@vue/test-utils'
import {nextTick} from 'vue'
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {writeAuthState} from '@/utils/authStorage'
import Calculator from '../Calculator.vue'

vi.mock('vue-router', () => ({useRouter: () => ({push: vi.fn()})}))

const firstAccount = '9223372036854775807'
let wrapper

function key(key, options = {}, target = document.body) {
  const event = new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true, ...options})
  target.dispatchEvent(event)
  return event
}

function button(label) {
  return wrapper.findAll('.key-btn').find(button => button.get('.key-label').text() === label)
}

beforeEach(() => {
  localStorage.clear()
  writeAuthState(localStorage, {token: 'first-account', user: {id: firstAccount}})
  localStorage.setItem('calculator_history', '[{"rawExpression":"456","result":"456"}]')
  wrapper = mount(Calculator, {attachTo: document.body, global: {stubs: {AppPageHeader: true}}})
})

afterEach(() => {
  wrapper.unmount()
  document.body.innerHTML = ''
})

it('修饰键与全局命令面板继续获得键盘事件，计算器保留普通数字键', async () => {
  const commandInput = document.createElement('input')
  document.body.appendChild(commandInput)
  expect(key('1', {ctrlKey: true}).defaultPrevented).toBe(false)
  expect(key('2', {metaKey: true}).defaultPrevented).toBe(false)
  expect(key('3', {}, commandInput).defaultPrevented).toBe(false)
  expect(key('Escape', {}, commandInput).defaultPrevented).toBe(false)
  expect(key('Enter', {}, button('4').element).defaultPrevented).toBe(false)
  expect(key('4').defaultPrevented).toBe(true)
  await nextTick()
  expect(wrapper.get('.expression-text').text()).toBe('4')
})

it('变号作用于当前操作数，连按可还原', async () => {
  for (const value of '1+2') key(value)
  await button('+/-').trigger('click')
  expect(wrapper.get('.preview-text').text()).toBe('= -1')
  await button('+/-').trigger('click')
  expect(wrapper.get('.preview-text').text()).toBe('= 3')
})

it('角度与弧度模式拒绝正切奇点，且不写历史', async () => {
  await button('tan').trigger('click')
  for (const value of '270)') key(value)
  key('Enter')
  await nextTick()
  expect(wrapper.get('.preview-text').text()).toContain('无定义')
  expect(wrapper.find('.history-item').exists()).toBe(false)

  key('Escape')
  await wrapper.get('.mode-btn').trigger('click')
  await button('tan').trigger('click')
  await button('π').trigger('click')
  for (const value of '/2)') key(value)
  key('Enter')
  await nextTick()
  expect(wrapper.get('.preview-text').text()).toContain('无定义')
  expect(wrapper.find('.history-item').exists()).toBe(false)
})

it('计算历史在账号之间隔离，切回可读取，删除只影响该账号', async () => {
  expect(wrapper.find('.history-item').exists()).toBe(false)
  for (const value of '1+2') key(value)
  key('Enter')
  await nextTick()
  expect(wrapper.get('.history-result').text()).toBe('= 3')
  expect(localStorage.getItem(`calculator_history:${firstAccount}`)).toContain('"result":"3"')

  writeAuthState(localStorage, {token: 'second-account', user: {id: '2'}})
  await nextTick()
  expect(wrapper.find('.history-item').exists()).toBe(false)
  expect(wrapper.get('.expression-text').text()).toBe('0')
  key('4'); key('Enter')
  await nextTick()
  expect(wrapper.get('.history-result').text()).toBe('= 4')

  writeAuthState(localStorage, {token: 'first-account-again', user: {id: firstAccount}})
  await nextTick()
  expect(wrapper.get('.history-result').text()).toBe('= 3')
  await wrapper.get('.history-delete').trigger('click')
  expect(localStorage.getItem(`calculator_history:${firstAccount}`)).toBe('[]')
  expect(localStorage.getItem('calculator_history:2')).toContain('"result":"4"')
})
