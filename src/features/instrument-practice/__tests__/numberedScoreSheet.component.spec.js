// @vitest-environment happy-dom
import {flushPromises, mount} from '@vue/test-utils'
import {expect, it, vi} from 'vitest'
import NumberedScoreSheet from '../components/NumberedScoreSheet.vue'
import {createDefaultNumberedScoreDraft} from '../score/numberedScore.js'
import {listInstrumentPracticeScores} from '@/api/instrumentPractice.js'

vi.mock('@/api/instrumentPractice.js', () => ({
  listInstrumentPracticeScores: vi.fn(),
  saveInstrumentPracticeScore: vi.fn(),
  deleteInstrumentPracticeScore: vi.fn()
}))

it('曲谱列表业务失败时保留编辑器并显示后端提示', async () => {
  listInstrumentPracticeScores.mockResolvedValue({
    status: 200, data: {code: '500', message: '曲谱暂不可用', data: null}
  })
  const wrapper = mount(NumberedScoreSheet, {props: {draft: createDefaultNumberedScoreDraft()}})
  try {
    await flushPromises()
    expect(wrapper.get('.score-library-status').text()).toBe('曲谱暂不可用')
    expect(wrapper.get('textarea').exists()).toBe(true)
    expect(wrapper.find('.score-library-actions').exists()).toBe(false)
  } finally {
    wrapper.unmount()
  }
})
