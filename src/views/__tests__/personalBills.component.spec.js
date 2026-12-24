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
vi.mock('@/components/systemDialog', () => ({alertDialog: vi.fn(), confirmDialog: vi.fn()}))
import * as api from '@/api/personalBills'
import {listDataDictionaryOptionsByUsage} from '@/api/dataDictionary'
import {alertDialog, confirmDialog} from '@/components/systemDialog'

const stubs = {AppPageHeader: true, MacDialog: {template: '<div><slot/><slot name="footer"/></div>'}, BillFundingAccount: true, PersonalBankCardManager: true}
const mountPage = () => mount(PersonalBills, {global: {stubs}})
const ok = data => ({data: {code: '0', data}})
const aiBill = (id, sourceEntry, amount) => ({id, sourceType: 'AI_SUBSCRIPTION', sourceId: '77', sourceEntry, billType: 'EXPENSE', categoryName: 'AI 服务', amount, currency: 'CNY', billDate: '2026-11-12'})
let bills

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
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

it('当日支出与退款按分抵消，金额算式无负零并保留多位小数输入', async () => {
  bills = [aiBill('1', 'PAYMENT', 0.3), aiBill('2', 'REFUND', -0.1), aiBill('3', 'REFUND', -0.2)]
  listDataDictionaryOptionsByUsage.mockResolvedValue(ok([{itemLabel: '其他', itemValue: '其他'}]))
  api.createPersonalBill.mockResolvedValueOnce(ok(null))
  const wrapper = mountPage()
  await flushPromises()
  expect(wrapper.get('.day-group header p').text()).toBe('支 ¥0.00 · 收 ¥0.00')

  await wrapper.find('.quick-entry').trigger('click')
  await wrapper.get('.amount-input').setValue('0.3 - 0.1 - 0.2')
  expect(wrapper.get('.amount-display small').text()).toBe('= 0.00')
  await wrapper.get('#personal-bill-dialog-form').trigger('submit')
  expect(api.createPersonalBill).not.toHaveBeenCalled()

  await wrapper.get('.amount-input').setValue('.004 + .004')
  expect(wrapper.get('.amount-display small').text()).toBe('= 0.01')
  await wrapper.get('#personal-bill-dialog-form').trigger('submit')
  await flushPromises()
  expect(api.createPersonalBill).toHaveBeenCalledWith(expect.objectContaining({amount: 0.01}))
})

it('切换到另一笔账或新建时，使用新表单基线', async () => {
  const wrapper = mount(PersonalBills, {attachTo: document.body, global: {stubs: {...stubs, MacDialog: false, transition: true}}})
  try {
    await flushPromises()
    await wrapper.get('.quick-entry').trigger('click')
    await flushPromises()
    let panel = document.querySelector('.personal-bill-dialog')
    const input = panel.querySelector('.amount-input')
    input.value = '1'
    input.dispatchEvent(new Event('input', {bubbles: true}))

    await wrapper.findAll('.bill-row')[2].trigger('click')
    await flushPromises()
    panel = document.querySelector('.personal-bill-dialog')
    expect(panel.querySelector('.amount-input').value).toBe('5.00')

    await wrapper.get('.quick-entry').trigger('click')
    await flushPromises()
    panel = document.querySelector('.personal-bill-dialog')
    expect(panel.querySelector('.amount-input').value).toBe('')
    panel.querySelector('.mac-dialog-close').click()
    await flushPromises()
    expect(document.querySelector('.mac-dialog-confirm-card')).toBeNull()
    expect(document.querySelector('.personal-bill-dialog')).toBeNull()
  } finally {
    wrapper.unmount()
  }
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
  expect(alertDialog).toHaveBeenCalledWith('账单已被引用')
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
  expect(alertDialog).toHaveBeenCalledWith('删除预算失败')
  expect(remove.attributes('disabled')).toBeUndefined()
})

it('每日趋势保持比例，支持键盘与触控选中实际收支数值', async () => {
  api.getPersonalBillSummary.mockResolvedValue(ok({dailyTrend: [{expense: 10, income: 5}, {expense: -2, income: 20}]}))
  const wrapper = mountPage()
  await flushPromises()
  const svg = wrapper.get('.chart-wrap svg')
  expect(svg.attributes('preserveAspectRatio')).toBe('xMidYMid meet')
  const points = svg.findAll('.daily-chart-point')
  expect(points).toHaveLength(2)
  await points[1].trigger('keydown', {key: 'Enter'})
  expect(wrapper.get('.daily-value').text()).toContain('2日')
  expect(wrapper.get('.daily-value').text()).toContain('20.00')
  expect(wrapper.get('.daily-value').text()).toContain('-¥2.00')
  await points[0].trigger('click')
  expect(wrapper.get('.daily-value').text()).toContain('1日')
  expect(svg.findAll('.daily-expense-dot')).toHaveLength(1)
  wrapper.unmount()
})
