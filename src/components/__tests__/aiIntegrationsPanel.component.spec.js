// @vitest-environment happy-dom
import {beforeEach, expect, it, vi} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'
import AiIntegrationsPanel from '../ai-subscriptions/AiIntegrationsPanel.vue'

vi.mock('@/api/aiIntegrations', () => ({listBudgets: vi.fn(), saveBudget: vi.fn(), getBillLink: vi.fn(), billCandidates: vi.fn(), linkPayment: vi.fn(), unlinkPayment: vi.fn()}))
import {getBillLink, billCandidates, unlinkPayment} from '@/api/aiIntegrations'

const ok = data => ({data: {code: '0', data}})
const payments = [{id: 7, paymentDate: '2026-11-12', type: 'SUBSCRIPTION', amount: '20', currency: 'CNY'}, {id: 8, paymentDate: '2026-11-13', type: 'TOPUP', amount: '5', currency: 'USD'}]
beforeEach(() => {
  vi.clearAllMocks()
  getBillLink.mockResolvedValue(ok(null))
  billCandidates.mockResolvedValue(ok([]))
})

it('默认折叠，不读取账单关联', () => {
  const wrapper = mount(AiIntegrationsPanel, {props: {section: 'bills', payments}})
  expect(wrapper.find('details').attributes('open')).toBeUndefined()
  expect(wrapper.find('select').exists()).toBe(false)
  expect(getBillLink).not.toHaveBeenCalled()
})

it('携带定位支付时自动展开并选中该支付，读取已有账单关联', async () => {
  getBillLink.mockResolvedValue(ok({billId: '31', currency: 'CNY', amount: 20, billDate: '2026-11-12', generated: true, available: true}))
  const wrapper = mount(AiIntegrationsPanel, {props: {section: 'bills', payments, focusPaymentId: '7'}})
  await flushPromises()
  expect(wrapper.find('details').attributes('open')).toBeDefined()
  expect(wrapper.find('select').element.value).toBe('7')
  expect(getBillLink).toHaveBeenCalledWith('7')
  expect(wrapper.text()).toContain('已关联账单 #31')
  unlinkPayment.mockResolvedValue(ok(null))
  await wrapper.findAll('button').find(button => button.text() === '解除关联').trigger('click'); await flushPromises()
  expect(unlinkPayment).toHaveBeenCalledWith('7')
})

it('未加载完成或读取失败时不展示关联操作', async () => {
  getBillLink.mockRejectedValue(new Error('无权限'))
  const wrapper = mount(AiIntegrationsPanel, {props: {section: 'bills', payments, focusPaymentId: '8'}})
  await flushPromises()
  expect(wrapper.find('[role="alert"]').text()).toContain('无权限')
  expect(wrapper.findAll('button').map(button => button.text()).filter(text => text !== '重新读取')).toEqual([])
})
