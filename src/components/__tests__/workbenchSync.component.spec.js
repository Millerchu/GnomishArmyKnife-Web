// @vitest-environment happy-dom
import {defineComponent, nextTick} from 'vue'
import {flushPromises, mount} from '@vue/test-utils'
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {useWorkbenchLayout, WORKBENCH_SYNC_KEY} from '@/composables/useWorkbenchLayout'
import {useWorkbenchPreference} from '@/composables/useWorkbenchPreference'
import {getWorkbenchPreferences, saveWorkbenchPreferences} from '@/api/workbenchPreference'
import {applyWorkbenchPayload, DOCK_COLLAPSED_KEY, DOCK_ORDER_KEY, WORKBENCH_GRID_KEY} from '@/utils/workbenchGrid'
import {WORKBENCH_LAYOUT_KEY} from '@/utils/workbenchLayout'
import {writeAuthState} from '@/utils/authStorage'
import WorkbenchPanel from '../workbench/WorkbenchPanel.vue'
import WorkbenchConflictDialog from '../workbench/WorkbenchConflictDialog.vue'

vi.mock('@/api/workbenchPreference', () => ({getWorkbenchPreferences: vi.fn(), saveWorkbenchPreferences: vi.fn()}))
vi.mock('vue-router', () => ({onBeforeRouteLeave: vi.fn(), useRouter: () => ({push: vi.fn()})}))
vi.mock('grid-layout-plus', async () => {
  const {defineComponent} = await import('vue')
  return {GridLayout: defineComponent({template: '<div><slot/></div>'}), GridItem: defineComponent({template: '<div><slot/></div>'})}
})
const reply = doc => ({data: {code: '0', data: doc}})
const doc = (version, hidden = false, dock = {collapsed: false, order: []}) => ({version, schemaVersion: 1, payload: {...applyWorkbenchPayload(null), cards: applyWorkbenchPayload(null).cards.map(card => ({...card, hidden: card.id === 'health' && hidden})), dock}, updatedAt: '2026-11-11 13:00:00'})
const fail = (status, data = null) => ({response: {status, data: {code: status === 409 ? 'WORKBENCH_PREFERENCE_VERSION_CONFLICT' : 'WORKBENCH_PREFERENCE_INVALID', message: '校验未通过', data}}})
const conflictError = version => fail(409, doc(version, true))
const uid = '9223372036854775807'
const key = name => `${name}:${uid}`
const marker = () => JSON.parse(localStorage.getItem(key(WORKBENCH_SYNC_KEY)))
const cached = () => JSON.parse(localStorage.getItem(key(WORKBENCH_GRID_KEY)))
const Harness = defineComponent({setup: () => useWorkbenchLayout(), template: '<div/>'})
const wrappers = []
function harness() { const w = mount(Harness); wrappers.push(w); return w.vm }
function pendingPromise() { let resolve, reject; const promise = new Promise((yes, no) => {resolve = yes; reject = no}); return {promise, resolve, reject} }
async function edit(vm) { vm.begin(); vm.draft.cards.find(card => card.id === 'health').hidden = true; await vm.finish(); await flushPromises() }
async function focus() { window.dispatchEvent(new Event('focus')); await flushPromises() }
function dockChange(collapsed = true) {
  localStorage.setItem(key(DOCK_COLLAPSED_KEY), String(collapsed))
  window.dispatchEvent(new CustomEvent('gak:workbench-preference-changed', {detail: {userId: uid, key: DOCK_COLLAPSED_KEY}}))
}
beforeEach(() => {
  localStorage.clear(); vi.resetAllMocks()
  localStorage.setItem('token', 'synthetic-secret-token')
  localStorage.setItem('user', JSON.stringify({id: uid}))
  getWorkbenchPreferences.mockResolvedValue(reply({version: 0, schemaVersion: 1, payload: null}))
  saveWorkbenchPreferences.mockImplementation(async ({version, payload}) => reply({version: version + 1, schemaVersion: 1, payload}))
})
afterEach(() => { wrappers.splice(0).forEach(w => w.unmount()); vi.useRealTimers(); vi.restoreAllMocks(); document.body.innerHTML = '' })

