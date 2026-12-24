import {DENTAL_CLEANING_FIELDS, newDentalCleaning} from '../utils/dentalCleaning.js'
import {GROWTH_METRICS, localToday, newGrowthRecord} from '../utils/growthRecords.js'
import {CORE_METRIC_FIELDS, createEmptyCoreMetricForm} from '../utils/healthMetrics.js'
import {newTravelRecord, TRANSPORT_TYPES, TRAVEL_STATUSES, TRAVEL_PURPOSES} from '../utils/travelRecords.js'
import {FILL_TYPE_OPTIONS, FUEL_TYPE_OPTIONS} from '../utils/fuelRecordForm.js'

const today = localToday
const PERSONAL_BILL_CURRENCIES = ['CNY', 'USD', 'EUR', 'HKD', 'JPY', 'GBP', 'SGD']

const text = (key, label, required = false, extra = {}) => ({key, label, type: 'text', required, ...extra})
const number = (key, label, required = false, extra = {}) => ({key, label, type: 'number', required, ...extra})
const select = (key, label, options, required = false) => ({key, label, type: 'select', options, required})
const area = (key, label, extra = {}) => ({key, label, type: 'textarea', ...extra})
const dictionary = (key, label, featureCode, moduleCode, required = false, multiple = false) => ({
  key, label, type: multiple ? 'dictionary-multi' : 'dictionary-select', required,
  dictionaryUsage: {appCode: featureCode, moduleCode, bizFieldCode: key}
})

function growthType(kind, typeCode, label, fields) {
  const needsChild = kind !== 'child'
  return {
    typeCode, label, featureCode: 'APP_GROWTH_RECORD', appName: '芽记', api: 'growth', growthKind: kind,
    loadChildren: needsChild,
    defaults: () => needsChild ? {childId: '', ...newGrowthRecord(kind)} : newGrowthRecord(kind),
    fields: [
      ...(needsChild ? [{key: 'childId', label: '宝宝', type: 'child-select', required: true}] : []),
      ...fields,
      area('note', kind === 'milestone' ? '那天的故事' : '备注', {maxlength: 1000})
    ]
  }
}

