// @vitest-environment happy-dom
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {flushPromises, mount} from '@vue/test-utils'
import PersonalBills from '../PersonalBills.vue'

const nav = vi.hoisted(() => ({push: vi.fn(), replace: vi.fn()}))
vi.mock('vue-router', () => ({useRoute: () => ({query: {}}), useRouter: () => nav}))
vi.mock('@/api/personalBills', () => ({
  listPersonalBills: vi.fn(), listAnnualBudgets: vi.fn(), getPersonalBillSummary: vi.fn(), deletePersonalBill: vi.fn(),
  deleteAnnualBudget: vi.fn(), createPersonalBill: vi.fn(), updatePersonalBill: vi.fn(), createAnnualBudget: vi.fn(), updateAnnualBudget: vi.fn()
}))
vi.mock('@/api/dataDictionary', () => ({listDataDictionaryOptionsByUsage: vi.fn()}))
vi.mock('@/components/systemDialog', () => ({confirmDialog: vi.fn()}))
import * as api from '@/api/personalBills'
import {listDataDictionaryOptionsByUsage} from '@/api/dataDictionary'
import {confirmDialog} from '@/components/systemDialog'

const stubs = {AppPageHeader: true, MacDialog: {template: '<div><slot/><slot name="footer"/></div>'}, BillFundingAccount: true, PersonalBankCardManager: true}
const mountPage = () => mount(PersonalBills, {global: {stubs}})
const ok = data => ({data: {code: '0', data}})
const aiBill = (id, sourceEntry, amount) => ({id, sourceType: 'AI_SUBSCRIPTION', sourceId: '77', sourceEntry, billType: 'EXPENSE', categoryName: 'AI 服务', amount, currency: 'CNY', billDate: '2026-11-12'})
let bills

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  window.alert = vi.fn()
  bills = [aiBill('1', 'PAYMENT', 20), aiBill('2', 'REFUND', -20), {id: '3', billType: 'EXPENSE', categoryName: '其他', amount: -5, currency: 'CNY', billDate: '2026-11-12'}]
  listDataDictionaryOptionsByUsage.mockResolvedValue(ok([]))
  api.listPersonalBills.mockImplementation(() => Promise.resolve(ok({list: bills, total: bills.length})))
  api.listAnnualBudgets.mockResolvedValue(ok([]))
  api.getPersonalBillSummary.mockResolvedValue(ok({}))
  confirmDialog.mockResolvedValue(true)
})
afterEach(() => vi.useRealTimers())

it('智订来源账单显示智订角标，退款不再误标为手工退款冲减，点击跳转到对应支付', async () => {
  const wrapper = mountPage(); await flushPromises()
  const rows = wrapper.findAll('.bill-row')
  expect(rows[0].text()).toContain('智订支付 ↗')
  expect(rows[1].text()).toContain('智订支付退款 ↗')
  expect(rows[1].text()).not.toContain('退款冲减')
  expect(rows[2].text()).toContain('退款冲减')
  await rows[1].trigger('click')
  expect(nav.push).toHaveBeenCalledWith({path: '/ai-subscriptions', query: {recordId: '77'}})
})

it.skipIf(new Date(2026, 10, 1, 0, 30).toISOString().slice(0, 10) === '2026-11-01')('新建账单默认日期按本地日历取当天，而不是 UTC 日期', async () => {
  vi.useFakeTimers({toFake: ['Date']})
  vi.setSystemTime(new Date(2026, 10, 1, 0, 30))
  const wrapper = mountPage(); await flushPromises()
  await wrapper.find('.quick-entry').trigger('click')
  expect(wrapper.find('input[type="date"]').element.value).toBe('2026-11-01')
})

it('删除账单失败时提示并释放锁，可重试', async () => {
  const wrapper = mountPage(); await flushPromises()
  await wrapper.findAll('.bill-row')[2].trigger('click')
  api.deletePersonalBill.mockRejectedValueOnce({response: {data: {message: '账单已被引用'}}})
  await wrapper.find('.danger-button').trigger('click'); await flushPromises()
  expect(window.alert).toHaveBeenCalledWith('账单已被引用')
  api.deletePersonalBill.mockResolvedValueOnce(ok(null))
  await wrapper.find('.danger-button').trigger('click'); await flushPromises()
  expect(api.deletePersonalBill).toHaveBeenCalledTimes(2)
  expect(api.listPersonalBills).toHaveBeenCalledTimes(2)
})

it('删除年度预算失败时提示，不再抛出未捕获异常', async () => {
  const detail = {id: '9', categoryName: '生活', budgetName: '日常', annualLimit: 1000}
  api.listAnnualBudgets.mockResolvedValue(ok([detail]))
  api.getPersonalBillSummary.mockResolvedValue(ok({budgetProgressList: [{categoryName: '生活', annualLimit: 1000, usedAmount: 0, usageRate: 0}]}))
  const wrapper = mountPage(); await flushPromises()
  api.deleteAnnualBudget.mockRejectedValueOnce(new Error('network'))
  const remove = wrapper.findAll('.budget-detail-row button').find(button => button.text() === '删除')
  await remove.trigger('click'); await flushPromises()
  expect(window.alert).toHaveBeenCalledWith('删除预算失败')
  expect(remove.attributes('disabled')).toBeUndefined()
})
