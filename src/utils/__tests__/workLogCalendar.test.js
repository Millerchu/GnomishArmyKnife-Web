import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildDateSummaryMap,
  buildMonthCalendarDays,
  buildWeeklyReportGroups,
  calculateLogStats,
  getLogPersonDay,
  getWorkLogTypeTone,
  getMonthRange,
  getPreviousLogDate,
  selectPreviousLogDefaults,
  mergeLogsByIdentity,
  parseWorkItemEntries,
  serializeWorkItemEntries,
  shiftMonthByOffset
} from '../workLogCalendar.js'

test('getMonthRange returns natural month boundaries across leap years', () => {
  assert.deepEqual(getMonthRange(new Date('2024-02-12T00:00:00')), {
    startDate: '2024-02-01',
    endDate: '2024-02-29',
    year: 2024,
    month: 2
  })
})

test('shiftMonthByOffset keeps calendar navigation stable across year boundaries', () => {
  const previousMonth = shiftMonthByOffset(new Date('2026-01-31T00:00:00'), -1)
  const nextMonth = shiftMonthByOffset(new Date('2026-12-31T00:00:00'), 1)

  assert.equal(previousMonth.getFullYear(), 2025)
  assert.equal(previousMonth.getMonth(), 11)
  assert.equal(nextMonth.getFullYear(), 2027)
  assert.equal(nextMonth.getMonth(), 0)
})

test('buildMonthCalendarDays starts on Monday and marks outside-month placeholders', () => {
  const result = buildMonthCalendarDays(new Date('2026-05-15T00:00:00'))

  assert.equal(result.length, 35)
  assert.deepEqual(result.slice(0, 7).map((item) => item.date), [
    '2026-04-27',
    '2026-04-28',
    '2026-04-29',
    '2026-04-30',
    '2026-05-01',
    '2026-05-02',
    '2026-05-03'
  ])
  assert.equal(result[0].inCurrentMonth, false)
  assert.equal(result[4].inCurrentMonth, true)
})

test('calculateLogStats aggregates month logs and de-duplicates projects', () => {
  const result = calculateLogStats([
    {
      logDate: '2026-05-01',
      typeCodes: ['NORMAL'],
      projectCode: 'GAK',
      location: '上海办公室',
      personDay: 1,
      overtimeHours: 2
    },
    {
      logDate: '2026-05-02',
      typeCodes: ['NORMAL', 'BUSINESS_TRIP'],
      projectCode: 'GAK',
      location: '客户现场',
      personDay: 0.5,
      overtimeHours: 1.5,
      businessTripAllowanceAmount: 160,
      businessTripReimbursed: false
    },
    {
      logDate: '2026-05-03',
      typeCodes: ['LEAVE'],
      projectCode: 'OPS',
      location: '居家',
      personDay: 0,
      overtimeHours: 0,
      businessTripAllowanceAmount: 110,
      businessTripReimbursed: true
    }
  ], {
    formatProjectText: (value) => ({GAK: '工具项目', OPS: '运维'}[value] || value),
    formatLocationText: (value) => value
  })

  assert.deepEqual(result.projects, ['工具项目', '运维'])
  assert.deepEqual(result.locations, ['上海办公室', '客户现场', '居家'])
  assert.equal(result.workDays, 3)
  assert.equal(result.logCount, 3)
  assert.equal(result.weekendLogCount, 2)
  assert.equal(result.personDayTotal, 1.5)
  assert.equal(result.overtimeHoursTotal, 3.5)
  assert.equal(result.businessTripAllowanceTotal, 270)
  assert.equal(result.reimbursedAllowanceTotal, 110)
  assert.equal(result.unreimbursedAllowanceTotal, 160)
})

