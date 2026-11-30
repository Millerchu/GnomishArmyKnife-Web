// @vitest-environment happy-dom
import {flushPromises, mount} from '@vue/test-utils'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import QuickCreateDialog from '../QuickCreateDialog.vue'
import {QUICK_CREATE_TYPES} from '@/constants/quickCreateRegistry'
import {createFuelRecord, listFuelVehicles} from '@/api/fuelStats'
import {createWowCharacter} from '@/api/wowCharacter'
import {createAnnualBudget} from '@/api/personalBills'
import {listDataDictionaryOptionsByUsage} from '@/api/dataDictionary'

vi.mock('@/api/fuelStats', () => ({createFuelRecord: vi.fn(), listFuelVehicles: vi.fn()}))
vi.mock('@/api/wowCharacter', () => ({createWowCharacter: vi.fn()}))
vi.mock('@/api/personalBills', () => ({createPersonalBill: vi.fn(), createAnnualBudget: vi.fn()}))
vi.mock('@/api/dataDictionary', () => ({listDataDictionaryOptionsByUsage: vi.fn()}))

const item = (itemValue, itemLabel, itemCode = itemValue) => ({itemValue, itemLabel, itemCode})
const DICTIONARY = {
  className: [item('战士', '战士', 'warrior'), item('恶魔猎手', '恶魔猎手', 'demon_hunter')],
  specName: [item('武器', '武器', 'arms'), item('浩劫', '浩劫', 'havoc')],
  raceName: [item('人类', '人类', 'human'), item('暗夜精灵', '暗夜精灵', 'night_elf'), item('兽人', '兽人', 'orc')],
  faction: [item('ALLIANCE', '联盟'), item('HORDE', '部落')],
  mythicDungeonName: [item('回响', '回响')],
  professionPrimary: [item('炼金术', '炼金术'), item('锻造', '锻造')],
  professionSecondary: [item('炼金术', '炼金术'), item('锻造', '锻造')],
  budgetCategoryName: [item('餐饮', '餐饮')]
}
const stubs = {MacDialog: {template: '<div><slot/><slot name="footer"/></div>'}}
const wrappers = []
beforeEach(() => {
  listDataDictionaryOptionsByUsage.mockImplementation(usage => Promise.resolve({data: {data: DICTIONARY[usage.bizFieldCode] || []}}))
  listFuelVehicles.mockResolvedValue({data: {data: [
    {id: 1, vehicleName: 'Model Y', energyType: 'ELECTRIC', isDefault: true},
    {id: 2, vehicleName: '高尔夫', defaultFuelType: '92'}
  ]}})
})
afterEach(() => { wrappers.splice(0).forEach(wrapper => wrapper.unmount()); vi.resetAllMocks() })

async function open(typeCode) {
  const wrapper = mount(QuickCreateDialog, {
    props: {modelValue: true, types: QUICK_CREATE_TYPES.filter(type => type.typeCode === typeCode)},
    global: {stubs}
  })
  wrappers.push(wrapper)
  await wrapper.find('.type-picker select').setValue(typeCode)
  await flushPromises()
  return wrapper
}

async function submit(wrapper) {
  await wrapper.find('#quick-create-form').trigger('submit')
  await flushPromises()
}

describe('油耗记录快捷新增', () => {
  it('默认选中默认车辆，按能源类型切换标签与选项，以数值类型提交', async () => {
    createFuelRecord.mockResolvedValue({data: {code: '0'}})
    const wrapper = await open('FUEL_RECORD')
    expect(wrapper.find('.field-vehicleName select').element.value).toBe('Model Y')
    expect(wrapper.get('.field-fuelVolume span').text()).toBe('充电量(kWh) *')
    expect(wrapper.get('.field-totalAmount span').text()).toBe('桩显金额 *')
    expect(wrapper.findAll('.field-fillType option').map(option => option.text())).toEqual(['充满', '补电'])
    expect(wrapper.find('.field-unitPrice').exists()).toBe(false)

    await wrapper.find('.field-odometerKm input').setValue('12345.6')
    await wrapper.find('.field-fuelVolume input').setValue('45.5')
    await wrapper.find('.field-totalAmount input').setValue('60')
    await wrapper.find('.field-discountedAmount input').setValue('55')
    await wrapper.find('.field-stationName input').setValue('  环球港充电站 ')
    await submit(wrapper)
    expect(createFuelRecord).toHaveBeenCalledExactlyOnceWith({
      vehicleName: 'Model Y', fuelDate: expect.any(String), odometerKm: 12345.6, fuelVolume: 45.5, machineUnitPrice: null,
      totalAmount: 60, discountedAmount: 55, fuelType: 'ELECTRIC', fillType: 'FULL', fuelWarningLight: false, lastRecordKnown: true,
      stationName: '环球港充电站', note: null, attachmentIds: []
    })
    expect(wrapper.emitted('success')).toHaveLength(1)
  })

  it('切换燃油车后沿用车辆默认油号', async () => {
    const wrapper = await open('FUEL_RECORD')
    await wrapper.find('.field-vehicleName select').setValue('高尔夫')
    await flushPromises()
    expect(wrapper.get('.field-fuelVolume span').text()).toBe('加油量(L) *')
    expect(wrapper.get('.field-stationName span').text()).toBe('油站名称')
    expect(wrapper.find('.field-fuelType select').element.value).toBe('92')
    expect(wrapper.findAll('.field-fillType option').map(option => option.text())).toEqual(['满油', '补油'])
  })

  it.each([
    ['12000', '50.01', '50', '实付金额不能大于机显金额。'],
    ['0', '50', '50', '当前里程必须大于 0。']
  ])('本地校验拦截不满足后端契约的油耗记录：%s / %s / %s', async (odometer, discounted, total, message) => {
    const wrapper = await open('FUEL_RECORD')
    await wrapper.find('.field-odometerKm input').setValue(odometer)
    await wrapper.find('.field-fuelVolume input').setValue('30')
    await wrapper.find('.field-totalAmount input').setValue(total)
    await wrapper.find('.field-discountedAmount input').setValue(discounted)
    await submit(wrapper)
    expect(createFuelRecord).not.toHaveBeenCalled()
    expect(wrapper.get('.form-error').text()).toBe(message)
  })
})

