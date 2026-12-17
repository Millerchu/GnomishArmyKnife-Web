// @vitest-environment happy-dom

import {flushPromises, mount} from '@vue/test-utils'
import {nextTick} from 'vue'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import WorkLog from '../WorkLog.vue'
import {alertDialog, confirmDialog} from '@/components/systemDialog'
import {listDataDictionaryOptionsByUsage} from '@/api/dataDictionary'
import {
  completeWorkLogItem,
  createWorkLog,
  createWorkLogProject,
  deleteWorkLog,
  getWorkLogDetail,
  listUnfinishedWorkItems,
  listWorkLogs,
  updateWorkLog
} from '@/api/workLog'

const routerPush = vi.fn()
const registerRouteLeave = vi.fn()
const mountedWrappers = []

function createMemoryStorage() {
  const storedValues = new Map()
  return {
    get length() {
      return storedValues.size
    },
    clear() {
      storedValues.clear()
    },
    getItem(key) {
      return storedValues.has(key) ? storedValues.get(key) : null
    },
    key(index) {
      return [...storedValues.keys()][index] ?? null
    },
    removeItem(key) {
      storedValues.delete(key)
    },
    setItem(key, value) {
      storedValues.set(key, String(value))
    }
  }
}

vi.mock('vue-router', () => ({
  useRouter: () => ({push: routerPush}),
  onBeforeRouteLeave: (guard) => registerRouteLeave(guard)
}))

vi.mock('@/api/dataDictionary', () => ({
  listDataDictionaryOptionsByUsage: vi.fn()
}))

vi.mock('@/api/workLog', () => ({
  completeWorkLogItem: vi.fn(),
  createWorkLog: vi.fn(),
  createWorkLogProject: vi.fn(),
  deleteWorkLog: vi.fn(),
  getWorkLogDetail: vi.fn(),
  listUnfinishedWorkItems: vi.fn(),
  listWorkLogs: vi.fn(),
  updateWorkLog: vi.fn()
}))

vi.mock('@/components/systemDialog', () => ({
  alertDialog: vi.fn(), confirmDialog: vi.fn()
}))

const dictionaryOptionsByField = {
  typeCodes: [
    {
      itemCode: 'normal',
      itemLabel: '正常工作',
      itemValue: 'NORMAL',
      isDefault: true,
      sortNo: 1
    },
    {
      itemCode: 'overtime',
      itemLabel: '加班',
      itemValue: 'OVERTIME',
      isDefault: false,
      sortNo: 2
    },
    {
      itemCode: 'leave',
      itemLabel: '请假',
      itemValue: 'LEAVE',
      isDefault: false,
      sortNo: 3
    }
  ],
  location: [
    {
      itemCode: 'office',
      itemLabel: '办公室',
      itemValue: 'OFFICE',
      isDefault: true,
      sortNo: 1
    },
    {
      itemCode: 'home',
      itemLabel: '居家',
      itemValue: '居家',
      isDefault: false,
      sortNo: 2
    }
  ],
  projectCode: [
    {
      itemCode: 'project_alpha',
      itemLabel: '项目 Alpha',
      itemValue: 'PROJECT_ALPHA',
      isDefault: true,
      sortNo: 1
    },
    {
      itemCode: 'leave',
      itemLabel: '请假',
      itemValue: 'LEAVE',
      isDefault: false,
      sortNo: 2
    }
  ]
}

const editLogDetail = {
  id: 88,
  userId: '1001',
  logDate: '2026-07-10',
  typeCodes: ['NORMAL'],
  location: 'OFFICE',
  projectCode: 'PROJECT_ALPHA',
  workItem: '编辑前的工作内容',
  status: 'UNFINISHED',
  zentaoNo: 'ZEN-88',
  personDay: 0,
  overtimeHours: 1.5,
  offWorkTime: '19:30:00',
  businessTripAllowanceScene: null,
  businessTripAllowanceAmount: 0,
  businessTripReimbursed: false,
  remark: '编辑前的备注'
}

function buildApiResponse(payload) {
  return {
    data: {
      code: '0',
      message: 'success',
      data: payload
    }
  }
}

function createDeferred() {
  let resolvePromise
  let rejectPromise
  const promise = new Promise((resolve, reject) => {
    resolvePromise = resolve
    rejectPromise = reject
  })
  return {
    promise,
    resolve: resolvePromise,
    reject: rejectPromise
  }
}

function getDialogPanel() {
  return document.body.querySelector('.mac-dialog-panel.work-log-dialog')
}

function dispatchEscape() {
  document.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    cancelable: true
  }))
}

function expectDialogSubmissionLock(panel, locked) {
  expect(panel.querySelector('.mac-window-dot.close').disabled).toBe(locked)
  expect(panel.querySelector('.mac-window-dot.minimize').disabled).toBe(locked)
  expect(panel.querySelector('.mac-window-dot.zoom').disabled).toBe(false)
  expect(panel.querySelector('.mac-dialog-actions button[type="submit"]').disabled).toBe(locked)
}

async function mountWorkLog() {
  const wrapper = mount(WorkLog, {
    attachTo: document.body,
    global: {
      stubs: {
        transition: true
      }
    }
  })
  mountedWrappers.push(wrapper)
  await flushPromises()

  return wrapper
}

async function mountWorkLogAndOpenCreateDialog() {
  const wrapper = await mountWorkLog()

  const createButton = wrapper.findAll('button')
    .find((buttonWrapper) => buttonWrapper.text() === '新增')
  expect(createButton).toBeDefined()
  await createButton.trigger('click')
  await nextTick()
  await nextTick()

  return wrapper
}

async function fillValidCreateForm(panel, workItem = '完成 MacDialog 提交集成验证') {
  const form = panel.querySelector('form#work-log-dialog-form')
  const logDateInput = form.querySelector('input[type="date"]')
  const personDayInput = form.querySelector('.work-item-person-day')
  const workItemInput = form.querySelector('.work-item-input-row input')
  const submitButton = panel.querySelector('.mac-dialog-actions button[type="submit"]')

  logDateInput.value = '2026-07-10'
  logDateInput.dispatchEvent(new Event('input', {bubbles: true}))
  personDayInput.value = '0'
  personDayInput.dispatchEvent(new Event('input', {bubbles: true}))
  workItemInput.value = workItem
  workItemInput.dispatchEvent(new Event('input', {bubbles: true}))
  await nextTick()

  return {
    form,
    submitButton,
    workItemInput
  }
}

