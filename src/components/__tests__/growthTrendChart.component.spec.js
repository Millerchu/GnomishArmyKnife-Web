// @vitest-environment happy-dom
import {expect, it} from 'vitest'
import {mount} from '@vue/test-utils'
import GrowthTrendChart from '../GrowthTrendChart.vue'

it('展示趋势面积并支持键盘及点击查值，不改变原测量单位', async () => {
  const wrapper = mount(GrowthTrendChart, {props: {metric: {key: 'height', label: '身高', unit: 'cm'}, records: [
    {id: '1', measureDate: '2026-01-01', height: 105}, {id: '2', measureDate: '2026-02-01', height: 107}
  ]}})
  expect(wrapper.find('linearGradient').exists()).toBe(true)
  const points = wrapper.findAll('.point')
  expect(points).toHaveLength(2)
  await points[1].trigger('keydown', {key: 'Enter'})
  expect(wrapper.get('.selected-capsule').text()).toContain('107 cm')
  await points[0].trigger('click')
  expect(wrapper.get('.selected-capsule').text()).toContain('105 cm')
  expect(wrapper.get('.chart-caption').text()).toContain('2026-01-01')
  wrapper.unmount()
})