describe('魔兽角色快捷新增', () => {
  it('职业、种族、专精、阵营按规则级联，提交时补齐必填集合', async () => {
    createWowCharacter.mockResolvedValue({data: {code: '0'}})
    const wrapper = await open('WOW_CHARACTER')
    expect(wrapper.findAll('.field-raceName option').map(option => option.element.value)).toEqual(['', '人类', '暗夜精灵', '兽人'])
    await wrapper.find('.field-className select').setValue('恶魔猎手')
    await flushPromises()
    expect(wrapper.findAll('.field-raceName option').map(option => option.element.value)).toEqual(['', '暗夜精灵'])
    expect(wrapper.findAll('.field-specName option').map(option => option.element.value)).toEqual(['', '浩劫'])
    await wrapper.find('.field-raceName select').setValue('暗夜精灵')
    await wrapper.find('.field-specName select').setValue('浩劫')
    expect(wrapper.findAll('.field-faction option').map(option => option.element.value)).toEqual(['', 'ALLIANCE'])
    await wrapper.find('.field-faction select').setValue('ALLIANCE')
    await wrapper.find('.field-characterName input').setValue('月影')
    await wrapper.find('.field-realmName input').setValue('白银之手')
    await wrapper.find('.field-isFeatured input').setValue(true)
    await wrapper.find('.field-professionPrimary select').setValue('炼金术')
    await wrapper.find('.field-professionSecondary select').setValue('锻造')
    await submit(wrapper)
    expect(createWowCharacter).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      characterName: '月影', className: '恶魔猎手', raceName: '暗夜精灵', specName: '浩劫', faction: 'ALLIANCE',
      level: 90, itemLevel: 0, isFeatured: true, mythicBestLevel: 0, mythicDungeonName: null, macros: [],
      professionPrimary: '炼金术', professionSecondary: '锻造'
    }))
    expect(wrapper.emitted('success')).toHaveLength(1)
  })

  it('切换职业后不符合规则的种族、专精选项被移除', async () => {
    const wrapper = await open('WOW_CHARACTER')
    await wrapper.find('.field-raceName select').setValue('兽人')
    expect(wrapper.get('.field-faction').text()).toContain('部落')
    await wrapper.find('.field-className select').setValue('恶魔猎手')
    await flushPromises()
    expect(wrapper.findAll('.field-raceName option').map(option => option.element.value)).toEqual(['', '暗夜精灵'])
    expect(wrapper.findAll('.field-specName option').map(option => option.element.value)).toEqual(['', '浩劫'])
  })

  it('未选阵营或钥匙副本时在本地拦截', async () => {
    const wrapper = await open('WOW_CHARACTER')
    await wrapper.find('.field-className select').setValue('战士')
    await flushPromises()
    await wrapper.find('.field-raceName select').setValue('人类')
    await wrapper.find('.field-specName select').setValue('武器')
    await wrapper.find('.field-characterName input').setValue('铁锤')
    await wrapper.find('.field-realmName input').setValue('白银之手')
    await submit(wrapper)
    expect(wrapper.get('.form-error').text()).toBe('请选择阵营。')

    await wrapper.find('.field-faction select').setValue('ALLIANCE')
    await wrapper.find('.field-mythicBestLevel input').setValue('5')
    await submit(wrapper)
    expect(wrapper.get('.form-error').text()).toBe('当前钥匙层数大于 0 时，请选择当前钥匙副本。')
    expect(createWowCharacter).not.toHaveBeenCalled()
  })
})