test('buildWeeklyReportGroups groups projects chronologically and removes duplicate work items', () => {
  const result = buildWeeklyReportGroups([
    {
      logDate: '2026-07-10',
      projectCode: 'B',
      personDay: 0.5,
      zentaoNo: 'ZEN-3',
      workItem: '1. 联调接口\n2、回归测试'
    },
    {
      logDate: '2026-07-08',
      projectCode: 'A',
      personDay: 0.5,
      zentaoNo: 'ZEN-1, ZEN-2',
      workItem: '需求梳理\n接口开发'
    },
    {
      logDate: '2026-07-09',
      projectCode: 'A',
      personDay: 0.5,
      zentaoNo: 'ZEN-2，ZEN-4',
      workItem: '1. 接口开发\n2. 单元测试'
    },
    {
      logDate: '2026-07-11',
      projectCode: null,
      personDay: 0.5,
      zentaoNo: '   ',
      workItem: '历史日志整理'
    },
    {
      logDate: '2026-07-12',
      projectCode: 'EMPTY',
      personDay: 0.5,
      workItem: '  '
    }
  ], (code) => ({A: 'A 项目', B: 'B 项目'}[code] || code))

  assert.deepEqual(result, [
    {
      projectCode: 'A',
      projectText: 'A 项目',
      personDayTotal: 1,
      zentaoNos: ['ZEN-1', 'ZEN-2', 'ZEN-4'],
      items: ['需求梳理', '接口开发', '单元测试'].map((content) => ({content, status: 'COMPLETED'}))
    },
    {
      projectCode: 'B',
      projectText: 'B 项目',
      personDayTotal: 0.5,
      zentaoNos: ['ZEN-3'],
      items: ['联调接口', '回归测试'].map((content) => ({content, status: 'COMPLETED'}))
    },
    {
      projectCode: 'NO_PROJECT',
      projectText: '未关联项目',
      personDayTotal: 0.5,
      zentaoNos: [],
      items: ['历史日志整理'].map((content) => ({content, status: 'COMPLETED'}))
    }
  ])
})

test('buildWeeklyReportGroups excludes zero person-day logs', () => {
  const result = buildWeeklyReportGroups([
    {
      logDate: '2026-07-08',
      projectCode: 'A',
      personDay: 0.5,
      workItem: '有效工作内容'
    },
    {
      logDate: '2026-07-09',
      projectCode: 'A',
      personDay: 0,
      zentaoNo: 'ZEN-ZERO',
      workItem: '零人天工作内容'
    },
    {
      logDate: '2026-07-10',
      projectCode: 'B',
      personDay: '0',
      workItem: '字符串零人天工作内容'
    }
  ], (code) => `${code} 项目`)

  assert.deepEqual(result, [
    {
      projectCode: 'A',
      projectText: 'A 项目',
      personDayTotal: 0.5,
      zentaoNos: [],
      items: ['有效工作内容'].map((content) => ({content, status: 'COMPLETED'}))
    }
  ])
})

test('work item helpers split legacy numbered lines and serialize without persisted numbers', () => {
  assert.deepEqual(parseWorkItemEntries('1. 完成接口\n2、补充测试\n\n(3) 更新文档'), [
    '完成接口',
    '补充测试',
    '更新文档'
  ])
  assert.equal(serializeWorkItemEntries([' 完成接口 ', '', '补充测试']), '完成接口\n补充测试')
})

test('mergeLogsByIdentity keeps multiple projects on the same date and removes duplicate responses', () => {
  const result = mergeLogsByIdentity([
    [
      {id: 11, logDate: '2026-07-10', projectCode: 'GAK'},
      {id: 12, logDate: '2026-07-10', projectCode: 'CLIENT'}
    ],
    [
      {id: 11, logDate: '2026-07-10', projectCode: 'GAK'}
    ]
  ])

  assert.deepEqual(result.map((item) => item.id), [11, 12])
})

test('buildDateSummaryMap exposes colored type entries and de-duplicated daily work and zentao content', () => {
  const result = buildDateSummaryMap([
    {date: '2026-07-10'},
    {date: '2026-07-11'}
  ], [
    {
      id: 11,
      logDate: '2026-07-10',
      typeCodes: ['NORMAL', 'OVERTIME'],
      projectCode: 'GAK',
      zentaoNo: 'ZEN-101, ZEN-102',
      workItem: '1. 完成接口联调\n2. 补充回归测试',
      personDay: 0.5,
      overtimeHours: 2
    },
    {
      id: 12,
      logDate: '2026-07-10',
      typeCodes: ['NORMAL'],
      projectCode: 'CLIENT',
      zentaoNo: 'ZEN-102， ZEN-103, ,',
      workItem: '完成接口联调\n整理上线清单',
      personDay: 0.5,
      overtimeHours: 0
    }
  ], {
    formatProjectText: (code) => code,
    formatTypeCodeList: (codes) => codes.map((code) => ({code, label: code}))
  })

  assert.deepEqual(result['2026-07-10'].types, [
    {code: 'NORMAL', label: 'NORMAL', tone: 'normal'},
    {code: 'OVERTIME', label: 'OVERTIME', tone: 'overtime'}
  ])
  assert.equal(result['2026-07-10'].projectsText, 'GAK、CLIENT')
  assert.equal(result['2026-07-10'].personDayTotal, 1)
  assert.deepEqual(result['2026-07-10'].zentaoNos, ['ZEN-101', 'ZEN-102', 'ZEN-103'])
  assert.deepEqual(result['2026-07-11'].zentaoNos, [])
  assert.deepEqual(result['2026-07-10'].workItems, [
    '完成接口联调',
    '补充回归测试',
    '整理上线清单'
  ])
})

