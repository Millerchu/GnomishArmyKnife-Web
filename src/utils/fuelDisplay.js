import {fuelEnergyOptions} from './fuelRecordForm.js'

const fuel = {
  name: '加油', volume: '加油量', unit: 'L', consumption: '油耗', consumptionUnit: 'L/100km',
  station: '油站', meter: '机显', cost: '油费', waiting: '待下次加满计算', low: 6.5, high: 9
}
const electric = {
  name: '充电', volume: '充电量', unit: 'kWh', consumption: '电耗', consumptionUnit: 'kWh/100km',
  station: '充电站', meter: '桩显', cost: '电费', waiting: '待下次充满计算', low: 14, high: 20
}

export function getFuelDisplay(fuelType) {
  return fuelType === 'ELECTRIC' ? electric : fuel
}

export function getConsumptionLevel(value, fuelType) {
  if (!(value > 0)) return 'none'
  const {low, high} = getFuelDisplay(fuelType)
  if (value <= low) return 'low'
  return value <= high ? 'medium' : 'high'
}

export function formatFillTypeText(value, fuelType) {
  const {fillTypeOptions} = fuelEnergyOptions(fuelType)
  return fillTypeOptions.find((item) => item.value === value)?.label || value || '-'
}

export function formatRecordConsumption(record) {
  if (!record.lastRecordKnown) return '记录不连续'
  return record.fillType === 'PARTIAL' ? getFuelDisplay(record.fuelType).waiting : '暂无完整周期'
}
