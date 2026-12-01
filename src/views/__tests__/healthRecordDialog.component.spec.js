// @vitest-environment happy-dom

import {flushPromises, mount} from '@vue/test-utils'
import {nextTick} from 'vue'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import HealthRecord from '../HealthRecord.vue'
import {alertDialog} from '@/components/systemDialog'

vi.mock('@/components/systemDialog', async (importOriginal) => ({
  ...await importOriginal(),
  alertDialog: vi.fn()
}))
import {getAttachmentBlob, uploadAttachment} from '@/api/attachment'
import {
  createHealthRecord,
  createHealthReport,
  createHealthVisit,
  getHealthRecord,
  getHealthReportDetails,
  getHealthVisit,
  saveHealthReportDetails,
  updateHealthVisit,
  getHealthSummary,
  getHealthTrends,
  listHealthRecords,
  listHealthReports,
  listHealthVisits
} from '@/api/healthRecord'

const mountedWrappers = []
const route = vi.hoisted(() => ({query: {}}))
const router = vi.hoisted(() => ({push: vi.fn(), replace: vi.fn()}))

vi.mock('vue-router', () => ({
  useRouter: () => router,
  useRoute: () => route
}))

vi.mock('@/api/attachment', async (importOriginal) => ({
  ...await importOriginal(),
  getAttachmentBlob: vi.fn(),
  uploadAttachment: vi.fn()
}))

vi.mock('@/api/healthRecord', () => ({
  createHealthRecord: vi.fn(),
  createHealthReport: vi.fn(),
  createHealthVisit: vi.fn(),
  getHealthRecord: vi.fn(),
  getHealthReportDetails: vi.fn(),
  getHealthVisit: vi.fn(),
  saveHealthReportDetails: vi.fn(),
  deleteHealthRecord: vi.fn(),
  deleteHealthReport: vi.fn(),
  deleteHealthVisit: vi.fn(),
  getHealthSummary: vi.fn(),
  getHealthTrends: vi.fn(),
  listHealthRecords: vi.fn(),
  listHealthReports: vi.fn(),
  listHealthVisits: vi.fn(),
  updateHealthRecord: vi.fn(),
  updateHealthReport: vi.fn(),
  updateHealthVisit: vi.fn(),
  uploadHealthReportFile: vi.fn()
}))

function buildApiResponse(payload) {
  return {data: {code: '0', message: 'success', data: payload}}
}

function createDeferred() {
  let resolvePromise
  const promise = new Promise((resolve) => {
    resolvePromise = resolve
  })
  return {promise, resolve: resolvePromise}
}

function mountPage() {
  const wrapper = mount(HealthRecord, {
    attachTo: document.body,
    global: {stubs: {transition: true}}
  })
  mountedWrappers.push(wrapper)
  return wrapper
}

beforeEach(() => {
  vi.resetAllMocks()
  route.query = {}
  vi.mocked(alertDialog).mockClear()
  getHealthSummary.mockResolvedValue(buildApiResponse({}))
  getHealthTrends.mockResolvedValue(buildApiResponse({points: []}))
  listHealthRecords.mockResolvedValue(buildApiResponse({list: []}))
  listHealthReports.mockResolvedValue(buildApiResponse({list: []}))
  listHealthVisits.mockResolvedValue(buildApiResponse({list: []}))
  createHealthRecord.mockResolvedValue(buildApiResponse({id: 1}))
  createHealthVisit.mockResolvedValue(buildApiResponse({id: 2}))
  updateHealthVisit.mockResolvedValue(buildApiResponse({id: 2}))
  createHealthReport.mockResolvedValue(buildApiResponse({id: 3, reportTitle: '年度体检'}))
  getHealthReportDetails.mockResolvedValue(buildApiResponse({
    report: {id: '3', examDate: '2026-07-12', reportTitle: '年度体检', attachments: []},
    revision: 0,
    linkedRecordId: null,
    items: []
  }))
  saveHealthReportDetails.mockResolvedValue(buildApiResponse({
    report: {id: '3', examDate: '2026-07-12', reportTitle: '年度体检', attachments: []},
    revision: 1,
    linkedRecordId: null,
    items: []
  }))
})

