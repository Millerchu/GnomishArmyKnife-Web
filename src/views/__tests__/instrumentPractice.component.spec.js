// @vitest-environment happy-dom

import {flushPromises, mount} from '@vue/test-utils'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import {MAX_PERSISTED_TAKES_PER_INSTRUMENT} from '@/features/instrument-practice/audio/sessionRecorder.js'
import {inlineMessageHostCount} from '@/features/messages/useMessageSession.js'
import InstrumentPractice from '../InstrumentPractice.vue'
import {createInstrumentPracticeTake, deleteInstrumentPracticeScore, deleteInstrumentPracticeTake, getInstrumentPracticeTake, listInstrumentPracticeScores, saveInstrumentPracticeScore} from '@/api/instrumentPractice.js'
import {__instrumentPracticeMocks} from '@/features/instrument-practice/composables/index.js'

const routerPush = vi.fn()
const confirmDialogMock = vi.hoisted(() => vi.fn(async () => true))

vi.mock('vue-router', () => ({
  useRouter: () => ({push: routerPush})
}))

vi.mock('@/components/systemDialog.js', () => ({
  confirmDialog: confirmDialogMock
}))

vi.mock('@/api/instrumentPractice.js', () => ({
  getInstrumentPracticeTake: vi.fn(),
  listInstrumentPracticeTakes: vi.fn(async () => ({data: {data: []}})),
  createInstrumentPracticeTake: vi.fn(async (take) => ({
    data: {
      data: {
        take: {...take, id: 101, createdAt: Date.now()},
        overwrittenTakeId: null
      }
    }
  })),
  deleteInstrumentPracticeTake: vi.fn(async () => ({data: {data: null}})),
  listInstrumentPracticeScores: vi.fn(async () => ({data: {data: []}})),
  saveInstrumentPracticeScore: vi.fn(async (score) => ({data: {data: {...score, id: score.id || '200'}}})),
  deleteInstrumentPracticeScore: vi.fn(async () => ({data: {data: null}}))
}))

vi.mock('@/features/instrument-practice/composables/index.js', async () => {
  const {ref} = await import('vue')
  const audio = {
    status: ref('prepared'),
    error: ref(''),
    loadedInstrumentIds: ref(['guzheng', 'guitar', 'ukulele', 'piano']),
    engine: {},
    prepareInstrument: vi.fn(async () => true),
    prefetchInstruments: vi.fn(),
    unlock: vi.fn(async () => true),
    retry: vi.fn(async () => true),
    playPerformanceEvent: vi.fn(),
    stopAll: vi.fn(),
    setVolumes: vi.fn()
  }
  const metronome = {
    bpm: ref(80),
    meter: ref('4/4'),
    isRunning: ref(false),
    currentBeat: ref(0),
    setBpm: vi.fn(),
    setMeter: vi.fn(),
    toggle: vi.fn(async () => {
      metronome.isRunning.value = !metronome.isRunning.value
      return metronome.isRunning.value
    }),
    stop: vi.fn(() => {
      metronome.isRunning.value = false
    })
  }
  let recorderOptions = {}
  const recorder = {
    takes: ref([]),
    isRecording: ref(false),
    activePlaybackId: ref(null),
    activePlaybackKind: ref(null),
    activePlaybackEvents: ref([]),
    isPlaybackPaused: ref(false),
    playbackProgressMs: ref(0),
    activePlaybackDurationMs: ref(0),
    startRecording: vi.fn(() => {
      recorder.isRecording.value = true
      return true
    }),
    capture: vi.fn(),
    stopRecording: vi.fn(() => {
      recorder.isRecording.value = false
      const take = {
        id: 'take-1',
        instrumentId: 'guzheng',
        tuningId: 'd-pentatonic',
        bpm: 80,
        meter: '4/4',
        durationMs: 1000,
        events: []
      }
      recorder.takes.value = [take]
      return take
    }),
    stopPlayback: vi.fn(() => {
      recorder.activePlaybackId.value = null
      recorder.activePlaybackKind.value = null
      recorder.isPlaybackPaused.value = false
    }),
    replayTake: vi.fn(() => true),
    playPerformanceSequence: vi.fn((sequence) => {
      recorder.activePlaybackId.value = sequence.id
      recorder.activePlaybackKind.value = 'score'
      recorder.activePlaybackDurationMs.value = sequence.durationMs
      return true
    }),
    pausePlayback: vi.fn(() => {
      recorder.isPlaybackPaused.value = true
      return true
    }),
    resumePlayback: vi.fn(() => {
      recorder.isPlaybackPaused.value = false
      return true
    }),
    deleteTake: vi.fn((takeId) => {
      recorder.takes.value = recorder.takes.value.filter((take) => String(take.id) !== String(takeId))
    }),
    replaceTakes: vi.fn((takes) => {
      recorder.takes.value = takes
    }),
    clearTakes: vi.fn(() => {
      recorder.takes.value = []
    })
  }

  return {
    useInstrumentAudio: () => audio,
    useMetronome: () => metronome,
    useSessionRecorder: (options) => {
      recorderOptions = options || {}
      return recorder
    },
    __instrumentPracticeMocks: {audio, metronome, recorder, forcedStop: (take) => recorderOptions.onForcedStop?.(take)}
  }
})

