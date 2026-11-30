// @vitest-environment happy-dom
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {defineComponent, h} from 'vue'
import {mount} from '@vue/test-utils'

import {MAX_TAKE_DURATION_MS} from '../audio/sessionRecorder.js'
import {useSessionRecorder} from '../composables/useSessionRecorder.js'

let nowSeconds = 0
let recorder
const onForcedStop = vi.fn()
const key = () => ({type: 'note', instrumentId: 'guzheng', stringId: '1', midi: 62})

function mountRecorder() {
  let exposed
  const Host = defineComponent({
    setup() {
      exposed = useSessionRecorder({
        engine: {context: null, playPerformanceEvent: vi.fn(), stopAll: vi.fn()},
        clock: () => nowSeconds,
        onForcedStop
      })
      return () => h('div')
    }
  })
  const wrapper = mount(Host)
  return {wrapper, recorder: exposed}
}

beforeEach(() => {
  vi.useFakeTimers()
  nowSeconds = 0
  onForcedStop.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
})

it('录制满十分钟自动停录时，通过 onForcedStop 交出片段并结束录制', () => {
  const {wrapper, recorder: session} = mountRecorder()
  expect(session.startRecording({instrumentId: 'guzheng', tuningId: 'd-pentatonic'})).toBe(true)
  session.capture(key())
  vi.advanceTimersByTime(MAX_TAKE_DURATION_MS + 1)
  expect(onForcedStop).toHaveBeenCalledTimes(1)
  expect(onForcedStop.mock.calls[0][0].events).toHaveLength(1)
  expect(session.isRecording.value).toBe(false)
  wrapper.unmount()
})

it('页面切到后台时被动停录同样交出片段，同一录音只交出一次', () => {
  const {wrapper, recorder: session} = mountRecorder()
  session.startRecording({instrumentId: 'guzheng', tuningId: 'd-pentatonic'})
  nowSeconds = 1
  session.capture(key())
  document.dispatchEvent(new Event('visibilitychange'))
  expect(onForcedStop).not.toHaveBeenCalled()
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  document.dispatchEvent(new Event('visibilitychange'))
  expect(onForcedStop).toHaveBeenCalledTimes(1)
  expect(session.isRecording.value).toBe(false)
  wrapper.unmount()
})

it('手动停止不触发 onForcedStop，仍由调用方自行保存', () => {
  const {wrapper, recorder: session} = mountRecorder()
  session.startRecording({instrumentId: 'guzheng', tuningId: 'd-pentatonic'})
  session.capture(key())
  expect(session.stopRecording().events).toHaveLength(1)
  expect(onForcedStop).not.toHaveBeenCalled()
  wrapper.unmount()
})