test('getWorkLogTypeTone returns stable tones including legacy and unknown types', () => {
  assert.equal(getWorkLogTypeTone('NORMAL'), 'normal')
  assert.equal(getWorkLogTypeTone('OVERTIME'), 'overtime')
  assert.equal(getWorkLogTypeTone('BUSINESS_TRIP'), 'business-trip')
  assert.equal(getWorkLogTypeTone('UNKNOWN'), 'other')
})


test('weekly report keeps latest structured status with stable deduplication', () => {
  const logs = [
    {id: 4, logDate: '2026-10-02', updatedAt: '2026-10-02T12:00:00', projectCode: 'A', personDay: 1, workItems: [{content: '任务', status: 'UNFINISHED', sortNo: 1}]},
    {id: 1, logDate: '2026-10-01', projectCode: 'A', personDay: 1, workItems: [{content: '任务', status: 'UNFINISHED'}]},
    {id: 3, logDate: '2026-10-02', updatedAt: '2026-10-02T12:00:00', projectCode: 'A', personDay: 1, workItems: [{content: '任务', status: 'COMPLETED'}]}
  ]
  assert.deepEqual(buildWeeklyReportGroups(logs)[0].items, [{content: '任务', status: 'UNFINISHED'}])
  logs[0].workItems[0].status = 'COMPLETED'
  assert.equal(buildWeeklyReportGroups(logs)[0].items[0].status, 'COMPLETED')
  assert.equal(buildWeeklyReportGroups([{projectCode: 'A', personDay: 1, workItem: '旧任务', status: 'UNFINISHED'}])[0].items[0].status, 'UNFINISHED')
})

test('previous defaults use natural calendar date and latest update then numeric ID', () => {
  assert.equal(getPreviousLogDate('2026-01-01'), '2025-12-31')
  assert.equal(getPreviousLogDate('2024-03-01'), '2024-02-29')
  const logs = [
    {id: 9, updatedAt: '2026-09-30T12:00:00', projectCode: 'A', typeCodes: ['NORMAL'], location: 'OFFICE'},
    {id: 10, updatedAt: '2026-09-30T12:00:00', projectCode: 'B', typeCodes: ['LEAVE'], location: '居家', workItem: '不要复制'},
    {id: 11, updatedAt: '2026-09-30T11:00:00', projectCode: 'C'}
  ]
  assert.deepEqual(selectPreviousLogDefaults(logs), {projectCode: 'B', typeCodes: ['LEAVE'], location: '居家'})
  assert.equal(selectPreviousLogDefaults([]), null)
  assert.equal(logs[0].id, 9)
})

test('item effort drives totals, leaves are excluded and shared daily overtime counts once', () => {
  const logs = [
    {logDate: '2026-11-02', projectCode: 'A', personDay: 1, overtimeHours: 2, workItems: [{content: '开发', personDay: 0.2}]},
    {logDate: '2026-11-02', projectCode: 'B', personDay: 1, overtimeHours: 2, workItems: [{content: '联调', personDay: 0.3}]},
    {logDate: '2026-11-03', typeCodes: ['LEAVE'], personDay: 1, overtimeHours: 0}
  ]
  const stats = calculateLogStats(logs)
  assert.equal(stats.personDayTotal, 0.5)
  assert.equal(stats.overtimeHoursTotal, 2)
})

test('weekly repeated tasks accumulate item effort and retain the latest completion status', () => {
  const logs = [
    {logDate: '2026-11-02', projectCode: 'A', workItems: [{content: '开发', personDay: 0.2, status: 'UNFINISHED'}]},
    {logDate: '2026-11-03', projectCode: 'A', workItems: [{content: '开发', personDay: 0.3, status: 'COMPLETED'}]}
  ]
  const groups = buildWeeklyReportGroups(logs)
  assert.equal(groups[0].personDayTotal, 0.5)
  assert.deepEqual(groups[0].items, [{content: '开发', personDay: 0.5, status: 'COMPLETED'}])
})