async function openEditDialog(wrapper) {
  await wrapper.vm.openEditDialog({
    id: editLogDetail.id,
    logDate: editLogDetail.logDate
  })
  await nextTick()
  await nextTick()
  return getDialogPanel()
}

beforeEach(() => {
  vi.stubGlobal('localStorage', createMemoryStorage())
  localStorage.setItem('user', JSON.stringify({
    id: '1001',
    username: 'component-test-user'
  }))
  vi.resetAllMocks()
  confirmDialog.mockResolvedValue(true)
  listDataDictionaryOptionsByUsage.mockImplementation(({bizFieldCode}) => {
    return Promise.resolve(buildApiResponse(dictionaryOptionsByField[bizFieldCode] || []))
  })
  createWorkLog.mockImplementation((payload) => Promise.resolve(buildApiResponse({
    id: 501,
    overtimeHours: 0,
    businessTripAllowanceAmount: 0,
    ...payload
  })))
  createWorkLogProject.mockImplementation(({projectName}) => Promise.resolve(buildApiResponse({
    itemCode: 'custom_project',
    itemLabel: projectName,
    itemValue: projectName,
    isDefault: false,
    sort: 3
  })))
  deleteWorkLog.mockResolvedValue(buildApiResponse(null))
  getWorkLogDetail.mockResolvedValue(buildApiResponse(editLogDetail))
  listUnfinishedWorkItems.mockResolvedValue(buildApiResponse([]))
  listWorkLogs.mockResolvedValue(buildApiResponse([]))
  updateWorkLog.mockImplementation((id, payload) => Promise.resolve(buildApiResponse({
    ...editLogDetail,
    ...payload,
    id
  })))
})