it('完全无本地键不上传默认值；首次完成以数字 0 上传并写无 token 标记', async () => {
  const vm = harness(); await flushPromises()
  expect(saveWorkbenchPreferences).not.toHaveBeenCalled(); expect(marker()).toBeNull()
  await edit(vm)
  expect(saveWorkbenchPreferences).toHaveBeenCalledWith(expect.objectContaining({version: 0, schemaVersion: 1}))
  expect(vm.version).toBe(1); expect(vm.editing).toBe(false)
  expect(marker()).toEqual({uploaded: true, version: 1, pending: false})
  expect(localStorage.getItem(key(WORKBENCH_SYNC_KEY))).not.toContain('token')
  expect(cached().cards.find(c => c.id === 'health').hidden).toBe(true)
})
it.each(['grid', 'legacy'])('有 %s 本地定制时合成网格和即时坞一次上传', async kind => {
  if (kind === 'grid') localStorage.setItem(key(WORKBENCH_GRID_KEY), JSON.stringify(doc(1, true).payload))
  else localStorage.setItem(key(WORKBENCH_LAYOUT_KEY), JSON.stringify({order: ['health', 'todo'], hidden: ['health']}))
  localStorage.setItem(key(DOCK_COLLAPSED_KEY), 'true'); localStorage.setItem(key(DOCK_ORDER_KEY), '["work-log","history"]')
  const vm = harness(); await flushPromises()
  expect(saveWorkbenchPreferences).toHaveBeenCalledOnce()
  expect(saveWorkbenchPreferences.mock.calls[0][0].payload.dock).toEqual({collapsed: true, order: ['work-log', 'history']})
  expect(vm.layout.cards.find(c => c.id === 'health').hidden).toBe(true)
  expect(marker().version).toBe(1)
})
it('已按账号保存布局后切换账号，遗留无后缀键不触发新账号上传', async () => {
  localStorage.setItem(key(WORKBENCH_GRID_KEY), JSON.stringify(doc(1, true).payload))
  localStorage.setItem(WORKBENCH_LAYOUT_KEY, JSON.stringify({hidden: ['health']}))
  localStorage.setItem(DOCK_COLLAPSED_KEY, 'true')
  writeAuthState(localStorage, {token: 'new-account', user: {id: '3'}})

  const vm = harness(); await flushPromises()
  expect(saveWorkbenchPreferences).not.toHaveBeenCalled()
  expect(vm.layout.cards.find(card => card.id === 'health').hidden).toBe(false)
  expect(vm.layout.dock.collapsed).toBe(false)
  expect(localStorage.getItem(WORKBENCH_LAYOUT_KEY)).toBeNull()
  expect(localStorage.getItem(DOCK_COLLAPSED_KEY)).toBeNull()
})
it('首次上传 409 直接应用另一设备云端，不打开冲突', async () => {
  localStorage.setItem(key(DOCK_COLLAPSED_KEY), 'true')
  saveWorkbenchPreferences.mockRejectedValueOnce(conflictError(2))
  const vm = harness(); await flushPromises()
  expect(vm.version).toBe(2); expect(vm.conflict).toBeNull(); expect(cached().dock.collapsed).toBe(false)
})
it('云端覆盖本地网格、折叠和共享排序且不产生回写', async () => {
  localStorage.setItem(key(DOCK_COLLAPSED_KEY), 'false'); localStorage.setItem(key(DOCK_ORDER_KEY), '["old"]')
  const Preference = defineComponent({setup: () => useWorkbenchPreference(DOCK_ORDER_KEY, raw => JSON.parse(raw)), template: '<div/>'})
  const pref = mount(Preference); wrappers.push(pref)
  getWorkbenchPreferences.mockResolvedValue(reply(doc(4, true, {collapsed: true, order: ['new', 'historic']})))
  const vm = harness(); await flushPromises()
  expect(vm.version).toBe(4); expect(vm.layout.cards.find(c => c.id === 'health').hidden).toBe(true)
  expect(localStorage.getItem(key(DOCK_COLLAPSED_KEY))).toBe('true')
  expect(pref.vm.value).toEqual(['new', 'historic']); expect(saveWorkbenchPreferences).not.toHaveBeenCalled()
})
it.each([{version: 4, schemaVersion: 2, payload: null}, {version: 2, schemaVersion: 1, payload: null}])('宽松应用已存空 payload，保留 version=$version，不误作首次上传', async latest => {
  getWorkbenchPreferences.mockResolvedValue(reply(latest)); const vm = harness(); await flushPromises()
  expect(vm.version).toBe(latest.version); expect(vm.layout.cards).toHaveLength(7); expect(saveWorkbenchPreferences).not.toHaveBeenCalled()
  await edit(vm); expect(saveWorkbenchPreferences.mock.calls[0][0].version).toBe(latest.version)
})
it('完成携带最新即时坞值、当前版本并采用服务端新版本', async () => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(7)))
  const vm = harness(); await flushPromises(); vm.begin(); dockChange()
  await vm.finish()
  expect(saveWorkbenchPreferences.mock.calls[0][0]).toMatchObject({version: 7, schemaVersion: 1, payload: {dock: {collapsed: true}}})
  expect(vm.version).toBe(8); expect(marker().pending).toBe(false)
})
it('409 使用云端丢弃草稿并退出', async () => {
  const vm = harness(); await flushPromises(); saveWorkbenchPreferences.mockRejectedValueOnce(conflictError(2))
  await edit(vm); expect(vm.editing).toBe(true); expect(vm.conflict.version).toBe(2)
  vm.useCloud(); expect(vm.version).toBe(2); expect(vm.editing).toBe(false); expect(vm.conflict).toBeNull()
})
it('409 覆盖用返回版本，再次 409 保持草稿并更新摘要，再覆盖成功', async () => {
  const vm = harness(); await flushPromises()
  saveWorkbenchPreferences.mockRejectedValueOnce(conflictError(2)).mockRejectedValueOnce(conflictError(3))
  await edit(vm); const draft = JSON.stringify(vm.draft)
  await vm.overwriteCloud()
  expect(saveWorkbenchPreferences.mock.calls[1][0].version).toBe(2)
  expect(vm.conflict.version).toBe(3); expect(JSON.stringify(vm.draft)).toBe(draft); expect(vm.editing).toBe(true)
  await vm.overwriteCloud()
  expect(saveWorkbenchPreferences.mock.calls[2][0].version).toBe(3); expect(vm.version).toBe(4); expect(vm.editing).toBe(false)
})
it('409 返回无记录文档可选用默认或以数字 0 覆盖', async () => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(4)))
  const vm = harness(); await flushPromises()
  saveWorkbenchPreferences.mockRejectedValueOnce(fail(409, {version: 0, schemaVersion: 1, payload: null}))
  await edit(vm); await vm.overwriteCloud()
  expect(saveWorkbenchPreferences.mock.calls[1][0].version).toBe(0); expect(vm.version).toBe(1)
})
it.each([null, 500, 503])('网络/服务端错误 %s 本地保存退出；不无限重试；成功 GET 同版本重试', async status => {
  vi.useFakeTimers(); getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises()
  saveWorkbenchPreferences.mockRejectedValueOnce(status ? fail(status) : new Error('offline'))
  await edit(vm)
  expect(vm.editing).toBe(false); expect(vm.notice).toBe('已保存在本机，稍后自动同步'); expect(marker()).toMatchObject({pending: true, version: 2})
  await vi.advanceTimersByTimeAsync(10000); expect(saveWorkbenchPreferences).toHaveBeenCalledOnce()
  await focus()
  expect(saveWorkbenchPreferences).toHaveBeenCalledTimes(2); expect(vm.version).toBe(3); expect(vm.pending).toBe(false)
})
it('下次完成重试离线草稿，使用原基准版本', async () => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(5))); const vm = harness(); await flushPromises()
  saveWorkbenchPreferences.mockRejectedValueOnce(new Error('offline')); await edit(vm)
  vm.begin(); await vm.finish()
  expect(saveWorkbenchPreferences.mock.calls[1][0].version).toBe(5); expect(vm.version).toBe(6)
})
it('重新挂载读取待同步标记，GET 版本变化提示冲突而非覆盖本地', async () => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(2))); const vm = harness(); await flushPromises()
  saveWorkbenchPreferences.mockRejectedValueOnce(fail(500)); await edit(vm)
  wrappers.pop().unmount(); getWorkbenchPreferences.mockResolvedValue(reply(doc(3, false)))
  const second = harness(); await flushPromises()
  expect(second.conflict.version).toBe(3); expect(second.editing).toBe(true)
  expect(second.draft.cards.find(c => c.id === 'health').hidden).toBe(true)
  expect(saveWorkbenchPreferences).toHaveBeenCalledOnce()
})
it('初始 GET 离线可整理，未知版本保存本机；下次已有云端时提示冲突', async () => {
  getWorkbenchPreferences.mockRejectedValueOnce(new Error('offline'))
  const vm = harness(); await flushPromises(); expect(vm.notice).toContain('暂未与服务器同步')
  saveWorkbenchPreferences.mockRejectedValueOnce(new Error('offline')); await edit(vm)
  expect(marker()).toMatchObject({version: null, pending: true})
  getWorkbenchPreferences.mockResolvedValue(reply(doc(9)))
  await vm.reload(true); expect(vm.conflict.version).toBe(9)
})
it.each([400, 415])('%s 保留草稿与整理态并显示错误，不写缓存', async status => {
  const vm = harness(); await flushPromises(); saveWorkbenchPreferences.mockRejectedValueOnce(fail(status))
  await edit(vm)
  expect(vm.editing).toBe(true); expect(vm.draft.cards.find(c => c.id === 'health').hidden).toBe(true)
  expect(vm.error).toContain('校验未通过'); expect(cached()).toBeNull(); expect(marker()).toBeNull()
})
it('focus / 可见事件共用 5 秒节流；隐藏时不请求；卸载移除监听', async () => {
  vi.useFakeTimers(); const vm = harness(); await flushPromises()
  await focus(); expect(getWorkbenchPreferences).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(5000); getWorkbenchPreferences.mockResolvedValue(reply(doc(2, true)))
  await focus(); expect(vm.version).toBe(2)
  document.dispatchEvent(new Event('visibilitychange')); await flushPromises(); expect(getWorkbenchPreferences).toHaveBeenCalledTimes(2)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await vi.advanceTimersByTimeAsync(5000); document.dispatchEvent(new Event('visibilitychange')); await flushPromises()
  expect(getWorkbenchPreferences).toHaveBeenCalledTimes(2)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  document.dispatchEvent(new Event('visibilitychange')); await flushPromises(); expect(getWorkbenchPreferences).toHaveBeenCalledTimes(3)
  wrappers.pop().unmount(); await vi.advanceTimersByTimeAsync(5000); await focus(); expect(getWorkbenchPreferences).toHaveBeenCalledTimes(3)
})
it('整理中 GET 不覆盖草稿也不推进提交版本，完成仍触发 409', async () => {
  vi.useFakeTimers(); getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises(); vm.begin(); vm.draft.cards[0].hidden = true
  const before = JSON.stringify(vm.draft)
  getWorkbenchPreferences.mockResolvedValue(reply(doc(3))); await vi.advanceTimersByTimeAsync(5000); await focus()
  expect(JSON.stringify(vm.draft)).toBe(before); expect(vm.version).toBe(2); expect(vm.notice).toContain('云端有更新')
  saveWorkbenchPreferences.mockRejectedValueOnce(conflictError(3)); await vm.finish()
  expect(saveWorkbenchPreferences.mock.calls[0][0].version).toBe(2); expect(vm.conflict.version).toBe(3)
})
it('坞即时缓存、800ms 防抖后台 PUT；后台 409 直接采用云端', async () => {
  vi.useFakeTimers(); getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises(); dockChange(); expect(cached().dock.collapsed).toBe(true)
  await vi.advanceTimersByTimeAsync(500); dockChange(false)
  await vi.advanceTimersByTimeAsync(799); expect(saveWorkbenchPreferences).not.toHaveBeenCalled()
  saveWorkbenchPreferences.mockRejectedValueOnce(conflictError(3)); await vi.advanceTimersByTimeAsync(1)
  expect(saveWorkbenchPreferences).toHaveBeenCalledOnce(); expect(vm.version).toBe(3); expect(vm.conflict).toBeNull(); expect(vm.editing).toBe(false)
  expect(vm.notice).toBe('应用坞设置已按其他设备的最新版本更新')
})
it('整理中坞不后台 PUT，取消后仍同步即时坞修改', async () => {
  vi.useFakeTimers(); const vm = harness(); await flushPromises(); vm.begin(); dockChange()
  await vi.advanceTimersByTimeAsync(1000); expect(saveWorkbenchPreferences).not.toHaveBeenCalled()
  vm.cancel(); await vi.advanceTimersByTimeAsync(800)
  expect(saveWorkbenchPreferences).toHaveBeenCalledOnce(); expect(vm.layout.dock.collapsed).toBe(true)
})
it('PUT 在途坞继续变化，响应不回滚坞；只合并最新坞后再同步', async () => {
  vi.useFakeTimers(); getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises(); const wait = pendingPromise()
  saveWorkbenchPreferences.mockReturnValueOnce(wait.promise)
  dockChange(true); await vi.advanceTimersByTimeAsync(800); dockChange(false)
  wait.resolve(reply(doc(3, false, {collapsed: true, order: []}))); await flushPromises()
  expect(vm.layout.dock.collapsed).toBe(false); expect(vm.pending).toBe(true)
  await vi.advanceTimersByTimeAsync(800)
  expect(saveWorkbenchPreferences.mock.calls[1][0]).toMatchObject({version: 3, payload: {dock: {collapsed: false}}})
})
it('账号切换丢弃旧草稿、清理防抖、忽略旧 GET / PUT 响应，无串号缓存', async () => {
  const oldGet = pendingPromise(); getWorkbenchPreferences.mockReturnValueOnce(oldGet.promise)
  const vm = harness(); vm.begin(); vm.draft.cards[0].hidden = true
  getWorkbenchPreferences.mockResolvedValue(reply(doc(7)))
  writeAuthState(localStorage, {token: 'b-token', user: {id: '9223372036854775806'}}); await flushPromises()
  oldGet.resolve(reply(doc(99, true))); await flushPromises()
  expect(vm.version).toBe(7); expect(vm.editing).toBe(false); expect(marker()).toBeNull()
  const oldPut = pendingPromise(); saveWorkbenchPreferences.mockReturnValueOnce(oldPut.promise)
  vm.begin(); const saving = vm.finish()
  writeAuthState(localStorage, {token: 'c-token', user: {id: '3'}}); await flushPromises()
  oldPut.resolve(reply(doc(100, true))); await saving
  expect(vm.version).toBe(7); expect(JSON.parse(localStorage.getItem(`${WORKBENCH_SYNC_KEY}:3`)).version).toBe(7)
  expect(JSON.parse(localStorage.getItem(`${WORKBENCH_SYNC_KEY}:9223372036854775806`)).version).toBe(7)
})
it('卸载清除坞防抖并忽略在途 GET', async () => {
  vi.useFakeTimers(); const wait = pendingPromise(); getWorkbenchPreferences.mockReturnValueOnce(wait.promise)
  harness(); dockChange(); wrappers.pop().unmount(); wait.resolve(reply(doc(9))); await flushPromises(); await vi.advanceTimersByTimeAsync(1000)
  expect(saveWorkbenchPreferences).not.toHaveBeenCalled(); expect(marker().pending).toBe(true)
})
it('PUT 已成功但缓存写入失败时记住新版本，保留草稿并用新版本重试', async () => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises()
  const original = localStorage.setItem.bind(localStorage)
  const spy = vi.spyOn(localStorage, 'setItem').mockImplementation((name, value) => {
    if (name === key(WORKBENCH_GRID_KEY)) throw new Error('quota')
    original(name, value)
  })
  await edit(vm)
  expect(vm.version).toBe(3); expect(vm.editing).toBe(true)
  expect(vm.error).toContain('布局保存失败'); expect(vm.notice).not.toContain('稍后自动同步')
  spy.mockRestore(); await vm.finish()
  expect(saveWorkbenchPreferences.mock.calls[1][0].version).toBe(3)
  expect(vm.version).toBe(4); expect(vm.editing).toBe(false)
})
it('离线卡片待同步后修改坞，后台冲突仍需选择，不能静默丢弃卡片修改', async () => {
  vi.useFakeTimers(); getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises()
  saveWorkbenchPreferences.mockRejectedValueOnce(new Error('offline')); await edit(vm)
  // 待同步来源须跨挂载保留，纯坞冲突才允许直接采用云端。
  wrappers.pop().unmount()
  getWorkbenchPreferences.mockRejectedValueOnce(new Error('offline'))
  const restored = harness(); await flushPromises()
  saveWorkbenchPreferences.mockRejectedValueOnce(fail(409, doc(3)))
  dockChange(); await vi.advanceTimersByTimeAsync(800)
  expect(restored.editing).toBe(true); expect(restored.conflict.version).toBe(3)
  expect(restored.draft.cards.find(card => card.id === 'health').hidden).toBe(true)
  expect(restored.draft.dock.collapsed).toBe(true)
})
it('GET 在途坞变化保留最新值，同版本 GET 随即重试而非回滚', async () => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises()
  const wait = pendingPromise(); getWorkbenchPreferences.mockReturnValueOnce(wait.promise)
  const loading = vm.reload(true); dockChange()
  wait.resolve(reply(doc(2))); await loading
  expect(saveWorkbenchPreferences.mock.calls[0][0]).toMatchObject({version: 2, payload: {dock: {collapsed: true}}})
  expect(vm.version).toBe(3); expect(vm.layout.dock.collapsed).toBe(true)
})
it('纯坞离线后成功 GET 触发重试，再遇 409 直接采用云端', async () => {
  vi.useFakeTimers(); getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises()
  saveWorkbenchPreferences.mockRejectedValueOnce(new Error('offline'))
  dockChange(); await vi.advanceTimersByTimeAsync(800)
  expect(marker()).toMatchObject({pending: true, pendingCards: false})
  saveWorkbenchPreferences.mockRejectedValueOnce(conflictError(3))
  await vm.reload(true)
  expect(vm.version).toBe(3); expect(vm.editing).toBe(false); expect(vm.conflict).toBeNull()
  expect(vm.layout.dock.collapsed).toBe(false)
})
it('有本地布局而首次 GET 失败时保留缓存，提示可继续整理，不尝试首次上传', async () => {
  const initial = applyWorkbenchPayload(doc(2, true).payload)
  localStorage.setItem(key(WORKBENCH_GRID_KEY), JSON.stringify(initial))
  getWorkbenchPreferences.mockRejectedValueOnce(new Error('offline'))
  const vm = harness(); await flushPromises()
  expect(vm.layout).toEqual(initial); expect(cached()).toEqual(initial)
  expect(vm.notice).toBe('暂未与服务器同步，已使用本机布局')
  expect(saveWorkbenchPreferences).not.toHaveBeenCalled()
  vm.begin(); expect(vm.draft).toEqual(initial)
})
it('坞排序通过共享偏好事件即时生效，历史键随防抖 PUT 保留', async () => {
  vi.useFakeTimers(); getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  harness(); await flushPromises()
  const Preference = defineComponent({setup: () => useWorkbenchPreference(DOCK_ORDER_KEY, raw => JSON.parse(raw)), template: '<div/>'})
  const pref = mount(Preference); wrappers.push(pref)
  pref.vm.save(['work-log', 'old-ungranted', 'todo-list'])
  expect(cached().dock.order).toEqual(['work-log', 'old-ungranted', 'todo-list'])
  await vi.advanceTimersByTimeAsync(800)
  expect(saveWorkbenchPreferences.mock.calls[0][0].payload.dock.order).toEqual(['work-log', 'old-ungranted', 'todo-list'])
})
it('覆盖冲突返回 400 时错误出现在弹窗内并保留草稿', async () => {
  const w = mount(WorkbenchPanel, {attachTo: document.body, props: {source: 'backend', featureCodes: ['APP_HEALTH_RECORD'], tools: [{key: 'health-record', featureCode: 'APP_HEALTH_RECORD'}]}, global: {stubs: {HealthCard: {template: '<div/>'}}}})
  wrappers.push(w); await flushPromises()
  await w.get('.wb-heading [aria-pressed]').trigger('click')
  await w.get('[aria-label="删除健康组件"]').trigger('click')
  saveWorkbenchPreferences.mockRejectedValueOnce(conflictError(3)).mockRejectedValueOnce(fail(400))
  await w.get('.wb-heading [aria-pressed]').trigger('click'); await flushPromises()
  const overwrite = [...document.querySelectorAll('.wb-conflict-dialog button')].find(button => button.textContent === '覆盖云端')
  expect(overwrite.classList.contains('wb-conflict-primary')).toBe(true)
  expect(overwrite.classList.contains('wb-conflict-action')).toBe(true)
  overwrite.click()
  await flushPromises()
  expect(document.querySelector('.wb-conflict-dialog [role="alert"]').textContent).toContain('校验未通过')
  expect(w.find('[aria-label="添加健康组件"]').exists()).toBe(true)
  expect(w.find('.wb-organize').exists()).toBe(true)
})
it('真实冲突弹窗聚焦使用云端、Tab 循环；Esc 关闭保留草稿并恢复完成按钮焦点', async () => {
  const content = {template: '<div>卡内容</div>'}
  const w = mount(WorkbenchPanel, {attachTo: document.body, props: {source: 'backend', featureCodes: ['APP_HEALTH_RECORD'], tools: [{key: 'health-record', featureCode: 'APP_HEALTH_RECORD'}]}, global: {stubs: {TodoCard: content, HealthCard: content}}})
  wrappers.push(w); await flushPromises()
  const finish = w.get('.wb-heading [aria-pressed]'); await finish.trigger('click')
  await w.get('[aria-label="删除健康组件"]').trigger('click')
  saveWorkbenchPreferences.mockRejectedValueOnce(conflictError(3))
  finish.element.focus(); await finish.trigger('click'); await flushPromises(); await nextTick()
  const dialog = document.querySelector('.wb-conflict-dialog')
  expect(dialog.textContent).toContain('2026-11-11 13:00:00'); expect(dialog.textContent).toContain('可见卡片：6 张')
  expect(document.activeElement.textContent).toBe('使用云端')
  const buttons = [...dialog.querySelectorAll('button:not(:disabled)')]
  buttons.at(-1).focus(); buttons.at(-1).dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true, cancelable: true}))
  expect(document.activeElement).toBe(buttons[0])
  document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true})); await flushPromises()
  expect(w.findComponent(WorkbenchConflictDialog).exists()).toBe(false)
  expect(w.find('.wb-organize').exists()).toBe(true); expect(w.find('[aria-label="添加健康组件"]').exists()).toBe(true)
  expect(document.activeElement).toBe(finish.element)
})