test('weekly entries retain earlier effort when the latest matching item has no effort', () => {
  const logs = [
    {logDate: '2026-11-02', projectCode: 'A', workItems: [{content: '开发', personDay: 0.2, status: 'UNFINISHED'}]},
    {logDate: '2026-11-03', projectCode: 'A', personDay: 0.3, workItems: [{content: '开发', personDay: null, status: 'COMPLETED'}]}
  ]
  assert.deepEqual(buildWeeklyReportGroups(logs)[0].items, [{content: '开发', personDay: 0.2, status: 'COMPLETED'}])
})

test('daily cards prefer structured work items and retain plain-text legacy logs', () => {
  const date = '2026-11-02'
  const logs = [
    {logDate: date, workItem: '较旧的文本', workItems: [
      {content: '联调', sortNo: 2},
      {content: '开发', sortNo: 1}
    ]},
    {logDate: date, workItem: '1. 开发\n2. 验收'}
  ]
  assert.deepEqual(buildDateSummaryMap([{date}], logs)[date].workItems, ['开发', '联调', '验收'])
})

test('transit location excludes legacy and item effort without changing the recorded effort', () => {
  for (const workItems of [undefined, [{content: '出差赶路', personDay: 0.6}]]) {
    const log = {location: '出差在途', personDay: 0.6, workItems}
    assert.equal(getLogPersonDay(log), 0)
    assert.equal(log.personDay, 0.6)
    if (workItems) assert.equal(workItems[0].personDay, 0.6)
  }
  for (const location of ['客户现场', '上海办公室', undefined]) {
    assert.equal(getLogPersonDay({
      location,
      typeCodes: ['OUT_OF_CITY_BUSINESS_TRIP'],
      businessTripAllowanceScene: 'OUT_OF_CITY_TRANSIT',
      personDay: 0.6
    }), 0.6)
  }
})

test('stats and calendar exclude transit effort while retaining logs, overtime and allowances', () => {
  const logs = [
    {logDate: '2026-11-09', location: '客户现场', personDay: 0.5, overtimeHours: 1},
    {logDate: '2026-11-10', location: '出差在途', personDay: 1, overtimeHours: 2, businessTripAllowanceAmount: 110, businessTripReimbursed: true},
    {logDate: '2026-11-10', location: '出差在途', personDay: 0.5, overtimeHours: 2, workItems: [{content: '赶路', personDay: 0.5}]}
  ]
  const stats = calculateLogStats(logs)
  assert.equal(stats.personDayTotal, 0.5)
  assert.equal(stats.logCount, 3)
  assert.equal(stats.workDays, 2)
  assert.equal(stats.overtimeHoursTotal, 3)
  assert.equal(stats.businessTripAllowanceTotal, 110)
  assert.equal(stats.reimbursedAllowanceTotal, 110)
  const summaries = buildDateSummaryMap([{date: '2026-11-09'}, {date: '2026-11-10'}], logs)
  assert.equal(summaries['2026-11-09'].personDayTotal, 0.5)
  assert.equal(summaries['2026-11-10'].personDayTotal, 0)
  assert.equal(summaries['2026-11-10'].count, 2)
  assert.equal(summaries['2026-11-10'].businessTripAllowanceTotal, 110)
})

test('weekly reports exclude transit logs from project effort and work content', () => {
  const groups = buildWeeklyReportGroups([
    {logDate: '2026-11-09', projectCode: 'A', location: '客户现场', personDay: 0.5, workItem: '现场联调'},
    {logDate: '2026-11-10', projectCode: 'A', location: '出差在途', personDay: 0.5, workItems: [{content: '返程', personDay: 0.5}]},
    {logDate: '2026-11-11', projectCode: 'B', location: '出差在途', personDay: 1, workItem: '出发'}
  ])
  assert.equal(groups.length, 1)
  assert.equal(groups[0].projectCode, 'A')
  assert.equal(groups[0].personDayTotal, 0.5)
  assert.deepEqual(groups[0].items, [{content: '现场联调', status: 'COMPLETED'}])
})
