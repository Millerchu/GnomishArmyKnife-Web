export const DEFAULT_FUEL_TYPE = '95'
export const FUEL_TYPE_OPTIONS = [
  {value: '92', label: '92 号汽油'},
  {value: '95', label: '95 号汽油'},
  {value: '98', label: '98 号汽油'},
  {value: 'DIESEL', label: '柴油'}
]
export const ELECTRIC_FUEL_TYPE_OPTIONS = [
  {value: 'ELECTRIC', label: '交流 / 直流充电'}
]
export const FILL_TYPE_OPTIONS = [
  {value: 'FULL', label: '满油'},
  {value: 'PARTIAL', label: '补油'}
]
export const ELECTRIC_FILL_TYPE_OPTIONS = [
  {value: 'FULL', label: '充满'},
  {value: 'PARTIAL', label: '补电'}
]

// 车辆档案与历史加油记录分开维护，名称仍作为旧记录兼容键。
export function normalizeFuelVehicle(item = {}) {
  return {
    id: item.id ?? '',
    vehicleName: item.vehicleName || '',
    energyType: item.energyType === 'ELECTRIC' ? 'ELECTRIC' : 'FUEL',
    defaultFuelType: item.defaultFuelType || (item.energyType === 'ELECTRIC' ? 'ELECTRIC' : DEFAULT_FUEL_TYPE),
    defaultVehicle: Boolean(item.defaultVehicle ?? item.isDefault)
  }
}

export function resolveFuelEnergyType(vehicle) {
  return vehicle?.energyType === 'ELECTRIC' ? 'ELECTRIC' : 'FUEL'
}

export function fuelEnergyFieldLabels(energyType) {
  return energyType === 'ELECTRIC'
    ? {volume: '充电量(kWh)', machineUnitPrice: '桩显单价(元/kWh)', totalAmount: '桩显金额', discountedAmount: '实付金额', fuelType: '充电类型', fillType: '是否充满', stationName: '充电站名称'}
    : {volume: '加油量(L)', machineUnitPrice: '机显单价(元/L)', totalAmount: '机显金额', discountedAmount: '实付金额', fuelType: '燃油标号', fillType: '是否加满', stationName: '油站名称'}
}

export function fuelEnergyOptions(energyType) {
  return energyType === 'ELECTRIC'
    ? {fuelTypeOptions: ELECTRIC_FUEL_TYPE_OPTIONS, fillTypeOptions: ELECTRIC_FILL_TYPE_OPTIONS}
    : {fuelTypeOptions: FUEL_TYPE_OPTIONS, fillTypeOptions: FILL_TYPE_OPTIONS}
}

export function applyFuelVehicleDefaults(form, vehicle) {
  form.fuelType = vehicle.defaultFuelType || DEFAULT_FUEL_TYPE
  const {fillTypeOptions} = fuelEnergyOptions(resolveFuelEnergyType(vehicle))
  if (!fillTypeOptions.some((item) => item.value === form.fillType)) {
    form.fillType = 'FULL'
  }
}

export function validateFuelRecord(form, {dateField = 'fuelDate'} = {}) {
  const isElectric = form.fuelType === 'ELECTRIC'
  const labels = fuelEnergyFieldLabels(isElectric ? 'ELECTRIC' : 'FUEL')
  const validNumber = (value) => value != null && value !== '' && Number.isFinite(Number(value))
  if (!form.vehicleName) return '请选择车辆。'
  if (!form[dateField]) return `请选择${isElectric ? '充电' : '加油'}${dateField === 'fuelDate' ? '日期' : '时间'}。`
  if (!validNumber(form.odometerKm) || Number(form.odometerKm) <= 0) return '当前里程必须大于 0。'
  if (!validNumber(form.fuelVolume) || Number(form.fuelVolume) <= 0) return `${labels.volume}必须大于 0。`
  if (!validNumber(form.totalAmount) || Number(form.totalAmount) <= 0) return `${labels.totalAmount}必须大于 0。`
  if (!validNumber(form.discountedAmount) || Number(form.discountedAmount) < 0) return '请输入实付金额。'
  if (Number(form.discountedAmount) > Number(form.totalAmount)) return `实付金额不能大于${labels.totalAmount}。`
  return ''
}

export function fuelRecordPayload(form) {
  return {
    vehicleName: form.vehicleName,
    fuelDate: form.fuelDate,
    odometerKm: Number(form.odometerKm),
    fuelVolume: Number(form.fuelVolume),
    machineUnitPrice: form.machineUnitPrice === '' || form.machineUnitPrice === null ? null : Number(form.machineUnitPrice),
    totalAmount: Number(form.totalAmount),
    discountedAmount: Number(form.discountedAmount),
    fuelType: form.fuelType,
    fillType: form.fillType,
    fuelWarningLight: Boolean(form.fuelWarningLight),
    lastRecordKnown: Boolean(form.lastRecordKnown),
    stationName: form.stationName?.trim() || null,
    note: form.note?.trim() || null,
    attachmentIds: []
  }
}
