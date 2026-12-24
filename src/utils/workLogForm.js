import {parseDate} from './workLogCalendar'

export const STANDARD_OFF_WORK_TIME = '18:00'
export const WORK_LOG_TYPE_CODES = {
  LEAVE: 'LEAVE',
  CITY_BUSINESS_TRIP: 'CITY_BUSINESS_TRIP',
  OUT_OF_CITY_BUSINESS_TRIP: 'OUT_OF_CITY_BUSINESS_TRIP',
  LEGACY_BUSINESS_TRIP: 'BUSINESS_TRIP'
}
export const ALLOWANCE_SCENE_CITY = 'CITY'
export const ALLOWANCE_SCENE_OUT_OF_CITY_TRANSIT = 'OUT_OF_CITY_TRANSIT'
export const ALLOWANCE_SCENE_OUT_OF_CITY_DAILY = 'OUT_OF_CITY_DAILY'

export function isWeekendDate(logDate) {
  if (!logDate) {
    return false
  }
  const day = parseDate(logDate).getDay()
  return day === 0 || day === 6
}

export function formatBackendOffWorkTime(value) {
  const matched = String(value || '').trim().match(/(\d{1,2}):(\d{2})/)
  return matched ? `${matched[1].padStart(2, '0')}:${matched[2]}:00` : null
}

export function calculateWeekdayOvertimeHours(offWorkTime) {
  const offMinutes = minutesFromTime(offWorkTime)
  const standardMinutes = minutesFromTime(STANDARD_OFF_WORK_TIME)
  if (offMinutes == null || standardMinutes == null || offMinutes <= standardMinutes) {
    return 0
  }
  return Number(((offMinutes - standardMinutes) / 60).toFixed(2))
}

function minutesFromTime(value) {
  const matched = String(value || '').trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!matched) {
    return null
  }
  return Number(matched[1]) * 60 + Number(matched[2])
}

export function aggregateZentaoNumbers(values = []) {
  const zentaoNumbers = new Set()
  values.forEach((value) => {
    `${value || ''}`.split(/[,，]/).forEach((zentaoNumber) => {
      const normalizedZentaoNumber = zentaoNumber.trim()
      if (normalizedZentaoNumber) {
        zentaoNumbers.add(normalizedZentaoNumber)
      }
    })
  })
  return Array.from(zentaoNumbers).join(',')
}