afterEach(() => {
  while (mountedWrappers.length > 0) {
    mountedWrappers.pop().unmount()
  }
  document.body.innerHTML = ''
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('WorkLog MacDialog integration', () => {
  it('guards route changes for unsaved project search, including while minimized', async () => {
    const wrapper = await mountWorkLog()
    const panel = await openEditDialog(wrapper)
    const guard = registerRouteLeave.mock.lastCall[0]
    expect(await guard()).toBe(true)
    expect(confirmDialog).not.toHaveBeenCalled()

    wrapper.vm.projectSearchText = '尚未选定的新项目'
    panel.querySelector('.mac-window-dot.minimize').click()
    await flushPromises()
    confirmDialog.mockResolvedValueOnce(false)
    expect(await guard()).toBe(false)
    expect(confirmDialog).toHaveBeenCalledWith('放弃未保存的更改？', expect.any(Object))
    expect(wrapper.vm.projectSearchText).toBe('尚未选定的新项目')
    expect(await guard()).toBe(true)
  })

  it('captures a clean baseline when another record replaces a minimized editor', async () => {
    const wrapper = await mountWorkLog()
    const panel = await openEditDialog(wrapper)
    wrapper.vm.form.remark = '尚未保存的旧日志备注'
    panel.querySelector('.mac-window-dot.minimize').click()
    await flushPromises()

    const secondLog = {...editLogDetail, id: 89, remark: '另一条日志备注'}
    getWorkLogDetail.mockResolvedValueOnce(buildApiResponse(secondLog))
    await wrapper.vm.openEditDialog(secondLog)
    await flushPromises()

    expect(getDialogPanel().querySelector('textarea').value).toBe(secondLog.remark)
    getDialogPanel().querySelector('.mac-window-dot.close').click()
    await flushPromises()
    expect(document.body.querySelector('.mac-dialog-confirm-card')).toBeNull()
    expect(wrapper.vm.showDialog).toBe(false)
  })

  it('moves a legacy log-level zentao number into the editable first item', async () => {
    const wrapper = await mountWorkLog()
    const panel = await openEditDialog(wrapper)
    expect(panel.querySelector('.work-item-zentao-input').value).toBe('ZEN-88')

    wrapper.vm.addWorkItem()
    Object.assign(wrapper.vm.form.workItems[1], {content: '新增工作条目', zentaoNo: 'ZEN-89'})
    await nextTick()
    await wrapper.vm.submitDialog()

    expect(updateWorkLog).toHaveBeenLastCalledWith(editLogDetail.id, expect.objectContaining({
      zentaoNo: 'ZEN-88,ZEN-89',
      workItems: [expect.objectContaining({zentaoNo: 'ZEN-88'}), expect.objectContaining({zentaoNo: 'ZEN-89'})]
    }))

    await openEditDialog(wrapper)
    wrapper.vm.form.workItems[0].zentaoNo = ''
    await nextTick()
    await wrapper.vm.submitDialog()

    expect(updateWorkLog).toHaveBeenLastCalledWith(editLogDetail.id, expect.objectContaining({
      zentaoNo: '',
      workItems: [expect.objectContaining({zentaoNo: ''})]
    }))
  })

  it('reports a failed dictionary sync in the shared page header', async () => {
    listDataDictionaryOptionsByUsage.mockRejectedValue(new Error('dictionary unavailable'))
    const wrapper = await mountWorkLog()

    expect(wrapper.get('.app-page-header').text()).toContain('字典未就绪')
  })

  it('shows the current week range in weekly statistics and omits it from the header', async () => {
    const wrapper = await mountWorkLog()

    expect(wrapper.get('.app-page-header').text()).not.toContain('当前周')
    expect(wrapper.find('.week-stats-panel .calendar-range-badge').text()).toContain('当前周')
  })

  it('opens day details with a single tap in the mobile viewport', async () => {
    const matchMediaMock = vi.fn(() => ({matches: true}))
    vi.stubGlobal('matchMedia', matchMediaMock)
    listWorkLogs.mockResolvedValue(buildApiResponse([
      {
        id: 930,
        userId: '1001',
        logDate: '2026-07-15',
        typeCodes: ['NORMAL'],
        location: 'OFFICE',
        projectCode: 'PROJECT_ALPHA',
        workItem: '移动端单击查看',
        personDay: 1,
        overtimeHours: 0
      }
    ]))
    const wrapper = await mountWorkLog()

    await wrapper.vm.handleDayClick('2026-07-15')
    await flushPromises()

    expect(matchMediaMock).toHaveBeenCalledWith('(max-width: 720px)')
    const detailPanel = document.body.querySelector('.work-log-day-detail-dialog')
    expect(detailPanel).not.toBeNull()
    expect(detailPanel.classList.contains('mobile-presentation-sheet')).toBe(true)
  })

  it('exposes readable keyboard semantics for week and month calendar days', async () => {
    const wrapper = await mountWorkLog()
    const weekDay = wrapper.find('.day-card')

    expect(weekDay.attributes('role')).toBe('button')
    expect(weekDay.attributes('tabindex')).toBe('0')
    expect(weekDay.attributes('aria-label')).toContain('暂无日志')

    await wrapper.vm.switchCalendarView('month')
    await flushPromises()
    const currentMonthDay = wrapper.findAll('.month-day-card')
      .find((day) => day.attributes('aria-disabled') !== 'true')

    expect(currentMonthDay).toBeDefined()
    expect(currentMonthDay.attributes('role')).toBe('button')
    expect(currentMonthDay.attributes('tabindex')).toBe('0')
    expect(currentMonthDay.attributes('aria-label')).toContain('暂无日志')
  })

  it('keeps current-date location, range navigation, create, and annual list actions in the top toolbar', async () => {
    const wrapper = await mountWorkLog()

    expect(wrapper.find('.actions').findAll('button').map((button) => button.text())).toEqual([
      '定位当前',
      '上一周',
      '下一周',
      '新增',
      '年度列表'
    ])
  })

  it('locates today and resets the visible range in both week and month views', async () => {
    const wrapper = await mountWorkLog()
    const currentDate = new Date()
    const today = [
      currentDate.getFullYear(),
      `${currentDate.getMonth() + 1}`.padStart(2, '0'),
      `${currentDate.getDate()}`.padStart(2, '0')
    ].join('-')

    await wrapper.vm.changeWeek(-2)
    await flushPromises()
    expect(wrapper.vm.selectedDate).not.toBe(today)

    await wrapper.vm.locateCurrentDate()
    await flushPromises()
    expect(wrapper.vm.selectedDate).toBe(today)
    expect(wrapper.find('.day-card.active').attributes('aria-label')).toContain(today)

    await wrapper.vm.switchCalendarView('month')
    await wrapper.vm.changeMonth(-2)
    await flushPromises()
    expect(wrapper.vm.selectedDate).not.toBe(today)

    await wrapper.vm.locateCurrentDate()
    await flushPromises()
    expect(wrapper.vm.selectedDate).toBe(today)
    expect(wrapper.find('.month-day-card.active').attributes('aria-label')).toContain(today)
  })

  it('groups the mobile annual list by month', async () => {
    const currentYear = new Date().getFullYear()
    listWorkLogs.mockImplementation(({startDate}) => Promise.resolve(buildApiResponse(
      startDate === `${currentYear}-01-01`
        ? [
            {...editLogDetail, id: 101, logDate: `${currentYear}-07-10`},
            {...editLogDetail, id: 102, logDate: `${currentYear}-07-03`},
            {...editLogDetail, id: 103, logDate: `${currentYear}-06-28`}
          ]
        : []
    )))
    const wrapper = await mountWorkLog()

    await wrapper.vm.toggleYearList()
    await flushPromises()

    const groups = wrapper.findAll('.year-log-group')
    expect(groups).toHaveLength(2)
    expect(groups[0].find('.year-log-group-head').text()).toContain(`${currentYear} 年 7 月`)
    expect(groups[0].findAll('.mobile-log-card')).toHaveLength(2)
    expect(groups[1].find('.year-log-group-head').text()).toContain(`${currentYear} 年 6 月`)
  })

  it('renders the create form and footer submit button in the teleported MacDialog', async () => {
    const wrapper = await mountWorkLogAndOpenCreateDialog()

    const panel = document.body.querySelector('.mac-dialog-panel.work-log-dialog')
    expect(panel).not.toBeNull()
    expect(panel.querySelector('.mac-dialog-title').textContent).toBe('新增工作日志')
    expect(panel.classList.contains('mobile-presentation-full-screen')).toBe(true)

    const form = panel.querySelector('form#work-log-dialog-form')
    const submitButton = panel.querySelector('.mac-dialog-actions button[type="submit"]')
    expect(form).not.toBeNull()
    expect(submitButton).not.toBeNull()
    expect(submitButton.getAttribute('form')).toBe('work-log-dialog-form')
    expect(form.contains(submitButton)).toBe(false)

    const fieldLabels = [...form.querySelectorAll('.form-field > span')]
      .map((label) => label.textContent.trim())
    expect(fieldLabels).toEqual(expect.arrayContaining([
      '日期（当天基本信息）',
      '工作内容总人天',
      '日志类型',
      '禅道号（自动汇总）',
      '地点（当天共用）',
      '所属项目',
      '工作内容',
      '备注'
    ]))
    expect(form.querySelectorAll('.work-item-status-segment .work-status-option')).toHaveLength(2)
  })

  it('keeps the footer focused on the single submit action', async () => {
    await mountWorkLogAndOpenCreateDialog()

    const footerButtons = document.body.querySelectorAll(
      '.mac-dialog-panel.work-log-dialog .mac-dialog-actions button'
    )
    expect(footerButtons).toHaveLength(1)
    expect(footerButtons[0].type).toBe('submit')
  })

  it('locks location and project to home and leave when leave is selected', async () => {
    const wrapper = await mountWorkLogAndOpenCreateDialog()
    const panel = getDialogPanel()
    const form = panel.querySelector('form#work-log-dialog-form')
    const locationSelect = form.querySelector('select')
    const projectInput = form.querySelector('#work-log-project-input')

    wrapper.vm.form.typeCodes = ['LEAVE']
    await nextTick()

    expect(panel.querySelector('.multi-select-tag').textContent).toContain('请假')
    expect(locationSelect.value).toBe('居家')
    expect(projectInput.value).toBe('请假')
    expect(locationSelect.disabled).toBe(true)
    expect(projectInput.disabled).toBe(true)
    expect(form.textContent).toContain('请假日志固定为居家')
    expect(form.textContent).toContain('请假日志固定归属“请假”项目')
  })

  it('submits leave without work content but still rejects an empty ordinary log', async () => {
    const wrapper = await mountWorkLogAndOpenCreateDialog()
    await flushPromises()
    await nextTick()
    await wrapper.vm.submitDialog()
    expect(createWorkLog).not.toHaveBeenCalled()
    wrapper.vm.form.typeCodes = ['LEAVE']
    await nextTick()
    expect(getDialogPanel().textContent).toContain('工作内容（选填）')
    await nextTick()
    await wrapper.vm.submitDialog()
    expect(createWorkLog).toHaveBeenCalledWith(expect.objectContaining({
      typeCodes: ['LEAVE'], workItems: [], workItem: '', projectCode: 'LEAVE', location: '居家'
    }))
  })

  it('prefills only affiliation fields from the latest previous-day log and establishes a clean form baseline', async () => {
    listWorkLogs.mockImplementation(({startDate, endDate}) => Promise.resolve(buildApiResponse(
      startDate === endDate ? [
        {...editLogDetail, id: 9, updatedAt: '2026-10-02T10:00:00'},
        {...editLogDetail, id: 10, updatedAt: '2026-10-02T12:00:00', location: '居家', typeCodes: ['LEAVE']}
      ] : []
    )))
    const wrapper = await mountWorkLog()
    wrapper.vm.selectDay('2026-01-01')
    await wrapper.vm.openCreateDialog()
    await flushPromises()
    expect(listWorkLogs).toHaveBeenCalledWith({startDate: '2025-12-31', endDate: '2025-12-31'})
    expect(wrapper.vm.form.typeCodes).toEqual(['LEAVE'])
    expect(wrapper.vm.form.projectCode).toBe('LEAVE')
    expect(wrapper.vm.form.location).toBe('居家')
    expect(wrapper.vm.form.workItems[0].content).toBe('')
    expect(wrapper.vm.form.remark).toBe('')
    expect(wrapper.vm.form.businessTripReimbursed).toBe(false)
    dispatchEscape()
    await flushPromises()
    expect(confirmDialog).not.toHaveBeenCalled()
  })

  it('falls back to defaults when the previous-day lookup fails', async () => {
    const wrapper = await mountWorkLog()
    listWorkLogs.mockImplementation(({startDate, endDate}) => startDate === '2025-12-31' && endDate === startDate
      ? Promise.reject(new Error('lookup failed')) : Promise.resolve(buildApiResponse([])))
    wrapper.vm.selectDay('2026-01-01')
    await wrapper.vm.openCreateDialog()
    await flushPromises()
    expect(wrapper.vm.formInitializing).toBe(false)
    expect(wrapper.vm.form.projectCode).toBe('PROJECT_ALPHA')
    expect(getDialogPanel().textContent).toContain('前一天日志加载失败')
  })

  it('keeps initialization locked until defaults arrive and preserves user fields after date changes', async () => {
    const wrapper = await mountWorkLog()
    const pending = createDeferred()
    listWorkLogs.mockImplementation(({startDate}) => startDate === '2025-12-31'
      ? pending.promise : Promise.resolve(buildApiResponse([])))
    wrapper.vm.selectDay('2026-01-01')
    const opening = wrapper.vm.openCreateDialog()
    await nextTick()
    expect(wrapper.vm.formInitializing).toBe(true)
    expectDialogSubmissionLock(getDialogPanel(), true)
    pending.resolve(buildApiResponse([{...editLogDetail, location: '居家'}]))
    await opening
    await flushPromises()
    expectDialogSubmissionLock(getDialogPanel(), false)
    expect(wrapper.vm.form.location).toBe('居家')
    wrapper.vm.form.location = 'OFFICE'
    const queryCountBeforeDateChange = listWorkLogs.mock.calls.length
    wrapper.vm.form.logDate = '2026-01-02'
    await nextTick()
    expect(wrapper.vm.form.location).toBe('OFFICE')
    expect(listWorkLogs.mock.calls.length).toBe(queryCountBeforeDateChange)
  })

  it('keeps current defaults when yesterday affiliation options have been disabled', async () => {
    const wrapper = await mountWorkLog()
    listWorkLogs.mockImplementation(({startDate}) => Promise.resolve(buildApiResponse(startDate === '2025-12-31'
      ? [{...editLogDetail, projectCode: 'DISABLED_PROJECT', location: 'DISABLED_LOCATION', typeCodes: ['DISABLED_TYPE']}] : [])))
    wrapper.vm.selectDay('2026-01-01')
    await wrapper.vm.openCreateDialog()
    await flushPromises()
    expect(wrapper.vm.form.projectCode).toBe('PROJECT_ALPHA')
    expect(wrapper.vm.form.location).toBe('OFFICE')
    expect(wrapper.vm.form.typeCodes).toEqual(['NORMAL'])
  })

  it('allows editing a leave log without content and never queries yesterday defaults', async () => {
    const wrapper = await mountWorkLog()
    getWorkLogDetail.mockResolvedValue(buildApiResponse({...editLogDetail, typeCodes: ['LEAVE'], workItem: '', workItems: []}))
    listWorkLogs.mockClear()
    await openEditDialog(wrapper)
    await nextTick()
    await wrapper.vm.submitDialog()
    expect(updateWorkLog).toHaveBeenCalledWith(88, expect.objectContaining({workItems: [], workItem: '', typeCodes: ['LEAVE']}))
    expect(listWorkLogs.mock.calls.every(([params]) => params.startDate !== '2026-07-09' || params.endDate !== '2026-07-09')).toBe(true)
  })

  it('does not let an obsolete previous-day response overwrite a reopened form', async () => {
    const wrapper = await mountWorkLog()
    const pending = createDeferred()
    const pendingDay = createDeferred()
    const pendingUnfinished = createDeferred()
    let pendingDayRequests = 0
    listUnfinishedWorkItems.mockImplementationOnce(() => pendingUnfinished.promise)
    listWorkLogs.mockImplementation(({startDate, endDate}) => {
      if (startDate === '2025-12-31' && endDate === startDate) return pending.promise
      // 仅首次打开弹窗时的当天人天查询挂起；重新打开后的“前一天默认值”查询直接返回。
      if (startDate === '2026-01-01' && endDate === startDate && pendingDayRequests++ === 0) return pendingDay.promise
      return Promise.resolve(buildApiResponse([]))
    })
    wrapper.vm.selectDay('2026-01-01')
    const initialOpen = wrapper.vm.openCreateDialog()
    await nextTick()
    wrapper.vm.showDialog = false
    await nextTick()
    wrapper.vm.selectDay('2026-01-02')
    await wrapper.vm.openCreateDialog()
    pending.resolve(buildApiResponse([{...editLogDetail, typeCodes: ['LEAVE']}]))
    pendingDay.resolve(buildApiResponse([{...editLogDetail, logDate: '2026-01-01', personDay: 0.6}]))
    pendingUnfinished.resolve(buildApiResponse([{id: 77, workItem: '旧弹窗候选'}]))
    await initialOpen
    await flushPromises()
    expect(wrapper.vm.form.logDate).toBe('2026-01-02')
    expect(wrapper.vm.form.typeCodes).toEqual(['NORMAL'])
    expect(wrapper.vm.form.projectCode).toBe('PROJECT_ALPHA')
    expect(wrapper.vm.formPersonDayMax).toBe(1)
    expect(wrapper.vm.unfinishedWorkItems).toEqual([])
  })

  it('marks empty weekends in both calendar views and shows accessible weekly completion icons', async () => {
    listWorkLogs.mockResolvedValue(buildApiResponse([{...editLogDetail, personDay: 1}]))
    const wrapper = await mountWorkLog()
    expect(wrapper.findAll('.day-card.weekend')).toHaveLength(2)
    expect(wrapper.findAll('.day-card.weekend .weekend-marker')).toHaveLength(2)
    const status = wrapper.find('.weekly-work-status')
    expect(status.attributes('aria-label')).toBe('未完成')
    expect(status.text()).toBe('○')
    await wrapper.vm.switchCalendarView('month')
    await flushPromises()
    expect(wrapper.findAll('.month-day-card.weekend').length).toBeGreaterThanOrEqual(8)
    expect(wrapper.findAll('.month-day-card.weekend .weekend-marker').length).toBeGreaterThanOrEqual(8)
  })

  it('refreshes the weekly completion icon after manually completing an unfinished item', async () => {
    let completed = false
    listWorkLogs.mockImplementation(() => Promise.resolve(buildApiResponse([{
      ...editLogDetail, personDay: 1,
      workItems: [{id: 701, content: '待完成事项', status: completed ? 'COMPLETED' : 'UNFINISHED'}]
    }])))
    completeWorkLogItem.mockImplementation(() => {
      completed = true
      return Promise.resolve(buildApiResponse(null))
    })
    const wrapper = await mountWorkLog()
    expect(wrapper.find('.weekly-work-status').attributes('aria-label')).toBe('未完成')
    await wrapper.vm.completeUnfinishedWorkItem({id: 701})
    await flushPromises()
    expect(wrapper.find('.weekly-work-status').attributes('aria-label')).toBe('已完成')
    expect(wrapper.find('.weekly-work-status').text()).toBe('✓')
    expect(createWorkLog).not.toHaveBeenCalled()
  })

  it('creates a missing project dictionary option and selects it immediately', async () => {
    const wrapper = await mountWorkLogAndOpenCreateDialog()
    const panel = getDialogPanel()
    const projectInput = panel.querySelector('#work-log-project-input')

    projectInput.value = '新建交付项目'
    projectInput.dispatchEvent(new Event('input', {bubbles: true}))
    await nextTick()

    const createOption = panel.querySelector('.project-combobox-create')
    expect(createOption.textContent).toContain('新增“新建交付项目”并选择')
    createOption.click()
    await flushPromises()

    expect(createWorkLogProject).toHaveBeenCalledWith({projectName: '新建交付项目'})
    expect(wrapper.vm.form.projectCode).toBe('新建交付项目')
    expect(projectInput.value).toBe('新建交付项目')
    expect(panel.textContent).toContain('已新增“新建交付项目”到项目数据字典')
  })

  it('submits a valid create form from the teleported footer button', async () => {
    await mountWorkLogAndOpenCreateDialog()

    const panel = getDialogPanel()
    const {form, submitButton} = await fillValidCreateForm(panel)

    expect(submitButton.form).toBe(form)
    expect(form.checkValidity()).toBe(true)
    submitButton.click()
    await flushPromises()

    expect(createWorkLog).toHaveBeenCalledTimes(1)
    expect(createWorkLog).toHaveBeenCalledWith(expect.objectContaining({
      userId: '1001',
      logDate: '2026-07-10',
      typeCodes: ['NORMAL'],
      location: 'OFFICE',
      projectCode: 'PROJECT_ALPHA',
      workItem: '完成 MacDialog 提交集成验证',
      status: 'COMPLETED',
      workItems: [{content: '完成 MacDialog 提交集成验证', status: 'COMPLETED', zentaoNo: '', personDay: 0}],
      personDay: 0
    }))
  })

  it('loads and submits edited fields from the teleported footer button', async () => {
    const wrapper = await mountWorkLog()
    const panel = await openEditDialog(wrapper)
    const form = panel.querySelector('form#work-log-dialog-form')
    const locationSelect = form.querySelector('select')
    const projectInput = form.querySelector('#work-log-project-input')
    const submitButton = panel.querySelector('.mac-dialog-actions button[type="submit"]')

    expect(getWorkLogDetail).toHaveBeenCalledWith(editLogDetail.id)
    expect(panel.querySelector('.mac-dialog-title').textContent).toBe('修改工作日志')
    expect(form.querySelector('input[type="date"]').value).toBe(editLogDetail.logDate)
    expect(form.querySelector('.work-item-person-day').value).toBe('0')
    expect(panel.querySelector('.multi-select-trigger').textContent).toContain('正常工作')
    expect(locationSelect.value).toBe(editLogDetail.location)
    expect(projectInput.value).toBe('项目 Alpha')
    expect(form.querySelector('.work-item-input-row input').value).toBe(editLogDetail.workItem)
    expect(form.querySelector('.zentao-summary-value').textContent.trim()).toBe(editLogDetail.zentaoNo)
    expect(form.querySelector('textarea[rows="2"]').value).toBe(editLogDetail.remark)
    expect(submitButton.form).toBe(form)
    expect(form.checkValidity()).toBe(true)

    submitButton.click()
    await flushPromises()

    expect(updateWorkLog).toHaveBeenCalledTimes(1)
    expect(updateWorkLog).toHaveBeenCalledWith(editLogDetail.id, expect.objectContaining({
      logDate: editLogDetail.logDate,
      typeCodes: editLogDetail.typeCodes,
      location: editLogDetail.location,
      projectCode: editLogDetail.projectCode,
      workItem: editLogDetail.workItem,
      status: editLogDetail.status,
      workItems: [{content: editLogDetail.workItem, status: editLogDetail.status, zentaoNo: editLogDetail.zentaoNo, personDay: editLogDetail.personDay}],
      zentaoNo: editLogDetail.zentaoNo,
      personDay: editLogDetail.personDay,
      offWorkTime: editLogDetail.offWorkTime,
      remark: editLogDetail.remark
    }))
    expect(wrapper.vm.showDialog).toBe(false)
    expect(getDialogPanel()).toBeNull()
  })

  it('closes the edit dialog from the left window close control', async () => {
    const wrapper = await mountWorkLog()
    const panel = await openEditDialog(wrapper)

    panel.querySelector('.mac-window-dot.close').click()
    await nextTick()
    await nextTick()

    expect(wrapper.vm.showDialog).toBe(false)
    expect(getDialogPanel()).toBeNull()
    expect(updateWorkLog).not.toHaveBeenCalled()
  })

  it('locks every close entry during a pending create and closes after success', async () => {
    const createRequest = createDeferred()
    createWorkLog.mockReturnValueOnce(createRequest.promise)
    const wrapper = await mountWorkLogAndOpenCreateDialog()
    const panel = getDialogPanel()
    const mask = panel.closest('.mac-dialog-mask')
    const {form, submitButton} = await fillValidCreateForm(panel, '等待提交成功的工作内容')

    expect(form.checkValidity()).toBe(true)
    submitButton.click()
    await nextTick()

    expect(createWorkLog).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.submitting).toBe(true)
    expectDialogSubmissionLock(panel, true)

    panel.querySelector('.mac-window-dot.zoom').click()
    await nextTick()
    expect(panel.classList.contains('maximized')).toBe(true)

    mask.click()
    dispatchEscape()
    await nextTick()

    expect(wrapper.vm.showDialog).toBe(true)
    expect(getDialogPanel()).toBe(panel)

    createRequest.resolve(buildApiResponse({
      id: 502,
      overtimeHours: 0,
      businessTripAllowanceAmount: 0,
      ...createWorkLog.mock.calls[0][0]
    }))
    await flushPromises()

    expect(wrapper.vm.submitting).toBe(false)
    expect(wrapper.vm.showDialog).toBe(false)
    expect(getDialogPanel()).toBeNull()
  })

  it('unlocks and preserves the create form after a rejected request', async () => {
    const createRequest = createDeferred()
    const requestError = new Error('create request failed')
    vi.mocked(alertDialog).mockClear()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    createWorkLog.mockReturnValueOnce(createRequest.promise)
    const wrapper = await mountWorkLogAndOpenCreateDialog()
    const panel = getDialogPanel()
    const {form, submitButton, workItemInput} = await fillValidCreateForm(
      panel,
      '提交失败后保留的工作内容'
    )

    expect(form.checkValidity()).toBe(true)
    submitButton.click()
    await nextTick()

    expect(createWorkLog).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.submitting).toBe(true)
    expectDialogSubmissionLock(panel, true)

    createRequest.reject(requestError)
    await flushPromises()

    expect(alertDialog).toHaveBeenCalledWith('新增日志失败')
    expect(wrapper.vm.submitting).toBe(false)
    expect(wrapper.vm.showDialog).toBe(true)
    expect(getDialogPanel()).toBe(panel)
    expectDialogSubmissionLock(panel, false)
    expect(workItemInput.value).toBe('提交失败后保留的工作内容')
  })

  it('adds numbered work items and submits an independent status for every item', async () => {
    await mountWorkLogAndOpenCreateDialog()
    const panel = getDialogPanel()
    const {form, submitButton} = await fillValidCreateForm(panel, '第一项工作')

    panel.querySelector('.work-item-add').click()
    await nextTick()
    const workItemRows = panel.querySelectorAll('.work-item-input-row')
    expect(workItemRows).toHaveLength(2)
    expect(workItemRows[0].querySelector('.work-item-index').textContent).toBe('1')
    expect(workItemRows[1].querySelector('.work-item-index').textContent).toBe('2')
    const secondInput = workItemRows[1].querySelector('input')
    secondInput.value = '第二项工作'
    secondInput.dispatchEvent(new Event('input', {bubbles: true}))
    const firstZentaoInput = workItemRows[0].querySelector('.work-item-zentao-input')
    firstZentaoInput.value = '6419'
    firstZentaoInput.dispatchEvent(new Event('input', {bubbles: true}))
    const secondZentaoInput = workItemRows[1].querySelector('.work-item-zentao-input')
    secondZentaoInput.value = '6420'
    secondZentaoInput.dispatchEvent(new Event('input', {bubbles: true}))
    workItemRows[1].querySelector('.work-status-option.is-unfinished').click()
    await nextTick()

    expect(panel.querySelector('.zentao-summary-value').textContent.trim()).toBe('6419,6420')

    expect(form.checkValidity()).toBe(true)
    submitButton.click()
    await flushPromises()

    expect(createWorkLog).toHaveBeenCalledWith(expect.objectContaining({
      workItem: '第一项工作\n第二项工作',
      status: 'UNFINISHED',
      workItems: [
        {content: '第一项工作', status: 'COMPLETED', zentaoNo: '6419', personDay: 0},
        {content: '第二项工作', status: 'UNFINISHED', zentaoNo: '6420', personDay: 0}
      ]
    }))
  })

  it('completes a candidate without submitting or filling the new log', async () => {
    listUnfinishedWorkItems.mockResolvedValueOnce(buildApiResponse([{
      id: 701,
      logDate: '2026-07-09',
      projectCode: 'PROJECT_ALPHA',
      workItem: '待完成内容',
      status: 'UNFINISHED'
    }]))
    completeWorkLogItem.mockResolvedValueOnce(buildApiResponse(null))
    await mountWorkLogAndOpenCreateDialog()
    await flushPromises()
    const panel = getDialogPanel()

    panel.querySelector('.unfinished-complete').click()
    await flushPromises()

    expect(completeWorkLogItem).toHaveBeenCalledWith(701)
    expect(panel.querySelector('.unfinished-option')).toBeNull()
    expect(panel.querySelector('.work-item-content-input').value).toBe('')
    expect(createWorkLog).not.toHaveBeenCalled()
  })

  it('quickly fills a new log from an unfinished work item', async () => {
    listUnfinishedWorkItems.mockResolvedValueOnce(buildApiResponse([
      {
        id: 701,
        logDate: '2026-07-09',
        projectCode: 'PROJECT_ALPHA',
        workItem: '结构树多选问题排查修复',
        status: 'UNFINISHED',
        zentaoNo: '6419'
      }
    ]))
    await mountWorkLogAndOpenCreateDialog()
    await flushPromises()
    const panel = getDialogPanel()
    const reuseButton = panel.querySelector('.unfinished-option')

    expect(listUnfinishedWorkItems).toHaveBeenCalledWith({limit: 20})
    expect(reuseButton.textContent).toContain('结构树多选问题排查修复')
    reuseButton.click()
    await nextTick()

    expect([...panel.querySelectorAll('.work-item-content-input')].map((input) => input.value)).toEqual([
      '结构树多选问题排查修复'
    ])
    expect(panel.querySelector('.work-item-zentao-input').value).toBe('6419')
    expect(panel.querySelector('.work-status-option.is-unfinished').getAttribute('aria-pressed')).toBe('true')

    panel.querySelector('.work-item-person-day').value = '0'
    panel.querySelector('.work-item-person-day').dispatchEvent(new Event('input', {bubbles: true}))
    panel.querySelector('.mac-dialog-actions button[type="submit"]').click()
    await flushPromises()

    expect(createWorkLog).toHaveBeenCalledWith(expect.objectContaining({
      projectCode: 'PROJECT_ALPHA',
      workItem: '结构树多选问题排查修复',
      status: 'UNFINISHED',
      workItems: [{content: '结构树多选问题排查修复', status: 'UNFINISHED', zentaoNo: '6419', personDay: 0}]
    }))
  })

  it('shows remaining daily person-day and blocks values above it', async () => {
    vi.mocked(alertDialog).mockClear()
    listWorkLogs.mockImplementation(({startDate}) => Promise.resolve(buildApiResponse(startDate === '2026-07-10' ? [{
      id: 901,
      userId: '1001',
      logDate: '2026-07-10',
      typeCodes: ['NORMAL'],
      location: 'OFFICE',
      projectCode: 'OTHER_PROJECT',
      workItem: '已有工作',
      personDay: 0.6,
      overtimeHours: 0
    }] : [])))
    const wrapper = await mountWorkLog()
    wrapper.vm.selectDay('2026-07-10')
    await wrapper.vm.openCreateDialog()
    await flushPromises()
    const panel = getDialogPanel()
    const personDayInput = panel.querySelector('.work-item-person-day')

    expect(personDayInput.max).toBe('0.4')
    expect(panel.querySelector('.field-hint').textContent).toContain('剩余 0.4 人天')
    await fillValidCreateForm(panel)
    personDayInput.value = '0.5'
    personDayInput.dispatchEvent(new Event('input', {bubbles: true}))
    expect(personDayInput.checkValidity()).toBe(false)
    await nextTick()
    await wrapper.vm.submitDialog()

    expect(createWorkLog).not.toHaveBeenCalled()
    expect(alertDialog).toHaveBeenCalledWith('当天剩余 0.4 人天，请调整人天投入')
  })


  it('ignores an obsolete person-day response after changing the edit date twice', async () => {
    const wrapper = await mountWorkLog()
    await wrapper.vm.openEditDialog(editLogDetail)
    const older = createDeferred()
    const latest = createDeferred()
    listWorkLogs.mockReturnValueOnce(older.promise).mockReturnValueOnce(latest.promise)

    wrapper.vm.form.logDate = '2026-07-10'
    const olderLoad = wrapper.vm.handleFormDateChange()
    wrapper.vm.form.logDate = '2026-07-11'
    const latestLoad = wrapper.vm.handleFormDateChange()
    await nextTick()
    expect(getDialogPanel().querySelector('button[type="submit"]').disabled).toBe(true)

    latest.resolve(buildApiResponse([{...editLogDetail, id: 902, logDate: '2026-07-11', personDay: 0.3}]))
    await latestLoad
    older.resolve(buildApiResponse([{...editLogDetail, id: 901, logDate: '2026-07-10', personDay: 0.8}]))
    await olderLoad
    await nextTick()

    expect(wrapper.vm.form.logDate).toBe('2026-07-11')
    expect(wrapper.vm.formPersonDayMax).toBe(0.7)
    expect(getDialogPanel().querySelector('.work-item-person-day').max).toBe('0.7')
  })

  it('opens month day details in a dialog and opens the selected log editor', async () => {
    const wrapper = await mountWorkLog()
    listWorkLogs.mockResolvedValue(buildApiResponse([
      {
        id: 910,
        userId: '1001',
        logDate: '2026-07-10',
        typeCodes: ['NORMAL', 'OVERTIME'],
        location: 'OFFICE',
        projectCode: 'PROJECT_ALPHA',
        workItem: '接口开发\n单元测试',
        personDay: 0.6,
        overtimeHours: 1
      },
      {
        id: 911,
        userId: '1001',
        logDate: '2026-07-10',
        typeCodes: ['NORMAL'],
        location: 'OFFICE',
        projectCode: 'PROJECT_BETA',
        workItem: '需求梳理',
        personDay: 0.4,
        overtimeHours: 0
      }
    ]))

    await wrapper.vm.openMonthDayDetail({
      date: '2026-07-10',
      inCurrentMonth: true
    })
    await flushPromises()

    const detailPanel = document.body.querySelector('.work-log-day-detail-dialog')
    const detailItems = [...detailPanel.querySelectorAll('.detail-item')]
    expect(detailPanel).not.toBeNull()
    expect(detailItems).toHaveLength(2)
    expect([...detailItems[0].querySelectorAll('.detail-work-list li > span:first-child')].map((item) => item.textContent)).toEqual([
      '接口开发',
      '单元测试'
    ])
    expect(detailItems[0].querySelector('.type-tone-overtime')).not.toBeNull()

    const addButton = detailPanel.querySelector('.day-detail-add-btn')
    addButton.dispatchEvent(new MouseEvent('click', {bubbles: true}))
    await flushPromises()
    expect(document.body.querySelector('.work-log-dialog .mac-dialog-title').textContent).toBe('新增工作日志')
    wrapper.vm.closeDialog()
    await nextTick()

    detailItems[1].querySelector('.detail-delete-btn').dispatchEvent(new MouseEvent('click', {bubbles: true}))
    await flushPromises()
    expect(confirmDialog).toHaveBeenCalledWith('PROJECT_BETA日志将被永久删除。', {
      title: '删除工作日志？',
      confirmText: '删除日志'
    })
    expect(deleteWorkLog).toHaveBeenCalledWith(911)
    expect(getWorkLogDetail).not.toHaveBeenCalled()

    const refreshedDetailItem = document.body.querySelector('.work-log-day-detail-dialog .detail-item')
    refreshedDetailItem.dispatchEvent(new MouseEvent('click', {bubbles: true}))
    await flushPromises()

    expect(getWorkLogDetail).toHaveBeenCalledWith(910)
    expect(document.body.querySelector('.mac-dialog-panel.work-log-dialog')).not.toBeNull()
    expect(document.body.querySelector('.work-log-day-detail-dialog')).not.toBeNull()

    wrapper.vm.closeDialog()
    await nextTick()
    expect(document.body.querySelector('.work-log-day-detail-dialog')).not.toBeNull()
  })

  it('shows de-duplicated zentao numbers only on populated weekly day cards', async () => {
    const currentDate = new Date()
    const logDate = [
      currentDate.getFullYear(),
      `${currentDate.getMonth() + 1}`.padStart(2, '0'),
      `${currentDate.getDate()}`.padStart(2, '0')
    ].join('-')
    listWorkLogs.mockResolvedValue(buildApiResponse([
      {
        id: 940,
        userId: '1001',
        logDate,
        typeCodes: ['NORMAL'],
        location: 'OFFICE',
        projectCode: 'PROJECT_ALPHA',
        workItem: '接口联调',
        zentaoNo: 'ZEN-201, ZEN-202',
        personDay: 0.5,
        overtimeHours: 0
      },
      {
        id: 941,
        userId: '1001',
        logDate,
        typeCodes: ['NORMAL'],
        location: 'OFFICE',
        projectCode: 'PROJECT_ALPHA',
        workItem: '回归测试',
        zentaoNo: 'ZEN-202，ZEN-203',
        personDay: 0.5,
        overtimeHours: 0
      }
    ]))

    const wrapper = await mountWorkLog()
    const dailyZentaoSummaries = wrapper.findAll('.daily-zentao-summary')

    expect(dailyZentaoSummaries).toHaveLength(1)
    expect(dailyZentaoSummaries[0].text()).toBe('禅道：ZEN-201、ZEN-202、ZEN-203')
  })

  it('excludes transit effort in week, month and day details while preserving the recorded log', async () => {
    const today = new Date()
    const logDate = [today.getFullYear(), `${today.getMonth() + 1}`.padStart(2, '0'), `${today.getDate()}`.padStart(2, '0')].join('-')
    listWorkLogs.mockResolvedValue(buildApiResponse([{
      ...editLogDetail,
      logDate,
      location: '出差在途',
      typeCodes: ['OUT_OF_CITY_BUSINESS_TRIP'],
      personDay: 0.6,
      workItem: '出差返程',
      workItems: [{content: '出差返程', status: 'COMPLETED', personDay: 0.6}],
      businessTripAllowanceAmount: 110
    }]))
    const wrapper = await mountWorkLog()
    const personDayCard = () => wrapper.findAll('.stats-card').find((card) => card.text().includes('人天总计'))

    expect(wrapper.vm.activeStats.personDayTotal).toBe(0)
    expect(personDayCard().get('.stats-metric-block strong').text()).toBe('0 人天')
    expect(wrapper.vm.daySummaryMap[logDate].personDayTotal).toBe(0)
    expect(wrapper.findAll('.weekly-report-project')).toHaveLength(0)

    await wrapper.vm.openDayDetail(logDate)
    await flushPromises()
    expect(wrapper.vm.detailLogCards[0].personDayTotal).toBe(0)
    expect(wrapper.vm.detailDayLogs[0].personDay).toBe(0.6)
    expect(wrapper.vm.detailLogCards[0].workItems[0].personDay).toBe(0.6)
    const detailPanel = document.body.querySelector('.work-log-day-detail-dialog')
    expect(detailPanel.textContent).toContain('出差返程')

    const monthButton = wrapper.findAll('button').find((button) => button.text() === '月视图')
    await monthButton.trigger('click')
    await flushPromises()
    expect(wrapper.vm.activeStats.personDayTotal).toBe(0)
    expect(personDayCard().get('.stats-metric-block strong').text()).toBe('0 人天')
    expect(wrapper.vm.monthSummaryMap[logDate].personDayTotal).toBe(0)
    expect(wrapper.vm.activeStats.businessTripAllowanceTotal).toBe(110)
  })

  it('builds a de-duplicated weekly report by project and hides it in month view', async () => {
    listWorkLogs.mockResolvedValue(buildApiResponse([
      {
        id: 920,
        userId: '1001',
        logDate: '2026-07-08',
        typeCodes: ['NORMAL'],
        location: 'OFFICE',
        projectCode: 'PROJECT_ALPHA',
        workItem: '需求梳理\n接口开发',
        zentaoNo: 'ZEN-101, ZEN-102',
        personDay: 0.5,
        overtimeHours: 0
      },
      {
        id: 921,
        userId: '1001',
        logDate: '2026-07-09',
        typeCodes: ['NORMAL'],
        location: 'OFFICE',
        projectCode: 'PROJECT_ALPHA',
        workItem: '1. 接口开发\n2. 单元测试',
        zentaoNo: 'ZEN-102，ZEN-103',
        personDay: 0.5,
        overtimeHours: 0
      }
    ]))

    const wrapper = await mountWorkLog()
    const report = wrapper.find('.weekly-report-panel')

    expect(report.exists()).toBe(true)
    expect(wrapper.text()).not.toContain('当前状态')
    expect(report.find('.weekly-report-project h3').text()).toBe('项目 Alpha')
    expect(report.find('.weekly-report-person-day').text()).toBe('共 1 人天')
    expect(report.find('.weekly-report-zentao').text()).toBe('禅道：ZEN-101、ZEN-102、ZEN-103')
    expect(report.findAll('.weekly-report-project li').map((item) => item.text())).toEqual([
      '✓需求梳理;',
      '✓接口开发;',
      '✓单元测试;'
    ])
    expect(listWorkLogs).toHaveBeenCalledWith(expect.objectContaining({
      startDate: expect.any(String),
      endDate: expect.any(String)
    }))
    expect(listWorkLogs.mock.calls.some((call) => call[0].userId !== undefined)).toBe(false)

    const monthButton = wrapper.findAll('button').find((button) => button.text() === '月视图')
    await monthButton.trigger('click')
    await flushPromises()

    expect(wrapper.find('.weekly-report-panel').exists()).toBe(false)
  })

  it('toggles without-person-day class on work item rows when switching leave type', async () => {
    const wrapper = await mountWorkLogAndOpenCreateDialog()
    await flushPromises()

    const panel = getDialogPanel()
    expect(panel).not.toBeNull()
    expect(panel.querySelector('.work-item-input-row').classList.contains('without-person-day')).toBe(false)
    expect(panel.querySelector('.work-item-person-day')).not.toBeNull()

    wrapper.vm.form.typeCodes = ['LEAVE']
    await nextTick()

    expect(panel.querySelector('.work-item-input-row').classList.contains('without-person-day')).toBe(true)
    expect(panel.querySelector('.work-item-person-day')).toBeNull()
  })
})