export const QUICK_CREATE_TYPES = [
  ...[['AI_SUBSCRIPTION', 'subscription', 'AI 订阅'], ['AI_USAGE', 'usage', 'AI 用量'], ['AI_PAYMENT', 'payment', 'AI 支付']].map(([typeCode, aiKind, label]) => ({
    typeCode, aiKind, label, featureCode: 'APP_AI_SUBSCRIPTION', appName: '智订', api: 'aiSubscription', defaults: () => ({}), fields: []
  })),
  {
    typeCode: 'WORK_LOG', featureCode: 'APP_WORK_LOG', appName: '工作日志', label: '新增工作日志', api: 'workLog',
    defaults: () => ({logDate: today(), typeCodes: [], location: '', projectCode: '', workItems: [{content: '', status: 'COMPLETED', zentaoNo: '', personDay: 1}], zentaoNo: '', personDay: 1, overtimeHours: 0, offWorkTime: '18:00', businessTripAllowanceScene: 'OUT_OF_CITY_DAILY', businessTripReimbursed: false, remark: ''}),
    fields: [
      {key: 'logDate', label: '日期（当天基本信息）', type: 'date', required: true},
      number('personDay', '请假人天', true, {step: '0.1', min: 0, max: 1, placeholder: '例如：0.5'}),
      dictionary('location', '地点（当天共用）', 'APP_WORK_LOG', 'WORK_LOG', true),
      dictionary('projectCode', '所属项目', 'APP_WORK_LOG', 'WORK_LOG', true),
      dictionary('typeCodes', '日志类型', 'APP_WORK_LOG', 'WORK_LOG', true, true),
      {key: 'zentaoNo', label: '禅道号（自动汇总）', type: 'readonly'},
      select('businessTripAllowanceScene', '市外出差补助场景', [['OUT_OF_CITY_TRANSIT', '往返机场/火车站'], ['OUT_OF_CITY_DAILY', '平时']], true),
      {key: 'businessTripReimbursed', label: '出差补助已报销', type: 'checkbox'},
      {key: 'workItems', label: '工作内容（每项填写人天）', type: 'work-items', required: true},
      {key: 'offWorkTime', label: '实际下班时间（当天共用）', type: 'time', required: true, step: '60'},
      {key: 'calculatedOvertimeHours', label: '自动统计加班', type: 'readonly'},
      number('overtimeHours', '加班时长', false, {step: '0.5', min: 0, placeholder: '周末可手动填写'}),
      area('remark', '备注', {rows: 2, maxlength: 500, placeholder: '补充记录边界、风险、同步事项等'})
    ]
  },
  {
    typeCode: 'PASSWORD_MEMO', featureCode: 'APP_PASSWORD_MEMO', appName: '密码备忘录', label: '新增账号备忘录', api: 'passwordMemo',
    defaults: () => ({category: '', siteName: '', siteUrl: '', username: '', password: '', registeredPhone: '', registeredEmail: '', remark: ''}),
    fields: [text('siteName', '网站名', true, {maxlength: 64, placeholder: '例如：GitHub'}),
      dictionary('category', '类别', 'APP_PASSWORD_MEMO', 'PASSWORD_MEMO', true),
      text('siteUrl', '地址', true, {maxlength: 255, placeholder: '例如：https://github.com'}),
      text('username', '用户名', false, {maxlength: 64, placeholder: '用户名（可选）'}),
      text('password', '密码', false, {inputType: 'password', maxlength: 128, placeholder: '密码（可留空）'}),
      text('registeredPhone', '注册手机', false, {maxlength: 32, placeholder: '注册手机（可选）'}),
      text('registeredEmail', '注册邮箱', false, {inputType: 'email', maxlength: 128, placeholder: '注册邮箱（可选）'}),
      area('remark', '备注', {maxlength: 200, placeholder: '备注（可选）'})]
  },
  {
    typeCode: 'TODO_ITEM', featureCode: 'APP_TODO_LIST', appName: '待办列表', label: '新增待办任务', api: 'todo',
    defaults: () => ({title: '', listCode: 'MY_DAY', importance: 'MEDIUM', status: 'TODO', important: false, dueDate: '', reminderAt: '', note: '', stepsText: ''}),
    fields: [text('title', '任务标题', true, {maxlength: 100, placeholder: '例如：整理本周工作清单'}),
      select('listCode', '所属清单', [['MY_DAY', '我的一天'], ['WORK', '工作'], ['PERSONAL', '个人'], ['LEARNING', '学习'], ['SHOPPING', '购物']]),
      select('importance', '优先级', [['LOW', '低优先级'], ['MEDIUM', '中优先级'], ['HIGH', '高优先级']]),
      select('status', '状态', [['TODO', '待开始'], ['IN_PROGRESS', '进行中'], ['COMPLETED', '已完成']]),
      {key: 'important', label: '加入重要任务', type: 'checkbox'}, {key: 'dueDate', label: '截止日期', type: 'date'},
      {key: 'reminderAt', label: '提醒时间', type: 'datetime-local'},
      area('note', '备注', {maxlength: 300, placeholder: '补充描述、链接或执行要点'}),
      area('stepsText', '子任务', {placeholder: '每行一个子任务'})]
  },
  {
    typeCode: 'FUEL_RECORD', featureCode: 'APP_FUEL_STATS', appName: '油耗统计', label: '新增加油记录', api: 'fuel', loadFuelVehicles: true,
    defaults: () => ({vehicleName: '', fuelDate: today(), odometerKm: '', fuelVolume: '', machineUnitPrice: '', totalAmount: '', discountedAmount: '', fuelType: '95', fillType: 'FULL', fuelWarningLight: false, lastRecordKnown: true, stationName: '', note: ''}),
    fields: [{key: 'vehicleName', label: '车辆', type: 'fuel-vehicle-select', required: true}, {key: 'fuelDate', label: '加油日期', type: 'date', required: true},
      number('odometerKm', '当前里程(km)', true, {min: 0.1, step: '0.1', placeholder: '请输入当前里程'}),
      number('fuelVolume', '加油量(L)', true, {min: 0.01, step: '0.01', placeholder: '0.00'}),
      number('machineUnitPrice', '机显单价', false, {min: 0.001, step: '0.001', placeholder: '留空则按机显金额 ÷ 加油量计算'}),
      number('totalAmount', '机显金额', true, {min: 0.01, step: '0.01', placeholder: '请输入机显金额'}),
      number('discountedAmount', '实付金额', true, {min: 0, step: '0.01', placeholder: '请输入实际支付金额'}),
      select('fuelType', '燃油标号', FUEL_TYPE_OPTIONS.map((item) => [item.value, item.label])),
      select('fillType', '是否加满', FILL_TYPE_OPTIONS.map((item) => [item.value, item.label])),
      {key: 'fuelWarningLight', label: '油量警告灯已亮', type: 'checkbox'}, {key: 'lastRecordKnown', label: '上次加油记录已知', type: 'checkbox'},
      text('stationName', '油站名称', false, {maxlength: 60}), area('note', '备注', {maxlength: 240, placeholder: '记录路况、油价变化或保养说明'})]
  },
  {
    typeCode: 'WOW_CHARACTER', featureCode: 'APP_WOW_CHARACTER', appName: 'WoW角色统计', label: '新增角色', api: 'wow',
    defaults: () => ({characterName: '', className: '', specName: '', raceName: '', realmName: '', faction: '', level: 90, itemLevel: 0, isFeatured: false, mythicBestLevel: 0, mythicDungeonName: '', professionPrimary: '', professionSecondary: '', note: ''}),
    fields: [text('characterName', '角色名', true, {maxlength: 32, placeholder: '例如：风渐渐'}),
      text('realmName', '服务器', true, {maxlength: 32, placeholder: '例如：影之哀伤'}),
      dictionary('className', '职业', 'APP_WOW_CHARACTER', 'WOW_CHARACTER', true),
      dictionary('specName', '专精', 'APP_WOW_CHARACTER', 'WOW_CHARACTER', true),
      dictionary('raceName', '种族', 'APP_WOW_CHARACTER', 'WOW_CHARACTER', true),
      dictionary('faction', '阵营', 'APP_WOW_CHARACTER', 'WOW_CHARACTER', true),
      number('level', '等级', true, {min: 1, max: 90}),
      number('itemLevel', '装等', true, {min: 0, max: 999, step: '0.01'}),
      dictionary('professionPrimary', '专业 1', 'APP_WOW_CHARACTER', 'WOW_CHARACTER'),
      {...dictionary('professionSecondary', '专业 2', 'APP_WOW_CHARACTER', 'WOW_CHARACTER'), dictionaryUsage: {appCode: 'APP_WOW_CHARACTER', moduleCode: 'WOW_CHARACTER', bizFieldCode: 'professionPrimary'}},
      number('mythicBestLevel', '当前钥匙层数', false, {min: 0, max: 40, step: '1'}),
      dictionary('mythicDungeonName', '当前钥匙副本', 'APP_WOW_CHARACTER', 'WOW_CHARACTER'),
      {key: 'isFeatured', label: '主角色展示', type: 'checkbox'},
      area('note', '备注', {maxlength: 160, placeholder: '补充记录当前版本定位、账号用途等'})]
  },
  {
    typeCode: 'PERSONAL_BILL', featureCode: 'APP_PERSONAL_BILLS', appName: '个人账单', label: '快速记一笔', api: 'bill',
    defaults: () => ({billType: 'EXPENSE', refund: false, currency: 'CNY', categoryName: '', amount: '', accountName: '', bankCardId: null, paymentMethod: '', merchantName: '', billDate: today(), note: ''}),
    fields: [select('billType', '账单类型', [['EXPENSE', '支出'], ['INCOME', '收入']], true),
      select('refund', '记账方式', [[false, '付款支出'], [true, '退款冲减（减少支出）']]),
      select('currency', '币种', PERSONAL_BILL_CURRENCIES.map((code) => [code, code])),
      dictionary('categoryName', '分类', 'APP_PERSONAL_BILLS', 'PERSONAL_BILLS', true), number('amount', '金额', true, {min: 0.01, step: '0.01', placeholder: '0.00'}),
      {key: 'billDate', label: '日期', type: 'date', required: true}, {key: 'accountName', label: '资金账户', type: 'bill-funding-account'},
      dictionary('paymentMethod', '收付款渠道', 'APP_PERSONAL_BILLS', 'PERSONAL_BILLS'),
      text('merchantName', '交易对方', false, {maxlength: 48, placeholder: '消费地点或收入来源'}),
      area('note', '备注', {rows: 2, maxlength: 160, placeholder: '补充这笔账的故事'})]
  },
  {
    typeCode: 'ANNUAL_BUDGET', featureCode: 'APP_PERSONAL_BILLS', appName: '个人账单', label: '新增年度预算', api: 'budget',
    defaults: () => ({year: new Date().getFullYear(), categoryName: '', budgetName: '', annualLimit: '', alertThreshold: 0.8, note: ''}),
    fields: [number('year', '预算年份', true, {min: 2020, max: 2099}),
      {...dictionary('categoryName', '分类', 'APP_PERSONAL_BILLS', 'PERSONAL_BILLS', true), dictionaryUsage: {appCode: 'APP_PERSONAL_BILLS', moduleCode: 'PERSONAL_BILLS', bizFieldCode: 'budgetCategoryName'}},
      text('budgetName', '预算项目', true, {maxlength: 64, placeholder: '例如：奶粉 / 托育 / 兴趣班'}), number('annualLimit', '项目年度额度', true, {min: 0.01, step: '0.01'}),
      number('alertThreshold', '预警比例（0.8 表示 80%）', true, {min: 0.01, max: 1, step: '0.01'}), area('note', '备注', {rows: 2, maxlength: 120, placeholder: '例如：餐饮全年控制在 1.5 万内'})]
  },
  {
    typeCode: 'KNOWLEDGE_ENTRY', featureCode: 'APP_KNOWLEDGE_BASE', appName: '经验库', label: '新增经验', api: 'knowledge',
    defaults: () => ({title: '', category: '工作', scenario: '', source: '', tagsText: '', summary: '', content: ''}),
    fields: [text('title', '标题', true, {maxlength: 64}),
      select('category', '分类', [['工作', '工作'], ['生活', '生活'], ['学习', '学习'], ['工具', '工具'], ['健康', '健康'], ['财务', '财务'], ['其他', '其他']], true),
      text('scenario', '适用场景', true, {maxlength: 80}), text('source', '来源', false, {maxlength: 80}),
      text('tagsText', '标签', false, {maxlength: 120, placeholder: '多个标签用逗号分隔'}),
      area('summary', '摘要', {required: true, maxlength: 180}), area('content', '详细内容', {required: true, maxlength: 2000, rows: 9})]
  },
  {
    typeCode: 'HEALTH_RECORD', featureCode: 'APP_HEALTH_RECORD', appName: '健康', label: '新增健康指标', api: 'healthRecord',
    defaults: () => createEmptyCoreMetricForm(today()),
    fields: [
      {key: 'measureDate', label: '记录日期', type: 'date', required: true},
      ...CORE_METRIC_FIELDS.map((field) => number(field.key, field.label, false, {min: 0, max: field.max, step: field.step})),
      area('note', '备注', {rows: 2, maxlength: 255, placeholder: '例如：晨起空腹、体检前一周作息规律'})
    ]
  },
  {
    typeCode: 'HEALTH_VISIT', featureCode: 'APP_HEALTH_RECORD', appName: '健康', label: '新增医院就诊', api: 'healthVisit',
    defaults: () => ({visitDate: today(), amount: '', hospitalName: '', departmentName: '', doctorName: '', visitType: '', chiefComplaint: '', diagnosisSummary: '', treatmentPlan: '', doctorAdvice: '', caseRecordFileName: '', caseRecordUrl: '', note: ''}),
    fields: [{key: 'visitDate', label: '就诊日期', type: 'date', required: true}, text('hospitalName', '医院', true, {maxlength: 64}), text('departmentName', '科室', false, {maxlength: 64}), text('doctorName', '医生', false, {maxlength: 64}),
      select('visitType', '就诊类型', [['', '请选择'], ['OUTPATIENT', '门诊'], ['EMERGENCY', '急诊'], ['INPATIENT', '住院'], ['FOLLOW_UP', '复诊']]),
      number('amount', '实际自付金额（元）', false, {min: 0, max: 9999999999.99, step: '0.01', placeholder: '大于 0 自动同步个人账单'}),
      area('chiefComplaint', '主诉', {rows: 2, maxlength: 240}), area('diagnosisSummary', '诊断摘要', {maxlength: 500}), area('treatmentPlan', '处置方案', {maxlength: 500}), area('doctorAdvice', '医生建议', {maxlength: 500}),
      text('caseRecordFileName', '病历文件名', false, {maxlength: 255}), text('caseRecordUrl', '病历文件地址', false, {maxlength: 255}), area('note', '备注', {rows: 2, maxlength: 255})]
  },
  {
    typeCode: 'DENTAL_CLEANING', featureCode: 'APP_HEALTH_RECORD', appName: '健康', label: '新增洁牙记录', api: 'dentalCleaning',
    defaults: newDentalCleaning, fields: DENTAL_CLEANING_FIELDS
  },
  {
    typeCode: 'HEALTH_REPORT', featureCode: 'APP_HEALTH_RECORD', appName: '健康', label: '新增健康报告', api: 'healthReport', loadHealthVisits: true,
    defaults: () => ({visitId: '', examDate: today(), hospitalName: '', reportTitle: '', summary: '', doctorAdvice: '', reportFileName: '', reportUrl: ''}),
    fields: [{key: 'examDate', label: '报告日期', type: 'date', required: true}, text('hospitalName', '机构', false, {maxlength: 64}), {key: 'visitId', label: '关联就诊', type: 'health-visit-select'}, text('reportTitle', '报告标题', true, {maxlength: 64}),
      area('summary', '报告摘要', {maxlength: 240}), area('doctorAdvice', '医生建议', {maxlength: 240}), text('reportFileName', '报告文件名', false, {maxlength: 255}), text('reportUrl', '报告文件地址', false, {maxlength: 255})]
  },
  {
    typeCode: 'TRAVEL_RECORD', featureCode: 'APP_TRAVEL_RECORD', appName: '行笺', label: '新增行程', api: 'travel',
    defaults: () => ({
      ...newTravelRecord(), syncBill: false, departureTime: '', arrivalDate: '', arrivalTime: '',
      purpose: '', serviceNumber: '', note: ''
    }),
    fields: [
      select('transportType', '交通类型', Object.entries(TRANSPORT_TYPES), true),
      select('status', '状态', Object.entries(TRAVEL_STATUSES), true),
      text('departure', '出发地', true, {maxlength: 96, placeholder: '城市或车站 / 机场'}),
      text('arrival', '到达地', true, {maxlength: 96, placeholder: '城市或车站 / 机场'}),
      {key: 'departureDate', label: '出发日期', type: 'date', required: true},
      {key: 'departureTime', label: '出发时间', type: 'time'},
      {key: 'arrivalDate', label: '到达日期', type: 'date'},
      {key: 'arrivalTime', label: '到达时间', type: 'time'},
      text('departureZone', '出发地时区', true, {maxlength: 96, placeholder: 'Asia/Shanghai'}),
      text('arrivalZone', '到达地时区', true, {maxlength: 96, placeholder: 'Asia/Shanghai'}),
      select('purpose', '用途', [['', '未填写'], ...Object.entries(TRAVEL_PURPOSES)]),
      text('serviceNumber', '车次 / 班次', false, {maxlength: 60}),
      area('note', '备注', {maxlength: 1000})
    ]
  },
  growthType('child', 'GROWTH_CHILD', '新增宝宝档案', [
    text('name', '宝宝昵称', true, {maxlength: 64}),
    {key: 'birthday', label: '出生日期', type: 'date', required: true},
    select('gender', '性别', [['UNKNOWN', '暂不填写'], ['BOY', '男孩'], ['GIRL', '女孩']])
  ]),
  growthType('measurement', 'GROWTH_MEASUREMENT', '新增生长测量', [
    {key: 'measureDate', label: '测量日期', type: 'date', required: true},
    ...GROWTH_METRICS.map(({key, label, unit}) => number(key, `${label}（${unit}）`, false, {min: 0.01, max: 9999.99, step: '0.01'})),
    text('recordedBy', '记录人', false, {maxlength: 64})
  ]),
  growthType('vaccination', 'GROWTH_VACCINATION', '新增接种记录', [
    text('vaccineName', '疫苗名称', true, {maxlength: 128}),
    number('dose', '针次', true, {min: 1, max: 99, step: 1}),
    select('status', '状态', [['COMPLETED', '已接种'], ['PLANNED', '待接种计划']]),
    {key: 'vaccinationDate', label: '接种 / 预约日期', type: 'date', required: true},
    text('institution', '接种单位', false, {maxlength: 128})
  ]),
  growthType('milestone', 'GROWTH_MILESTONE', '新增成长里程碑', [
    text('title', '里程碑标题', true, {maxlength: 128}),
    {key: 'eventDate', label: '发生日期', type: 'date', required: true}
  ])
]

export function resolveQuickCreateTypes(featureCodes = []) {
  const allowed = new Set(featureCodes)
  return QUICK_CREATE_TYPES.filter((item) => allowed.has(item.featureCode))
}
