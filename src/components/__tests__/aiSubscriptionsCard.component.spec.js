// @vitest-environment happy-dom
import {flushPromises, mount} from '@vue/test-utils'
import {expect, it, vi} from 'vitest'
import {createMemoryHistory, createRouter} from 'vue-router'
import {listLatestAiQuotas} from '@/api/aiSubscriptions'
import AiSubscriptionsCard from '../workbench/AiSubscriptionsCard.vue'

vi.mock('@/api/aiSubscriptions', () => ({listLatestAiQuotas: vi.fn()}))

it('工作台按快照方向渲染仪表盘，5H与周额度合并双环并展示重置时间提示', async () => {
  listLatestAiQuotas.mockResolvedValue({data: {code: '0', data: [{
    accountId: '10', toolCode: 'CHATGPT', alias: 'GPT', observedAt: '2026-11-19T10:00:00',
    windows: [
      {label: '5 小时限额', reading: 'REMAINING', percent: 82, resetAt: '2026-11-19T15:00:00'},
      {label: '每周限额', reading: 'REMAINING', percent: 15, resetAt: '2026-11-24T08:00:00', resetHint: '周二重置'},
      {label: '深度研究', reading: 'REMAINING', percent: 60}
    ]
  }, {
    accountId: '20', toolCode: 'GROK', alias: 'Grok', observedAt: '2026-11-19T11:00:00',
    windows: [{label: '每周用量', reading: 'USED', percent: 11, resetHint: '3 天后重置'}, {label: '额外用量', percent: null, resetHint: '未启用'}]
  }, {
    accountId: '30', toolCode: 'MUSE', alias: 'Muse', observedAt: '2026-11-19T12:00:00',
    windows: [{label: '额外额度', reading: 'USED', percent: 0, remaining: '1000000000', unit: '个口令'}]
  }]}})
  const component = {template: '<div />'}
  const router = createRouter({history: createMemoryHistory(), routes: [
    {path: '/', component}, {path: '/ai-subscriptions', component}
  ]})
  await router.push('/')
  const wrapper = mount(AiSubscriptionsCard, {global: {plugins: [router]}})
  await flushPromises()

  // 5 小时限额 + 每周限额合并为 1 个双环仪表盘，深度研究保持独立单环
  const dualTiles = wrapper.findAll('.quota-gauge-tile.is-dual')
  expect(dualTiles).toHaveLength(1)
  expect(dualTiles[0].find('.gauge-tooltip').text()).toContain('2026-11-19 15:00')
  expect(dualTiles[0].find('.gauge-tooltip').text()).toContain('2026-11-24 08:00 · 周二重置')

  const meters = wrapper.findAll('[role="meter"]')
  expect(meters.map(item => item.attributes('aria-valuenow'))).toEqual(['82', '15', '60', '11', '0'])
  expect(wrapper.findAll('.gauge-arc')).toHaveLength(4)
  expect(wrapper.text()).toContain('剩余 82%')
  expect(wrapper.text()).toContain('剩余 15%')
  expect(wrapper.text()).toContain('已用 11%')
  expect(wrapper.text()).toContain('3 天后重置')
  expect(wrapper.text()).toContain('未启用')
  expect(wrapper.text()).toContain('剩余 1,000,000,000 个口令')
  expect(wrapper.find('.wb-card-footer').exists()).toBe(false)
  await wrapper.get('.quota-pod').trigger('dblclick')
  await flushPromises()
  expect(router.currentRoute.value.fullPath).toBe('/ai-subscriptions?view=quota&accountId=10')
})