afterEach(() => {
  while (mountedWrappers.length > 0) {
    mountedWrappers.pop().unmount()
  }
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

const successfulSubmitCases = [
  {
    name: '健康指标',
    openMethod: 'openCreateRecordDialog',
    submitMethod: 'submitRecordDialog',
    panelClass: 'health-record-dialog',
    formKey: 'recordForm',
    initialValues: {measureDate: '2026-07-12', weightKg: 65, note: '晨起'},
    resetFields: {measureDate: '', weightKg: '', note: ''}
  },
  {
    name: '医院就诊',
    openMethod: 'openCreateVisitDialog',
    submitMethod: 'submitVisitDialog',
    panelClass: 'health-visit-dialog',
    formKey: 'visitForm',
    initialValues: {visitDate: '2026-07-12', hospitalName: '市医院'},
    resetFields: {visitDate: '', hospitalName: ''}
  },
  {
    name: '健康报告',
    openMethod: 'openCreateReportDialog',
    submitMethod: 'submitReportDialog',
    panelClass: 'health-report-dialog',
    formKey: 'reportForm',
    initialValues: {examDate: '2026-07-12', reportTitle: '年度体检'},
    resetFields: {examDate: '', reportTitle: ''}
  }
]

describe('就诊金额记录', () => {
  it('提交自付金额并在成功后清空表单', async () => {
    const wrapper = mountPage()
    await flushPromises()
    wrapper.vm.openCreateVisitDialog()
    Object.assign(wrapper.vm.visitForm, {visitDate: '2026-10-04', hospitalName: '测试医院', chiefComplaint: '复查', amount: '128.50'})
    await wrapper.vm.submitVisitDialog()
    expect(createHealthVisit).toHaveBeenCalledWith(expect.objectContaining({amount: 128.5}))
    expect(wrapper.vm.visitForm.amount).toBe('')
  })

  it('回填历史金额并把清空提交为 null', async () => {
    const wrapper = mountPage()
    await flushPromises()
    wrapper.vm.openEditVisitDialog({id: '900000000000000111', visitDate: '2026-10-04', hospitalName: '测试医院', amount: 128.5})
    expect(wrapper.vm.visitForm.amount).toBe(128.5)
    wrapper.vm.visitForm.amount = ''
    await wrapper.vm.submitVisitDialog()
    expect(updateHealthVisit).toHaveBeenCalledWith('900000000000000111', expect.objectContaining({amount: null}))
  })

  it.each(['-1', '1.001', '10000000000', 'NaN'])('拒绝非法金额 %s', async (amount) => {
    const wrapper = mountPage()
    await flushPromises()
    wrapper.vm.visitForm.amount = amount
    await wrapper.vm.submitVisitDialog()
    expect(createHealthVisit).not.toHaveBeenCalled()
    expect(updateHealthVisit).not.toHaveBeenCalled()
    expect(alertDialog).toHaveBeenCalledWith(expect.stringContaining('最多两位小数'))
  })

  it('列表区分未填金额与零金额', async () => {
    listHealthVisits.mockResolvedValue(buildApiResponse({list: [
      {id: '1', hospitalName: '甲医院', amount: null},
      {id: '2', hospitalName: '乙医院', amount: 0},
      {id: '3', hospitalName: '丙医院', amount: 128.5}
    ]}))
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.find('[data-testid="tab-visits"]').trigger('click')
    const rows = wrapper.findAll('.visit-amount')
    expect(rows.map(row => row.text())).toEqual(['实际自付：未记录金额', '实际自付：¥0.00', '实际自付：¥128.50'])
  })

  it('从来源账单打开分页之外的就诊，保留长 ID', async () => {
    route.query = {recordId: '900000000000000111'}
    getHealthVisit.mockResolvedValue(buildApiResponse({id: route.query.recordId, hospitalName: '历史医院', amount: 128.5}))
    const wrapper = mountPage()
    await flushPromises()
    expect(getHealthVisit).toHaveBeenCalledWith('900000000000000111')
    expect(wrapper.vm.showVisitDialog).toBe(true)
    expect(wrapper.vm.visitForm.hospitalName).toBe('历史医院')
    expect(wrapper.vm.visitForm.amount).toBe(128.5)
  })
})

describe('HealthRecord MacDialog integration', () => {
  it.each(successfulSubmitCases)('$name 保存成功后关闭弹窗并重置表单', async ({
    openMethod,
    submitMethod,
    panelClass,
    formKey,
    initialValues,
    resetFields
  }) => {
    const wrapper = mountPage()
    await flushPromises()

    wrapper.vm[openMethod]()
    Object.assign(wrapper.vm[formKey], initialValues)
    await nextTick()

    expect(document.body.querySelector(`.mac-dialog-panel.${panelClass}`)).not.toBeNull()
    await wrapper.vm[submitMethod]()
    await flushPromises()
    await nextTick()

    expect(document.body.querySelector(`.mac-dialog-panel.${panelClass}`)).toBeNull()
    expect(wrapper.vm[formKey]).toMatchObject(resetFields)
  })

  it('健康指标提交未完成时阻止用户手动关闭', async () => {
    const deferred = createDeferred()
    createHealthRecord.mockReturnValue(deferred.promise)
    const wrapper = mountPage()
    await flushPromises()

    wrapper.vm.openCreateRecordDialog()
    wrapper.vm.recordForm.measureDate = '2026-07-12'
    wrapper.vm.recordForm.weightKg = 65
    await nextTick()
    const submitPromise = wrapper.vm.submitRecordDialog()
    await nextTick()

    const panel = document.body.querySelector('.mac-dialog-panel.health-record-dialog')
    expect(panel.querySelector('.mac-window-dot.close').disabled).toBe(true)
    panel.querySelector('.mac-window-dot.close').click()
    expect(document.body.querySelector('.mac-dialog-panel.health-record-dialog')).not.toBeNull()

    deferred.resolve(buildApiResponse({id: 1}))
    await submitPromise
  })

  it('趋势默认请求 limit=12，支持 14 个指标与 12/24/50 切换并忽略过期响应', async () => {
    const firstSwitch = createDeferred()
    const secondSwitch = createDeferred()
    getHealthTrends
      .mockResolvedValueOnce(buildApiResponse({metricKey: 'weightKg', points: [{recordId: '1', measureDate: '2026-05-01', value: 78.0}]}))
      .mockReturnValueOnce(firstSwitch.promise)
      .mockReturnValueOnce(secondSwitch.promise)

    const wrapper = mountPage()
    await flushPromises()
    expect(getHealthTrends).toHaveBeenCalledWith({metricKey: 'weightKg', limit: 12})
    expect(wrapper.vm.metricOptions.map((item) => item.key)).toEqual(expect.arrayContaining([
      'bmi', 'triglycerides', 'hdlCholesterol', 'ldlCholesterol', 'aspartateAminotransferase', 'gammaGlutamylTransferase'
    ]))

    const p1 = wrapper.vm.selectTrendMetric('triglycerides')
    const p2 = wrapper.vm.selectTrendMetric('bmi')
    secondSwitch.resolve(buildApiResponse({metricKey: 'bmi', points: [{recordId: '2', measureDate: '2026-05-10', value: 25.18}]}))
    firstSwitch.resolve(buildApiResponse({metricKey: 'triglycerides', points: [{recordId: '9', measureDate: '2026-05-09', value: 1.88}]}))
    await Promise.all([p1, p2])
    await flushPromises()

    expect(wrapper.vm.trendMetricKey).toBe('bmi')
    expect(wrapper.vm.trendPoints).toEqual([{recordId: '2', measureDate: '2026-05-10', value: 25.18}])

    getHealthTrends.mockResolvedValueOnce(buildApiResponse({metricKey: 'bmi', points: []}))
    await wrapper.vm.selectTrendLimit(24)
    expect(getHealthTrends).toHaveBeenLastCalledWith({metricKey: 'bmi', limit: 24})
  })

  it('核心指标整数项非整数输入时阻止提交并提示修正', async () => {
    const wrapper = mountPage()
    await flushPromises()
    wrapper.vm.openCreateRecordDialog()
    wrapper.vm.recordForm.measureDate = '2026-05-10'
    wrapper.vm.recordForm.systolicPressure = '120.5'
    await wrapper.vm.submitRecordDialog()
    expect(createHealthRecord).not.toHaveBeenCalled()
    expect(alertDialog).toHaveBeenCalledWith(expect.stringContaining('非负整数'))
  })

  it('只填写日期和备注时提示至少填写一项核心指标', async () => {
    const wrapper = mountPage()
    await flushPromises()
    wrapper.vm.openCreateRecordDialog()
    Object.assign(wrapper.vm.recordForm, {measureDate: '2026-05-10', note: '晨起'})

    await wrapper.vm.submitRecordDialog()

    expect(createHealthRecord).not.toHaveBeenCalled()
    expect(alertDialog).toHaveBeenCalledWith('至少填写一项健康指标')
  })

  it.each([
    ['就诊', 'Visit', createHealthVisit, {hospitalName: '市医院', visitDate: '2026-07-12'}],
    ['报告', 'Report', createHealthReport, {reportTitle: '年度体检', examDate: '2026-07-12'}]
  ])('%s附件上传中禁用关闭和提交，完成后按字符串 ID 保存', async (name, kind, create, initialValues) => {
    const deferred = createDeferred()
    uploadAttachment.mockReturnValue(deferred.promise)
    getAttachmentBlob.mockResolvedValue({data: new Blob()})
    const wrapper = mountPage()
    await flushPromises()
    wrapper.vm[`openCreate${kind}Dialog`]()
    Object.assign(wrapper.vm[`${kind.toLowerCase()}Form`], initialValues)
    await nextTick()

    const panel = document.body.querySelector(`.health-${kind.toLowerCase()}-dialog`)
    const fileInput = panel.querySelector('input[type="file"]')
    const fileId = '90071992547409925'
    Object.defineProperty(fileInput, 'files', {value: [new File(['PDF'], '报告.pdf', {type: 'application/pdf'})]})
    fileInput.dispatchEvent(new Event('change', {bubbles: true}))
    await nextTick()

    expect(panel.querySelector('.mac-window-dot.close').disabled).toBe(true)
    expect(panel.querySelector('button[type="submit"]').disabled).toBe(true)
    await wrapper.vm[`submit${kind}Dialog`]()
    wrapper.vm[`close${kind}Dialog`]()
    expect(create).not.toHaveBeenCalled()
    expect(wrapper.vm[`show${kind}Dialog`]).toBe(true)

    deferred.resolve(buildApiResponse({id: fileId, originalFileName: '报告.pdf', contentType: 'application/pdf'}))
    await flushPromises()
    expect(panel.querySelector('button[type="submit"]').disabled).toBe(false)
    await wrapper.vm[`submit${kind}Dialog`]()
    expect(create).toHaveBeenCalledWith(expect.objectContaining({attachmentIds: [fileId]}))
  })

  it('通过 metricRecordId 和 reportId 查询参数直达详情并保留长 ID', async () => {
    route.query = {metricRecordId: '900000000000000222'}
    getHealthRecord.mockResolvedValue(buildApiResponse({
      id: '900000000000000222',
      measureDate: '2026-05-10',
      heightCm: 176.0,
      weightKg: 78.0,
      bmi: 25.18,
      sourceReportId: '900000000000000333'
    }))
    const wrapper = mountPage()
    await flushPromises()
    expect(getHealthRecord).toHaveBeenCalledWith('900000000000000222')
    expect(wrapper.vm.showRecordDialog).toBe(true)
    expect(wrapper.vm.editingRecordBmi).toBe(25.18)
    expect(wrapper.vm.editingRecordSourceReportId).toBe('900000000000000333')
  })

  it('指标历史和报告单默认展示最近 5 条，点击更多可展开和收起，血压双曲线与健康标准线正确渲染', async () => {
    const mockRecords = Array.from({length: 7}, (_, i) => ({
      id: String(100 + i),
      measureDate: `2026-05-0${7 - i}`,
      heightCm: 176.0,
      weightKg: 75 + i * 0.5,
      systolicPressure: 119,
      diastolicPressure: 81
    }))
    const mockReports = Array.from({length: 6}, (_, i) => ({
      id: String(200 + i),
      examDate: `2026-05-0${6 - i}`,
      reportTitle: `体检报告 ${i + 1}`,
      attachments: []
    }))
    listHealthRecords.mockResolvedValueOnce(buildApiResponse({list: mockRecords}))
    listHealthReports.mockResolvedValueOnce(buildApiResponse({list: mockReports}))
    getHealthTrends
      .mockResolvedValueOnce(buildApiResponse({
        metricKey: 'weightKg',
        points: [
          {recordId: '1', measureDate: '2025-05-01', value: 74.0},
          {recordId: '2', measureDate: '2026-05-01', value: 77.5}
        ]
      }))
      .mockResolvedValueOnce(buildApiResponse({
        metricKey: 'bloodPressure',
        points: [
          {recordId: '1', measureDate: '2025-05-01', value: 122, secondaryValue: 82},
          {recordId: '2', measureDate: '2026-05-01', value: 119, secondaryValue: 81}
        ]
      }))

    const wrapper = mountPage()
    await flushPromises()
    await nextTick()

    expect(wrapper.text()).toContain('身高')
    expect(wrapper.text()).toContain('176.0 cm')
    expect(wrapper.text()).toContain('体质指数(BMI)')
    expect(wrapper.find('svg.trend-svg').exists()).toBe(true)

    // 切换血压双曲线并校验高低压折线与标准线
    await wrapper.vm.selectTrendMetric('bloodPressure')
    await flushPromises()
    await nextTick()
    expect(wrapper.find('polyline.dual-primary').exists()).toBe(true)
    expect(wrapper.find('polyline.dual-secondary').exists()).toBe(true)
    expect(wrapper.findAll('.ref-line')).toHaveLength(2)

    // 报告默认展示 5 份，点击展开全部 6 份
    expect(wrapper.findAll('.report-card')).toHaveLength(5)
    await wrapper.find('[data-testid="toggle-reports-expand"]').trigger('click')
    expect(wrapper.findAll('.report-card')).toHaveLength(6)

    // 切换指标历史 Tab：默认展示 5 条，点击展开全部 7 条再收起
    await wrapper.find('[data-testid="tab-records"]').trigger('click')
    expect(wrapper.findAll('.record-card')).toHaveLength(5)
    await wrapper.find('[data-testid="toggle-records-expand"]').trigger('click')
    expect(wrapper.findAll('.record-card')).toHaveLength(7)
    await wrapper.find('[data-testid="toggle-records-expand"]').trigger('click')
    expect(wrapper.findAll('.record-card')).toHaveLength(5)
  })
})