function mountPage() {
  return mount(InstrumentPractice, {
    global: {
      stubs: {
        FrettedInstrumentSurface: {
          name: 'FrettedInstrumentSurface',
          props: ['photoBackgroundEnabled'],
          template: '<section data-test="fretted-surface" :data-photo-background="String(photoBackgroundEnabled)" />'
        },
        GuzhengSurface: {
          name: 'GuzhengSurface',
          props: ['photoBackgroundEnabled'],
          template: '<section data-test="guzheng-surface" :data-photo-background="String(photoBackgroundEnabled)" />'
        },
        PianoSurface: {
          name: 'PianoSurface',
          props: ['photoBackgroundEnabled'],
          template: '<section data-test="piano-surface" :data-photo-background="String(photoBackgroundEnabled)" />'
        },
        MacDialog: {
          props: ['modelValue'],
          emits: ['update:modelValue'],
          template: '<section v-if="modelValue" role="dialog"><slot /></section>'
        },
        Transition: true
      }
    }
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  confirmDialogMock.mockResolvedValue(true)
  routerPush.mockReset()
  __instrumentPracticeMocks.audio.status.value = 'prepared'
  __instrumentPracticeMocks.recorder.takes.value = []
  __instrumentPracticeMocks.recorder.isRecording.value = false
  __instrumentPracticeMocks.recorder.activePlaybackId.value = null
  __instrumentPracticeMocks.recorder.activePlaybackKind.value = null
  __instrumentPracticeMocks.recorder.activePlaybackEvents.value = []
  __instrumentPracticeMocks.recorder.isPlaybackPaused.value = false
  __instrumentPracticeMocks.recorder.playbackProgressMs.value = 0
  __instrumentPracticeMocks.recorder.activePlaybackDurationMs.value = 0
  vi.stubGlobal('matchMedia', vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  })))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('随身乐器页面流程', () => {
  it('默认准备古筝并可切换至吉他、琵琶或钢琴演奏面', async () => {
    const wrapper = mountPage()
    await flushPromises()

    expect(__instrumentPracticeMocks.audio.prepareInstrument)
      .toHaveBeenCalledWith(expect.objectContaining({id: 'guzheng'}))
    expect(__instrumentPracticeMocks.audio.prefetchInstruments)
      .toHaveBeenCalledWith([
        expect.objectContaining({id: 'guitar'}),
        expect.objectContaining({id: 'ukulele'}),
        expect.objectContaining({id: 'pipa'}),
        expect.objectContaining({id: 'piano'})
      ])

    await wrapper.get('.instrument-switcher button:nth-child(2)').trigger('click')
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('吉他')
    expect(wrapper.find('[data-test="fretted-surface"]').exists()).toBe(true)
    expect(__instrumentPracticeMocks.audio.prepareInstrument)
      .toHaveBeenLastCalledWith(expect.objectContaining({id: 'guitar'}))

    await wrapper.get('.instrument-switcher button:nth-child(4)').trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('琵琶')
    expect(wrapper.find('[data-test="fretted-surface"]').exists()).toBe(true)
    expect(__instrumentPracticeMocks.audio.prepareInstrument)
      .toHaveBeenLastCalledWith(expect.objectContaining({id: 'pipa'}))

    await wrapper.get('.instrument-switcher button:nth-child(5)').trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('钢琴')
    expect(wrapper.find('[data-test="piano-surface"]').exists()).toBe(true)
    expect(__instrumentPracticeMocks.audio.prepareInstrument)
      .toHaveBeenLastCalledWith(expect.objectContaining({id: 'piano'}))
    wrapper.unmount()
  })

  it('乐器轨道保持单行，并支持两端按钮与移动端横滑切换', async () => {
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.get('button[aria-label="切换到下一件乐器"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('吉他')

    await wrapper.get('button[aria-label="切换到上一件乐器"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('古筝')

    const switcher = wrapper.get('.instrument-switcher')
    await switcher.trigger('touchstart', {touches: [{clientX: 240}]})
    await switcher.trigger('touchend', {changedTouches: [{clientX: 160}]})
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('吉他')
    wrapper.unmount()
  })

  it('录制中切换乐器会先提交片段并停止旧声部', async () => {
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.get('.record-button').trigger('click')
    expect(__instrumentPracticeMocks.recorder.startRecording).toHaveBeenCalledWith({
      instrumentId: 'guzheng',
      tuningId: 'd-pentatonic',
      bpm: 80,
      meter: '4/4'
    })

    await wrapper.get('.instrument-switcher button:nth-child(3)').trigger('click')
    await flushPromises()

    expect(__instrumentPracticeMocks.recorder.stopRecording).toHaveBeenCalledTimes(1)
    expect(__instrumentPracticeMocks.recorder.stopPlayback).toHaveBeenCalled()
    expect(__instrumentPracticeMocks.audio.stopAll).toHaveBeenCalled()
    expect(wrapper.get('h1').text()).toBe('乌克丽丽')
    expect(wrapper.get('.record-button').attributes('aria-label')).toBe('开始录制')
    expect(wrapper.get('button[aria-label="打开已保存的练习录音列表"] small').text()).toBe(`0/${MAX_PERSISTED_TAKES_PER_INSTRUMENT}`)
    wrapper.unmount()
  })

  it('当前乐器录音已满时，开始录制前提示将覆盖最旧记录', async () => {
    const wrapper = mountPage()
    await flushPromises()
    __instrumentPracticeMocks.recorder.takes.value = Array.from({length: MAX_PERSISTED_TAKES_PER_INSTRUMENT}, (_, index) => ({
      id: index + 1,
      instrumentId: 'guzheng',
      tuningId: 'd-pentatonic',
      bpm: 80,
      meter: '4/4',
      durationMs: 1000,
      events: [],
      createdAt: index
    }))
    await wrapper.vm.$nextTick()

    await wrapper.get('.record-button').trigger('click')
    await flushPromises()

    expect(confirmDialogMock).toHaveBeenCalledWith(
      expect.stringContaining('最旧的一段将被覆盖'),
      expect.objectContaining({confirmText: '继续录制'})
    )
    expect(__instrumentPracticeMocks.recorder.startRecording).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('取消删除确认后保留练习片段且不请求删除', async () => {
    const wrapper = mountPage()
    await flushPromises()
    __instrumentPracticeMocks.recorder.takes.value = [{
      id: 101,
      instrumentId: 'guzheng',
      tuningId: 'd-pentatonic',
      bpm: 80,
      meter: '4/4',
      durationMs: 1000,
      events: [],
      createdAt: 1
    }]
    confirmDialogMock.mockResolvedValueOnce(false)
    await wrapper.get('button[aria-label="打开已保存的练习录音列表"]').trigger('click')
    await wrapper.get('button[aria-label="删除片段"]').trigger('click')
    await flushPromises()

    expect(confirmDialogMock).toHaveBeenCalledWith(
      expect.stringContaining('无法恢复'),
      expect.objectContaining({confirmText: '删除', cancelText: '保留'})
    )
    expect(__instrumentPracticeMocks.recorder.deleteTake).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('录音片段展示录制完成时间', async () => {
    const completedAt = new Date(2026, 6, 26, 20, 13).getTime()
    const wrapper = mountPage()
    await flushPromises()
    __instrumentPracticeMocks.recorder.takes.value = [{
      id: 102,
      instrumentId: 'guzheng',
      tuningId: 'd-pentatonic',
      bpm: 80,
      meter: '4/4',
      durationMs: 1000,
      events: [],
      createdAt: completedAt
    }]
    await wrapper.vm.$nextTick()

    await wrapper.get('button[aria-label="打开已保存的练习录音列表"]').trigger('click')

    expect(wrapper.get('.take-copy').text()).toContain('完成于 2026-07-26 20:13')
    wrapper.unmount()
  })

  it('录音列表只展示当前乐器片段', async () => {
    const wrapper = mountPage()
    await flushPromises()
    __instrumentPracticeMocks.recorder.takes.value = [
      {
        id: 201,
        instrumentId: 'guzheng',
        tuningId: 'd-pentatonic',
        bpm: 80,
        meter: '4/4',
        durationMs: 1000,
        events: [],
        createdAt: 1
      },
      {
        id: 202,
        instrumentId: 'guitar',
        tuningId: 'standard',
        bpm: 96,
        meter: '3/4',
        durationMs: 2000,
        events: [],
        createdAt: 2
      }
    ]
    await wrapper.vm.$nextTick()

    await wrapper.get('button[aria-label="打开已保存的练习录音列表"]').trigger('click')

    expect(wrapper.findAll('.take-card')).toHaveLength(1)
    expect(wrapper.get('[role="dialog"]').text()).toContain('D 调')
    expect(wrapper.get('[role="dialog"]').text()).not.toContain('标准 EADGBE')
    wrapper.unmount()
  })

  it('回放片段时关闭列表并进入琴面演示', async () => {
    const wrapper = mountPage()
    await flushPromises()
    __instrumentPracticeMocks.recorder.takes.value = [{
      id: 203,
      instrumentId: 'guzheng',
      tuningId: 'g-pentatonic',
      bpm: 80,
      meter: '4/4',
      durationMs: 1000,
      events: [{at: 0, type: 'note', instrumentId: 'guzheng', stringId: 'string-1', midi: 43}],
      createdAt: 3
    }]
    await wrapper.vm.$nextTick()

    await wrapper.get('button[aria-label="打开已保存的练习录音列表"]').trigger('click')
    await wrapper.get('button[aria-label="回放片段"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(__instrumentPracticeMocks.recorder.replayTake).toHaveBeenCalledWith(203)
    expect(wrapper.get('[data-test="guzheng-surface"]').attributes('tuning-id')).toBe('g-pentatonic')
    wrapper.unmount()
  })

  it('元数据录音只在回放时读取演奏事件', async () => {
    const wrapper = mountPage()
    await flushPromises()
    const take = {id: '204', instrumentId: 'guzheng', tuningId: 'd-pentatonic',
      bpm: 80, meter: '4/4', durationMs: 1000, eventCount: 1, createdAt: 3}
    const events = [{at: 0, type: 'note', instrumentId: 'guzheng', stringId: 'string-1', midi: 43}]
    getInstrumentPracticeTake.mockResolvedValueOnce({data: {data: {...take, events}}})
    __instrumentPracticeMocks.recorder.takes.value = [take]
    await wrapper.get('button[aria-label="打开已保存的练习录音列表"]').trigger('click')
    expect(wrapper.get('.take-card').text()).toContain('1 个动作')
    expect(getInstrumentPracticeTake).not.toHaveBeenCalled()

    await wrapper.get('button[aria-label="回放片段"]').trigger('click')
    await flushPromises()

    expect(getInstrumentPracticeTake).toHaveBeenCalledWith('204')
    expect(__instrumentPracticeMocks.recorder.replayTake).toHaveBeenCalledWith('204', expect.objectContaining({events}))
    wrapper.unmount()
  })

  it('返回键回到平台首页，设置以会话内移动 Sheet 呈现', async () => {
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.get('.back-button').trigger('click')
    expect(routerPush).toHaveBeenCalledWith('/home')

    await wrapper.get('button[aria-label="打开练习设置"]').trigger('click')
    expect(wrapper.get('[role="dialog"]').text()).toContain('节拍器')
    expect(wrapper.get('[role="dialog"]').text()).toContain('不读取麦克风')
    expect(wrapper.get('[data-test="guzheng-surface"]').attributes('data-photo-background')).toBe('false')

    await wrapper.get('input[aria-label="启用真实乐器背景"]').setValue(true)
    expect(wrapper.get('[data-test="guzheng-surface"]').attributes('data-photo-background')).toBe('true')
    wrapper.unmount()
  })

  it('保存第 20 首曲谱，载入修改并删除后可继续保存新曲谱', async () => {
    const scores = Array.from({length: 19}, (_, index) => ({
      id: String(index + 1),
      title: `旧曲谱 ${index + 1}`,
      notation: '1 2 3 4',
      tonic: 0,
      mode: 'major',
      meter: '4/4',
      bpm: 80,
      instrumentId: '',
      tuningId: ''
    }))
    listInstrumentPracticeScores.mockResolvedValueOnce({data: {data: scores}})
    const wrapper = mountPage()
    await wrapper.get('.score-button').trigger('click')
    await flushPromises()

    const title = wrapper.get('.score-title-field input')
    await title.setValue('练习曲')
    await wrapper.get('.score-save-actions button').trigger('click')
    await flushPromises()
    expect(saveInstrumentPracticeScore).toHaveBeenCalledWith(expect.objectContaining({
      title: '练习曲',
      instrumentId: ''
    }))
    expect(wrapper.get('.score-library').text()).toContain('20/20 首')
    expect(wrapper.findAll('.score-save-actions button')[1].element.disabled).toBe(true)

    await wrapper.get('.score-library select').setValue('1')
    await wrapper.findAll('.score-library button')[0].trigger('click')
    expect(title.element.value).toBe('旧曲谱 1')
    expect(wrapper.get('.notation-field textarea').element.value).toBe('1 2 3 4')
    await title.setValue('修改后的曲名')
    await wrapper.get('.score-save-actions button').trigger('click')
    await flushPromises()
    expect(saveInstrumentPracticeScore).toHaveBeenLastCalledWith(expect.objectContaining({
      id: '1',
      title: '修改后的曲名'
    }))

    await wrapper.findAll('.score-library button')[1].trigger('click')
    await flushPromises()
    expect(deleteInstrumentPracticeScore).toHaveBeenCalledWith('1')
    expect(wrapper.get('.score-library').text()).toContain('19/20 首')
    expect(wrapper.get('.score-save-actions button').text()).toBe('保存曲谱')
    expect(wrapper.get('.score-save-actions button').element.disabled).toBe(false)
    wrapper.unmount()
  })

  it('输入合法简谱后切换目标乐器并提供暂停与停止控制', async () => {
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.get('button[aria-label="打开简谱自动演奏"]').trigger('click')
    await wrapper.get('.instrument-card-grid button:nth-child(5)').trigger('click')
    await wrapper.vm.$nextTick()
    await wrapper.get('.start-score-button').trigger('click')
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('钢琴')
    expect(__instrumentPracticeMocks.recorder.playPerformanceSequence)
      .toHaveBeenCalledWith(expect.objectContaining({
        kind: 'score',
        instrumentId: 'piano',
        tuningId: 'concert-pitch'
      }))
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(wrapper.get('.score-playback-strip').text()).toContain('钢琴自动演奏')
    expect(wrapper.find('.manual-performance-lock').text()).toContain('暂停后可手动弹奏')
    expect(wrapper.get('.instrument-stage').attributes('inert')).toBeDefined()

    await wrapper.get('button[aria-label="暂停自动演奏"]').trigger('click')
    expect(__instrumentPracticeMocks.recorder.pausePlayback).toHaveBeenCalled()
    expect(wrapper.find('.manual-performance-lock').exists()).toBe(false)
    expect(wrapper.get('.instrument-stage').attributes('inert')).toBeUndefined()
    await wrapper.get('button[aria-label="继续自动演奏"]').trigger('click')
    expect(__instrumentPracticeMocks.recorder.resumePlayback).toHaveBeenCalled()
    expect(wrapper.find('.manual-performance-lock').exists()).toBe(true)
    await wrapper.get('button[aria-label="停止自动演奏"]').trigger('click')
    expect(__instrumentPracticeMocks.recorder.stopPlayback).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('紧凑横屏默认隐藏上下控件并允许随时恢复', async () => {
    vi.stubGlobal('matchMedia', vi.fn((query) => ({
      matches: query.includes('orientation: landscape'),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    })))
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.get('.instrument-practice-page').classes()).toContain('compact-landscape')
    expect(wrapper.get('.instrument-practice-page').classes()).toContain('chrome-hidden')
    expect(wrapper.get('.practice-header').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('.practice-toolbar').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('.landscape-chrome-toggle').text()).toContain('显示控件')

    await wrapper.get('.landscape-chrome-toggle').trigger('click')

    expect(wrapper.get('.instrument-practice-page').classes()).not.toContain('chrome-hidden')
    expect(wrapper.get('.practice-header').attributes('aria-hidden')).toBe('false')
    expect(wrapper.get('.landscape-chrome-toggle').text()).toContain('隐藏控件')
    wrapper.unmount()
  })
})

describe('练习片段持久化', () => {
  const localTake = {id: 'local-uuid', instrumentId: 'guzheng', tuningId: 'd-pentatonic', bpm: 80, meter: '4/4', durationMs: 1000, events: [], createdAt: 1}

  it('自动停录或切后台被动结束的录音同样保存至 NAS', async () => {
    const wrapper = mountPage()
    await flushPromises()
    __instrumentPracticeMocks.recorder.takes.value = [localTake]

    __instrumentPracticeMocks.forcedStop(localTake)
    await flushPromises()

    expect(createInstrumentPracticeTake).toHaveBeenCalledWith(localTake)
    expect(__instrumentPracticeMocks.recorder.takes.value.map(take => take.id)).toEqual([101])
    wrapper.unmount()
  })

  it('保存失败的片段标记为未保存：删除只移除本地记录，不请求后端', async () => {
    const wrapper = mountPage()
    await flushPromises()
    __instrumentPracticeMocks.recorder.takes.value = [localTake]
    createInstrumentPracticeTake.mockRejectedValueOnce(new Error('网络不可用'))

    __instrumentPracticeMocks.forcedStop(localTake)
    await flushPromises()
    await wrapper.get('button[aria-label="打开已保存的练习录音列表"]').trigger('click')
    expect(wrapper.get('.take-card').text()).toContain('尚未保存到 NAS')

    await wrapper.get('button[aria-label="删除片段"]').trigger('click')
    await flushPromises()
    expect(confirmDialogMock).toHaveBeenLastCalledWith(expect.stringContaining('尚未保存到 NAS'), expect.anything())
    expect(__instrumentPracticeMocks.recorder.deleteTake).toHaveBeenCalledWith('local-uuid')
    expect(deleteInstrumentPracticeTake).not.toHaveBeenCalled()
    expect(wrapper.find('.take-card').exists()).toBe(false)
    wrapper.unmount()
  })

  it('保存失败的片段可重试保存，成功后移除未保存标记', async () => {
    const wrapper = mountPage()
    await flushPromises()
    __instrumentPracticeMocks.recorder.takes.value = [localTake]
    createInstrumentPracticeTake.mockRejectedValueOnce(new Error('网络不可用'))

    __instrumentPracticeMocks.forcedStop(localTake)
    await flushPromises()
    await wrapper.get('button[aria-label="打开已保存的练习录音列表"]').trigger('click')
    expect(wrapper.get('.take-card').text()).toContain('尚未保存到 NAS')

    await wrapper.get('[data-test="retry-take"]').trigger('click')
    await flushPromises()
    expect(createInstrumentPracticeTake).toHaveBeenCalledTimes(2)
    expect(wrapper.get('.take-card').text()).not.toContain('尚未保存到 NAS')
    expect(wrapper.find('[data-test="retry-take"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('录制中返回首页先保存片段；保存失败时留在当前页', async () => {
    const wrapper = mountPage()
    await flushPromises()
    __instrumentPracticeMocks.recorder.isRecording.value = true
    createInstrumentPracticeTake.mockRejectedValueOnce(new Error('网络不可用'))

    await wrapper.get('.back-button').trigger('click')
    await flushPromises()
    expect(routerPush).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('练习片段尚未保存到 NAS，请重试保存或导出后再离开')

    __instrumentPracticeMocks.recorder.isRecording.value = true
    await wrapper.get('.back-button').trigger('click')
    await flushPromises()
    expect(routerPush).toHaveBeenCalledWith('/home')
    wrapper.unmount()
  })

  it('在页头右侧内联挂载消息按钮并隐藏全局悬浮铃铛，避免与音频状态重叠', async () => {
    expect(inlineMessageHostCount.value).toBe(0)
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.find('.practice-header .header-trailing .audio-status').exists()).toBe(true)
    expect(inlineMessageHostCount.value).toBe(1)

    wrapper.unmount()
    expect(inlineMessageHostCount.value).toBe(0)
  })
})
