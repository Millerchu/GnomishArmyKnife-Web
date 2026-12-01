import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildTakeAudioFileName,
  encodeAudioBufferAsWav,
  renderTakeToWav
} from '../audio/performanceAudioExport.js'
import {PERFORMANCE_EVENT_TYPES} from '../types.js'

test('WAV 导出使用标准 PCM 头并保留采样数据', async () => {
  const audioBuffer = {
    numberOfChannels: 1,
    sampleRate: 8000,
    length: 2,
    getChannelData: () => new Float32Array([0, -1])
  }

  const wav = encodeAudioBufferAsWav(audioBuffer)
  const view = new DataView(await wav.arrayBuffer())
  const text = (offset, length) => String.fromCharCode(
    ...Array.from({length}, (_, index) => view.getUint8(offset + index))
  )

  assert.equal(wav.type, 'audio/wav')
  assert.equal(text(0, 4), 'RIFF')
  assert.equal(text(8, 4), 'WAVE')
  assert.equal(view.getUint32(24, true), 8000)
  assert.equal(view.getInt16(44, true), 0)
  assert.equal(view.getInt16(46, true), -32768)
})

test('音频文件名包含乐器和稳定时间戳', () => {
  const fileName = buildTakeAudioFileName({
    instrumentId: 'piano',
    createdAt: Date.UTC(2026, 6, 25, 12, 34, 56)
  })

  assert.equal(fileName, 'portable-instrument-piano-20260725T123456.wav')
})

test('WAV 导出复用已解码采样，并按需读取未缓存的采样', async (t) => {
  const buffer = {
    numberOfChannels: 1,
    sampleRate: 44100,
    length: 1,
    getChannelData: () => new Float32Array(1)
  }
  const renderedSources = []
  let decodeCalls = 0
  const previousContext = globalThis.OfflineAudioContext
  globalThis.OfflineAudioContext = class {
    createGain() { return {gain: {}, connect() {}} }
    createBufferSource() {
      const source = {playbackRate: {}, connect() {}, start() {}}
      renderedSources.push(source)
      return source
    }
    decodeAudioData() { decodeCalls++; return buffer }
    startRendering() { return buffer }
  }
  t.after(() => {
    if (previousContext) globalThis.OfflineAudioContext = previousContext
    else delete globalThis.OfflineAudioContext
  })
  const requested = []
  const take = {
    instrumentId: 'guitar',
    durationMs: 1000,
    events: [{type: PERFORMANCE_EVENT_TYPES.NOTE, at: 0, midi: 60, velocity: 0.7, stringId: 's1'}]
  }
  const fetchImpl = async (url) => {
    requested.push(url)
    return {ok: true, arrayBuffer: async () => new ArrayBuffer(0)}
  }

  let cachedUrl
  await renderTakeToWav(take, {fetchImpl, getCachedSampleBuffer: (url) => {
    cachedUrl = url
    return Promise.resolve(buffer)
  }})
  assert.equal(renderedSources[0].buffer, buffer)
  assert.deepEqual(requested, [])
  assert.equal(decodeCalls, 0)

  await renderTakeToWav(take, {fetchImpl})
  assert.deepEqual(requested, [cachedUrl])
  assert.equal(decodeCalls, 1)
})
