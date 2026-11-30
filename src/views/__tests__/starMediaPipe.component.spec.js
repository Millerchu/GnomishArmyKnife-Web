// @vitest-environment happy-dom
import {afterEach, expect, it, vi} from 'vitest'

afterEach(() => {
  delete window.Hands
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.resetModules()
})

it('并发共用带固定版本和 SRI 的脚本，失败后移除并能重试', async () => {
  const append = vi.spyOn(document.head, 'appendChild').mockImplementation(script => script)
  const {loadMediaPipeHands, mediaPipeHandsAsset} = await import('@/utils/mediaPipeHands')
  const first = loadMediaPipeHands()
  expect(loadMediaPipeHands()).toBe(first)
  const script = append.mock.calls[0][0]
  expect(script.src).toMatch(/@mediapipe\/hands@\d+\.\d+\.\d+\/hands\.js$/)
  expect(script.integrity).toMatch(/^sha384-[\w+/]{64}$/)
  expect(script.crossOrigin).toBe('anonymous')
  expect(mediaPipeHandsAsset('hands_solution_packed_assets.data')).toBe(script.src.replace(/hands\.js$/, 'hands_solution_packed_assets.data'))
  const remove = vi.spyOn(script, 'remove')

  script.dispatchEvent(new Event('error'))
  await expect(first).rejects.toThrow('手势组件加载失败')
  expect(remove).toHaveBeenCalledOnce()

  const retry = loadMediaPipeHands()
  expect(append).toHaveBeenCalledTimes(2)
  const retryScript = append.mock.calls[1][0]
  window.Hands = class {}
  retryScript.dispatchEvent(new Event('load'))
  await expect(retry).resolves.toBe(window.Hands)
  expect(loadMediaPipeHands()).toBe(retry)
})

it('脚本长时间无响应时终止等待并允许下次进入重试', async () => {
  const append = vi.spyOn(document.head, 'appendChild').mockImplementation(script => script)
  const {loadMediaPipeHands} = await import('@/utils/mediaPipeHands')
  vi.useFakeTimers()
  const first = loadMediaPipeHands()
  const failed = expect(first).rejects.toThrow('手势组件加载失败')
  const remove = vi.spyOn(append.mock.calls[0][0], 'remove')
  await vi.advanceTimersByTimeAsync(15000)
  await failed
  expect(remove).toHaveBeenCalledOnce()

  const retry = expect(loadMediaPipeHands()).rejects.toThrow('手势组件加载失败')
  append.mock.calls[1][0].dispatchEvent(new Event('error'))
  await retry
})