describe('年度预算快捷新增', () => {
  it('预算项目与额度以正确类型提交', async () => {
    createAnnualBudget.mockResolvedValue({data: {code: '0'}})
    const wrapper = await open('ANNUAL_BUDGET')
    await wrapper.find('.field-categoryName select').setValue('餐饮')
    await wrapper.find('.field-budgetName input').setValue('  吃饭  ')
    await wrapper.find('.field-annualLimit input').setValue('12000.50')
    await submit(wrapper)
    expect(createAnnualBudget).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      categoryName: '餐饮', budgetName: '吃饭', annualLimit: 12000.5, alertThreshold: 0.8
    }))
    expect(wrapper.emitted('success')).toHaveLength(1)
  })

  it.each([
    ['   ', '12000', '请填写预算项目。'],
    ['吃饭', '', '项目年度额度必须大于 0。']
  ])('本地校验拦截不满足后端契约的预算：%s / %s', async (budgetName, annualLimit, message) => {
    const wrapper = await open('ANNUAL_BUDGET')
    await wrapper.find('.field-categoryName select').setValue('餐饮')
    await wrapper.find('.field-budgetName input').setValue(budgetName)
    await wrapper.find('.field-annualLimit input').setValue(annualLimit)
    await submit(wrapper)
    expect(createAnnualBudget).not.toHaveBeenCalled()
    expect(wrapper.get('.form-error').text()).toBe(message)
  })
})

describe('快捷新增切换类型', () => {
  function mountTypes(...typeCodes) {
    const wrapper = mount(QuickCreateDialog, {
      props: {modelValue: true, types: QUICK_CREATE_TYPES.filter(type => typeCodes.includes(type.typeCode))},
      global: {stubs}
    })
    wrappers.push(wrapper)
    return wrapper
  }

  it('预算切到待办再切回预算时，第一批字典不会回填同名字段', async () => {
    const older = Promise.withResolvers()
    const latest = Promise.withResolvers()
    listDataDictionaryOptionsByUsage.mockReturnValueOnce(older.promise).mockReturnValueOnce(latest.promise)
    const wrapper = mountTypes('ANNUAL_BUDGET', 'TODO_ITEM')
    const typePicker = wrapper.get('.type-picker select')

    await typePicker.setValue('ANNUAL_BUDGET')
    expect(typePicker.element.disabled).toBe(false)
    expect(wrapper.get('.quick-submit').element.disabled).toBe(true)
    await typePicker.setValue('TODO_ITEM')
    expect(wrapper.get('.quick-submit').element.disabled).toBe(false)
    await typePicker.setValue('ANNUAL_BUDGET')
    expect(wrapper.get('.quick-submit').element.disabled).toBe(true)

    latest.resolve({data: {code: '0', data: [{...item('NEW', '当前分类'), isDefault: true}]}})
    await flushPromises()
    older.resolve({data: {code: '0', data: [{...item('OLD', '过期分类'), isDefault: true}]}})
    await flushPromises()

    expect(wrapper.get('.field-categoryName select').element.value).toBe('NEW')
    expect(wrapper.get('.field-categoryName select').text()).not.toContain('过期分类')
    expect(wrapper.get('.quick-submit').element.disabled).toBe(false)
  })

  it('迟到的车辆加载失败不会覆盖预算表单的错误和加载状态', async () => {
    const older = Promise.withResolvers()
    const latest = Promise.withResolvers()
    listFuelVehicles.mockReturnValueOnce(older.promise)
    listDataDictionaryOptionsByUsage.mockReturnValueOnce(latest.promise)
    const wrapper = mountTypes('FUEL_RECORD', 'ANNUAL_BUDGET')
    const typePicker = wrapper.get('.type-picker select')
    await typePicker.setValue('FUEL_RECORD')
    await typePicker.setValue('ANNUAL_BUDGET')

    older.reject(new Error('车辆加载失败'))
    await flushPromises()
    expect(wrapper.find('.form-error').exists()).toBe(false)
    expect(wrapper.get('.quick-submit').element.disabled).toBe(true)

    latest.resolve({data: {data: DICTIONARY.budgetCategoryName}})
    await flushPromises()
    expect(wrapper.get('.field-categoryName select').text()).toContain('餐饮')
    expect(wrapper.get('.quick-submit').element.disabled).toBe(false)
  })

  it('HTTP 200 的预算业务错误保留表单并显示后端提示', async () => {
    createAnnualBudget.mockResolvedValue({
      status: 200, data: {code: 'BUDGET_INVALID', message: '该预算项目已经存在', data: null}
    })
    const wrapper = await open('ANNUAL_BUDGET')
    await wrapper.get('.field-categoryName select').setValue('餐饮')
    await wrapper.get('.field-budgetName input').setValue('餐饮预算')
    await wrapper.get('.field-annualLimit input').setValue('100')
    await submit(wrapper)

    expect(wrapper.get('.form-error').text()).toContain('该预算项目已经存在')
    expect(wrapper.get('.field-budgetName input').element.value).toBe('餐饮预算')
    expect(wrapper.emitted('success')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })
})