it.each([null, 500, 503])('完成 PUT 在途卸载后错误 %s 仍保存已提交卡片并标记 pendingCards', async status => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises()
  const wait = pendingPromise(); saveWorkbenchPreferences.mockReturnValueOnce(wait.promise)
  vm.begin(); vm.draft.cards.find(card => card.id === 'health').hidden = true
  const finishing = vm.finish()
  expect(saveWorkbenchPreferences).toHaveBeenCalledOnce()
  // 后续草稿变化不能污染提交时冻结的快照。
  vm.draft.cards.find(card => card.id === 'fuel').hidden = true
  wrappers.pop().unmount()
  wait.reject(status ? fail(status) : new Error('offline')); await finishing
  expect(marker()).toEqual({uploaded: true, version: 2, pending: true, pendingCards: true})
  expect(cached().cards.find(card => card.id === 'health').hidden).toBe(true)
  expect(cached().cards.find(card => card.id === 'fuel').hidden).toBe(false)
  const restored = harness(); await flushPromises()
  expect(saveWorkbenchPreferences).toHaveBeenCalledTimes(2)
  expect(restored.version).toBe(3); expect(marker().pending).toBe(false)
})
it('完成 PUT 在途卸载后成功仍更新缓存和服务端版本', async () => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises()
  const wait = pendingPromise(); saveWorkbenchPreferences.mockReturnValueOnce(wait.promise)
  vm.begin(); vm.draft.cards.find(card => card.id === 'health').hidden = true
  const finishing = vm.finish(); wrappers.pop().unmount()
  wait.resolve(reply(doc(3, true))); await finishing
  expect(marker()).toEqual({uploaded: true, version: 3, pending: false})
  expect(cached().cards.find(card => card.id === 'health').hidden).toBe(true)
})
it('同账号重挂载等待旧 PUT 确认，随后以确认版本编辑并保留前一次修改', async () => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const first = harness(); await flushPromises()
  const wait = pendingPromise()
  saveWorkbenchPreferences.mockReturnValueOnce(wait.promise)
  first.begin(); first.draft.cards.find(card => card.id === 'health').hidden = true
  const finishing = first.finish()
  wrappers.pop().unmount()
  getWorkbenchPreferences.mockRejectedValueOnce(new Error('offline'))

  const second = harness(); await flushPromises()
  expect(second.busy).toBe(true)
  expect(getWorkbenchPreferences).toHaveBeenCalledOnce()
  second.begin()
  expect(second.draft).toBeNull()

  wait.resolve(reply(doc(3, true))); await finishing; await flushPromises()
  expect(second.busy).toBe(false)
  second.begin()
  second.draft.cards.find(card => card.id === 'workLog').hidden = true
  await second.finish()
  expect(saveWorkbenchPreferences).toHaveBeenLastCalledWith(expect.objectContaining({
    version: 3,
    payload: expect.objectContaining({cards: expect.arrayContaining([
      expect.objectContaining({id: 'health', hidden: true}),
      expect.objectContaining({id: 'workLog', hidden: true})
    ])})
  }))
})
it('阅读时权限变化只改变投影，折叠坞同步时保留原始卡片坐标', async () => {
  vi.useFakeTimers()
  const saved = doc(2)
  getWorkbenchPreferences.mockResolvedValue(reply(saved))
  const w = mount(WorkbenchPanel, {props: {
    source: 'backend',
    featureCodes: ['APP_HEALTH_RECORD', 'APP_TODO_LIST'],
    tools: [{key: 'health-record', featureCode: 'APP_HEALTH_RECORD'}]
  }, global: {stubs: {HealthCard: {template: '<div/>'}, TodoCard: {template: '<div/>'}}}})
  wrappers.push(w); await flushPromises()
  await w.setProps({featureCodes: ['APP_HEALTH_RECORD']})
  dockChange(); await vi.advanceTimersByTimeAsync(800)

  expect(saveWorkbenchPreferences).toHaveBeenCalledOnce()
  expect(saveWorkbenchPreferences.mock.calls[0][0].payload.cards).toEqual(saved.payload.cards)
  expect(saveWorkbenchPreferences.mock.calls[0][0].payload.dock.collapsed).toBe(true)
})
it.each(['success', 'offline', '5xx'])('卸载后换账号，旧 PUT %s 不改任一账号缓存', async result => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises()
  const wait = pendingPromise(); saveWorkbenchPreferences.mockReturnValueOnce(wait.promise)
  vm.begin(); vm.draft.cards.find(card => card.id === 'health').hidden = true
  const finishing = vm.finish(); wrappers.pop().unmount()
  writeAuthState(localStorage, {token: 'another-token', user: {id: '3'}})
  const other = JSON.stringify(doc(8).payload)
  localStorage.setItem(`${WORKBENCH_GRID_KEY}:3`, other)
  const before = localStorage.getItem(key(WORKBENCH_GRID_KEY))
  if (result === 'success') wait.resolve(reply(doc(3, true)))
  else wait.reject(result === 'offline' ? new Error('offline') : fail(503))
  await finishing
  expect(localStorage.getItem(`${WORKBENCH_GRID_KEY}:3`)).toBe(other)
  expect(localStorage.getItem(`${WORKBENCH_SYNC_KEY}:3`)).toBeNull()
  expect(localStorage.getItem(key(WORKBENCH_GRID_KEY))).toBe(before)
  expect(marker()).toEqual({uploaded: true, version: 2, pending: false})
})
it.each(['success', 'offline'])('GET 在途完成等待 %s 后只提交一次且使用原版本', async result => {
  getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const vm = harness(); await flushPromises()
  const wait = pendingPromise(); getWorkbenchPreferences.mockReturnValueOnce(wait.promise)
  const loading = vm.reload(true)
  vm.begin(); vm.draft.cards.find(card => card.id === 'health').hidden = true
  const finishing = vm.finish(); await vm.finish()
  expect(vm.waitingForSync).toBe(true); expect(vm.busy).toBe(true)
  expect(saveWorkbenchPreferences).not.toHaveBeenCalled()
  if (result === 'success') wait.resolve(reply(doc(3)))
  else wait.reject(new Error('offline'))
  await loading; await finishing
  expect(saveWorkbenchPreferences).toHaveBeenCalledOnce()
  expect(saveWorkbenchPreferences.mock.calls[0][0]).toMatchObject({version: 2, payload: {cards: expect.arrayContaining([expect.objectContaining({id: 'health', hidden: true})])}})
  expect(vm.waitingForSync).toBe(false); expect(vm.busy).toBe(false)
})
it('初次 GET 在途点击完成，按钮显示正在同步并禁用，结束后自动提交', async () => {
  const wait = pendingPromise(); getWorkbenchPreferences.mockReturnValueOnce(wait.promise)
  const w = mount(WorkbenchPanel, {props: {source: 'backend', featureCodes: ['APP_HEALTH_RECORD'], tools: [{key: 'health-record', featureCode: 'APP_HEALTH_RECORD'}]}, global: {stubs: {HealthCard: {template: '<div/>'}}}})
  wrappers.push(w)
  const finish = w.get('.wb-heading [aria-pressed]')
  await finish.trigger('click'); await w.get('[aria-label="删除健康组件"]').trigger('click')
  await finish.trigger('click')
  expect(finish.text()).toBe('正在同步…'); expect(finish.element.disabled).toBe(true)
  expect(saveWorkbenchPreferences).not.toHaveBeenCalled()
  wait.resolve(reply(doc(0))); await flushPromises()
  expect(saveWorkbenchPreferences).toHaveBeenCalledOnce()
  expect(finish.element.disabled).toBe(false); expect(w.find('.wb-organize').exists()).toBe(false)
})
it('纯坞待同步 GET 发现云端已变，采用云端并提示', async () => {
  localStorage.setItem(key(WORKBENCH_GRID_KEY), JSON.stringify(doc(2, false, {collapsed: true, order: ['local']}).payload))
  localStorage.setItem(key(WORKBENCH_SYNC_KEY), JSON.stringify({uploaded: true, version: 2, pending: true, pendingCards: false}))
  getWorkbenchPreferences.mockResolvedValue(reply(doc(3)))
  const vm = harness(); await flushPromises()
  expect(vm.notice).toBe('应用坞设置已按其他设备的最新版本更新')
  expect(vm.layout.dock).toEqual({collapsed: false, order: []})
  expect(marker().pending).toBe(false); expect(saveWorkbenchPreferences).not.toHaveBeenCalled()
})
it('坞后台 409 的更新提示渲染为非阻塞状态条', async () => {
  vi.useFakeTimers(); getWorkbenchPreferences.mockResolvedValue(reply(doc(2)))
  const w = mount(WorkbenchPanel, {props: {source: 'backend', featureCodes: ['APP_HEALTH_RECORD'], tools: [{key: 'health-record', featureCode: 'APP_HEALTH_RECORD'}]}, global: {stubs: {HealthCard: {template: '<div/>'}}}})
  wrappers.push(w); await flushPromises()
  saveWorkbenchPreferences.mockRejectedValueOnce(conflictError(3))
  dockChange(); await vi.advanceTimersByTimeAsync(800)
  expect(w.get('.wb-sync-notice[role="status"]').text()).toBe('应用坞设置已按其他设备的最新版本更新')
  expect(w.findComponent(WorkbenchConflictDialog).exists()).toBe(false)
})
