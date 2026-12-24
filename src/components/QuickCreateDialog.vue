<template>
  <MacDialog
    :model-value="modelValue"
    title="快速新增"
    subtitle="选择新增类型后，直接填写对应应用的数据。"
    width="920px"
    panel-class="quick-create-dialog"
    mobile-presentation="fullScreen"
    :close-disabled="submitting || aiBusy"
    :dirty="isDirty"
    @update:model-value="handleVisibleChange"
  >
    <div class="quick-create-shell">
      <label class="type-picker">
        <span>新增类型</span>
        <select :value="selectedTypeCode" :disabled="submitting || aiBusy" @change="handleTypeChange">
          <option value="">请先选择新增类型</option>
          <optgroup v-for="group in groupedTypes" :key="group.name" :label="group.name">
            <option v-for="item in group.items" :key="item.typeCode" :value="item.typeCode">{{ item.label }}</option>
          </optgroup>
        </select>
      </label>

      <div v-if="!types.length" class="quick-empty">当前账号没有可快速新增的应用权限。</div>
      <div v-else-if="!activeType" class="quick-empty">
        <strong>从一个小动作开始</strong>
        <span>选择上方类型，表单会在这里展开。</span>
      </div>

      <AiSubscriptionEditor v-else-if="activeType.aiKind" :key="activeType.typeCode" :kind="activeType.aiKind"
        @dirty="aiDirty = $event" @busy="aiBusy = $event" @saved="handleAiSaved" />
      <form v-else :inert="loadingDependencies" id="quick-create-form" class="quick-form" :class="{'personal-bill-quick-form': activeType.typeCode === 'PERSONAL_BILL'}" @submit.prevent="submit">
        <header class="form-heading">
          <div class="form-mark" :style="activeApp?.iconStyle">
            <AuthenticatedImage
              v-if="activeApp?.iconType === 'UPLOAD' && activeApp?.iconAttachmentId"
              :attachment-id="activeApp.iconAttachmentId"
              :alt="activeType.appName"
            />
            <AppIconImage
              v-else-if="usesImageIcon(activeApp?.iconType) && activeApp?.iconUrl"
              img-class="form-mark-image"
              :src="activeApp.iconUrl"
              :alt="activeType.appName"
              :chroma-key="activeApp.iconChromaKey"
            />
            <AppPresetIcon v-else-if="activeApp?.iconType === 'PRESET'" class="form-mark-preset" :preset="activeApp.iconPreset" />
            <span v-else>{{ activeApp?.iconText || activeType.appName.slice(0, 1) }}</span>
          </div>
          <div><strong>{{ activeType.label }}</strong><span>{{ activeType.appName }}</span></div>
        </header>
        <RequestErrorMessage v-if="loadError" class="form-error" :message="loadError" :error="loadFailure" />
        <div class="field-grid">
          <template v-for="field in visibleFields" :key="field.selectKey ? `${field.key}-${field.selectKey}` : field.key">
          <BillFundingAccount v-if="field.type === 'bill-funding-account'" class="form-field field-accountName"
            v-model:bank-card-id="form.bankCardId" v-model:account-name="form.accountName" />
          <label v-else class="form-field" :class="[{'wide-field': ['textarea', 'work-items'].includes(field.type)}, `field-${field.key}`]">
            <span>{{ field.label }}<b v-if="field.required && !(isWorkLogLeave && field.key === 'workItems')"> *</b></span>
            <div v-if="field.type === 'readonly'" class="readonly-value">{{ readonlyFieldValue(field) }}</div>
            <textarea v-else-if="field.type === 'textarea'" v-model.trim="form[field.key]" :required="field.required" :rows="field.rows || 3" :maxlength="field.maxlength" :placeholder="field.placeholder" @change="handleFieldChange(field)" />
            <select v-else-if="field.type === 'select'" v-model="form[field.key]" :required="field.required" @change="handleFieldChange(field)">
              <option v-for="option in field.options" :key="option[0]" :value="option[0]">{{ option[1] }}</option>
            </select>
            <select v-else-if="field.type === 'fuel-vehicle-select'" v-model="form.vehicleName" required :disabled="loadingDependencies" @change="handleFieldChange(field)">
              <option value="">{{ fuelVehiclePlaceholder }}</option>
              <option v-for="item in fuelVehicles" :key="item.id || item.vehicleName" :value="item.vehicleName">{{ item.vehicleName }}</option>
            </select>
            <select v-else-if="field.type === 'health-visit-select'" v-model="form.visitId" :disabled="loadingDependencies" @change="handleFieldChange(field)">
              <option value="">{{ healthVisitPlaceholder }}</option>
              <option v-for="item in healthVisits" :key="item.id" :value="String(item.id)">{{ item.visitDate }} · {{ item.hospitalName }}</option>
            </select>
            <select v-else-if="field.type === 'child-select'" v-model="form.childId" required :disabled="loadingDependencies || !growthChildren.length">
              <option value="">{{ childPickerPlaceholder }}</option>
              <option v-for="child in growthChildren" :key="child.id" :value="String(child.id)">{{ child.name }}</option>
            </select>
            <select v-else-if="field.type === 'dictionary-select'" v-model="form[field.key]" :required="field.required" :disabled="loadingDependencies || !selectOptions(field).length" @change="handleFieldChange(field)">
              <option value="">{{ loadingDependencies ? '正在加载字典...' : (selectOptions(field).length ? '请选择' : '暂无可用字典项') }}</option>
              <option v-for="item in selectOptions(field)" :key="item.value" :value="item.value">{{ item.label }}</option>
            </select>
            <div v-else-if="field.type === 'dictionary-multi'" class="dictionary-checks">
              <label v-for="item in dictionaryOptions[field.key]" :key="item.value" :class="{selected: form[field.key]?.includes(item.value)}">
                <input v-model="form[field.key]" type="checkbox" :value="item.value" /><span>{{ item.label }}</span>
              </label>
              <span v-if="!loadingDependencies && !dictionaryOptions[field.key]?.length" class="dictionary-empty">暂无可用字典项</span>
            </div>
            <div v-else-if="field.type === 'work-items'" class="work-item-editor">
              <div
                v-for="(workItem, index) in form[field.key]"
                :key="index"
                class="work-item-row"
                :class="{'without-person-day': isWorkLogLeave}"
              >
                <span class="work-item-index">{{ index + 1 }}</span>
                <input
                  v-model="workItem.content"
                  type="text"
                  maxlength="4000"
                  :placeholder="index === 0 ? '填写工作内容、处理结果或跟进结论' : '继续添加工作事项'"
                />
                <input
                  v-model.trim="workItem.zentaoNo"
                  class="work-item-zentao"
                  type="text"
                  maxlength="255"
                  placeholder="禅道号（选填）"
                  :aria-label="`第 ${index + 1} 条工作内容禅道号`"
                />
                <input v-if="!isWorkLogLeave" v-model.number="workItem.personDay" type="number"
                  min="0" max="1" step="0.1" required :aria-label="`第 ${index + 1} 条工作内容人天`" placeholder="人天" />
                <div class="work-item-status" :aria-label="`第 ${index + 1} 条工作内容完成状态`" role="group">
                  <button
                    v-for="statusOption in workStatusOptions"
                    :key="statusOption.value"
                    type="button"
                    :class="[{active: workItem.status === statusOption.value}, `is-${statusOption.tone}`]"
                    :aria-pressed="workItem.status === statusOption.value"
                    @click.prevent="workItem.status = statusOption.value"
                  >
                    <span aria-hidden="true" />{{ statusOption.label }}
                  </button>
                </div>
                <button type="button" :disabled="form[field.key].length === 1" @click.prevent="removeWorkItem(field.key, index)">移除</button>
              </div>
              <button type="button" class="work-item-add" @click.prevent="addWorkItem(field.key)">＋ 添加一条</button>
            </div>
            <label v-else-if="field.type === 'checkbox'" class="check-control">
              <input v-model="form[field.key]" type="checkbox" /><span>是</span>
            </label>
            <input v-else v-model="form[field.key]" :type="field.inputType || field.type" :required="field.required" :min="field.min" :max="field.max" :step="field.step" :maxlength="field.maxlength" :placeholder="field.placeholder" @change="handleFieldChange(field)" />
          </label>
          </template>
        </div>
        <RequestErrorMessage v-if="submitError" class="form-error" :message="submitError" :error="submitFailure" />
      </form>
    </div>
    <template v-if="activeType && !activeType.aiKind" #footer>
      <button form="quick-create-form" type="submit" class="quick-submit" :disabled="submitting || loadingDependencies || (activeType.loadChildren && !selectedGrowthChild)">
        {{ submitting ? '提交中...' : '保存新增' }}
      </button>
    </template>
  </MacDialog>
</template>

<script setup>
import {unwrapResponse} from '@/utils/unwrapResponse'
import {createLatestRequestGuard} from '@/utils/latestRequestGuard'
import {computed, reactive, ref, shallowRef, watch} from 'vue'
import MacDialog from '@/components/MacDialog.vue'
import AiSubscriptionEditor from '@/components/ai-subscriptions/AiSubscriptionEditor.vue'
import RequestErrorMessage from '@/components/RequestErrorMessage.vue'
import {confirmDialog} from '@/components/systemDialog'
import AppIconImage from '@/components/AppIconImage.vue'
import AuthenticatedImage from '@/components/AuthenticatedImage.vue'
import {createWorkLog, listWorkLogs} from '@/api/workLog'
import {createPasswordMemo} from '@/api/passwordMemo'
import {createTodoTask} from '@/api/todoList'
import {createFuelRecord, listFuelVehicles} from '@/api/fuelStats'
import {createWowCharacter} from '@/api/wowCharacter'
import {createAnnualBudget, createPersonalBill} from '@/api/personalBills'
import BillFundingAccount from '@/components/personal-bills/BillFundingAccount.vue'
import {createKnowledgeEntry} from '@/api/knowledgeBase'
import {dentalCleaningPayload} from '@/utils/dentalCleaning'
import {buildCoreMetricPayload, normalizeHealthId, validateCoreMetricForm} from '@/utils/healthMetrics'
import {createDentalCleaning, createHealthRecord, createHealthReport, createHealthVisit, listHealthVisits} from '@/api/healthRecord'
import {createGrowthChild, createGrowthMeasurement, createGrowthVaccination, createGrowthMilestone, listGrowthChildren} from '@/api/growthRecords'
import {createTravelRecord} from '@/api/travelRecords'
import {listDataDictionaryOptionsByUsage} from '@/api/dataDictionary'
import {serializeWorkItemEntries, getPreviousLogDate, selectPreviousLogDefaults} from '@/utils/workLogCalendar'
import {growthPayload, hasGrowthMeasurement} from '@/utils/growthRecords'
import {travelPayload, validateTravelRecord} from '@/utils/travelRecords'
import {applyFuelVehicleDefaults, fuelEnergyFieldLabels, fuelEnergyOptions, fuelRecordPayload, normalizeFuelVehicle, resolveFuelEnergyType, validateFuelRecord} from '@/utils/fuelRecordForm'
import {aggregateZentaoNumbers, calculateWeekdayOvertimeHours, formatBackendOffWorkTime, isWeekendDate, WORK_LOG_TYPE_CODES} from '@/utils/workLogForm'
import {getAllowedFactionsByRaceCode, getAllowedRaceCodesByClassCode, getAllowedSpecCodesByClassCode} from '@/constants/wowCharacterRules'
import AppPresetIcon from '@/components/AppPresetIcon.vue'
import {useLocalToday} from '@/composables/useLocalToday'

const props = defineProps({
  modelValue: Boolean,
  initialTypeCode: {type: String, default: ''},
  types: {type: Array, default: () => []},
  apps: {type: Array, default: () => []},
  currentUser: {type: Object, default: () => ({})}
})
const emit = defineEmits(['update:modelValue', 'success'])
const today = useLocalToday(() => props.modelValue)
const dependencyRequests = createLatestRequestGuard()
const typeChangeRequests = createLatestRequestGuard()
const selectedTypeCode = ref('')
const aiDirty = ref(false)
const aiBusy = ref(false)
const submitting = ref(false)
const dependencyPhase = ref('')
const loadingDependencies = computed(() => Boolean(dependencyPhase.value))
const submitError = ref('')
const loadError = ref('')
const submitFailure = shallowRef(null)
const loadFailure = shallowRef(null)
const fuelVehicles = ref([])
const healthVisits = ref([])
const growthChildren = ref([])
const workLogRemainingPersonDay = ref(1)
const dictionaryOptions = reactive({})
const form = reactive({})
const initialSnapshot = ref('{}')
const workStatusOptions = [
  {value: 'COMPLETED', label: '已完成', tone: 'completed'},
  {value: 'UNFINISHED', label: '未完成', tone: 'unfinished'}
]

const activeType = computed(() => props.types.find((item) => item.typeCode === selectedTypeCode.value) || null)
const selectedGrowthChild = computed(() => growthChildren.value.find(child => String(child.id) === form.childId))
const childPickerPlaceholder = computed(() => {
  if (loadingDependencies.value) return '正在加载宝宝档案…'
  if (loadError.value) return '宝宝档案加载失败'
  return growthChildren.value.length ? '请选择宝宝' : '请先选择「新增宝宝档案」'
})
const isWorkLogLeave = computed(() => activeType.value?.api === 'workLog' && form.typeCodes?.includes(WORK_LOG_TYPE_CODES.LEAVE))
const isWorkLogWeekend = computed(() => isWeekendDate(form.logDate))
const hasWorkLogCityTrip = computed(() => Boolean(form.typeCodes?.includes(WORK_LOG_TYPE_CODES.CITY_BUSINESS_TRIP)))
const hasWorkLogOutOfCityTrip = computed(() => Boolean(form.typeCodes?.includes(WORK_LOG_TYPE_CODES.OUT_OF_CITY_BUSINESS_TRIP) || form.typeCodes?.includes(WORK_LOG_TYPE_CODES.LEGACY_BUSINESS_TRIP)))
const workLogZentaoSummary = computed(() => aggregateZentaoNumbers((form.workItems || []).map((item) => item?.zentaoNo)))
const workLogCalculatedOvertimeHours = computed(() => calculateWeekdayOvertimeHours(form.offWorkTime))
const currentFuelVehicle = computed(() => fuelVehicles.value.find((item) => item.vehicleName === form.vehicleName) || null)
const fuelVehiclePlaceholder = computed(() => {
  if (loadingDependencies.value) return '正在加载车辆...'
  if (loadError.value) return '车辆加载失败'
  return fuelVehicles.value.length ? '请选择车辆' : '请先在油耗统计中维护车辆'
})
const healthVisitPlaceholder = computed(() => {
  if (loadingDependencies.value) return '正在加载就诊记录...'
  return healthVisits.value.length ? '不关联' : '不关联（暂无就诊记录）'
})
const visibleFields = computed(() => {
  const type = activeType.value
  const fields = type?.fields || []
  if (type?.api === 'workLog') {
    const weekend = isWorkLogWeekend.value
    return fields.filter(field => {
      if (field.key === 'personDay') return isWorkLogLeave.value
      if (isWorkLogLeave.value) return !['projectCode', 'location', 'businessTripAllowanceScene', 'businessTripReimbursed'].includes(field.key)
      if (field.key === 'offWorkTime' || field.key === 'calculatedOvertimeHours') return !weekend
      if (field.key === 'overtimeHours') return weekend
      if (field.key === 'businessTripAllowanceScene') return hasWorkLogOutOfCityTrip.value
      if (field.key === 'businessTripReimbursed') return hasWorkLogCityTrip.value || hasWorkLogOutOfCityTrip.value
      return true
    })
  }
  if (type?.api === 'fuel') {
    const energyType = resolveFuelEnergyType(currentFuelVehicle.value)
    const labels = fuelEnergyFieldLabels(energyType)
    const {fuelTypeOptions, fillTypeOptions} = fuelEnergyOptions(energyType)
    const pairOptions = (options) => options.map((item) => [item.value, item.label])
    return fields
      .filter(field => energyType !== 'ELECTRIC' || field.key !== 'fuelWarningLight')
      .map(field => {
        if (field.key === 'fuelDate') return {...field, label: energyType === 'ELECTRIC' ? '充电日期' : '加油日期'}
        if (field.key === 'fuelType') return {...field, label: labels.fuelType, options: pairOptions(fuelTypeOptions), selectKey: energyType}
        if (field.key === 'fillType') return {...field, label: labels.fillType, options: pairOptions(fillTypeOptions), selectKey: energyType}
        if (field.key === 'fuelVolume') return {...field, label: labels.volume}
        if (field.key === 'totalAmount') return {...field, label: labels.totalAmount, placeholder: energyType === 'ELECTRIC' ? '请输入桩显金额' : '请输入机显金额'}
        if (field.key === 'lastRecordKnown') return {...field, label: energyType === 'ELECTRIC' ? '上次充电记录已知' : '上次加油记录已知'}
        if (labels[field.key]) return {...field, label: labels[field.key]}
        return field
      })
  }
  if (type?.api === 'bill') return fields.filter(field => field.key !== 'refund' || form.billType === 'EXPENSE')
  if (type?.api === 'dentalCleaning') {
    return fields.map(field => field.key === 'cleaningDate' ? {...field, max: today.value} : field)
  }
  if (type?.api === 'travel') {
    return fields.map(field => field.key === 'serviceNumber'
      ? {...field, label: form.transportType === 'FLIGHT' ? '航班号' : '车次 / 班次'}
      : field)
  }
  if (!type?.growthKind) return fields
  const allowFuture = type.growthKind === 'vaccination' && form.status === 'PLANNED'
  return fields.map(field => {
    if (field.type !== 'date') return field
    const label = type.growthKind === 'vaccination' && field.key === 'vaccinationDate'
      ? (form.status === 'PLANNED' ? '预约日期' : '接种日期')
      : field.label
    return {...field, label, min: selectedGrowthChild.value?.birthday, max: allowFuture ? undefined : today.value}
  })
})

const activeApp = computed(() => props.apps.find((item) => item.featureCode === activeType.value?.featureCode) || null)
const groupedTypes = computed(() => {
  const groups = new Map()
  props.types.forEach((item) => groups.set(item.appName, [...(groups.get(item.appName) || []), item]))
  return Array.from(groups, ([name, items]) => ({name, items}))
})
const isDirty = computed(() => activeType.value?.aiKind ? aiDirty.value : dependencyPhase.value !== 'initial' && Boolean(activeType.value) && JSON.stringify(form) !== initialSnapshot.value)

function resetForm(type = activeType.value) {
  dependencyRequests.invalidate()
  typeChangeRequests.invalidate()
  dependencyPhase.value = ''
  aiDirty.value = false
  aiBusy.value = false
  growthChildren.value = []
  fuelVehicles.value = []
  healthVisits.value = []
  workLogRemainingPersonDay.value = 1
  Object.keys(form).forEach((key) => delete form[key])
  if (type) Object.assign(form, type.defaults())
  initialSnapshot.value = JSON.stringify(form)
  submitError.value = ''
  loadError.value = ''
  submitFailure.value = null
  loadFailure.value = null
}

async function loadDependencies(type) {
  const isCurrent = dependencyRequests.start()
  Object.keys(dictionaryOptions).forEach((key) => delete dictionaryOptions[key])
  const dictionaryFields = type?.fields?.filter((field) => field.dictionaryUsage) || []
  const dependencyFree = !type?.loadChildren && !type?.loadFuelVehicles && !type?.loadHealthVisits && !dictionaryFields.length
  if (dependencyFree && type?.api !== 'workLog') return
  dependencyPhase.value = 'initial'
  try {
    const tasks = []
    if (type.loadFuelVehicles) {
      tasks.push(listFuelVehicles().then((response) => {
        if (!isCurrent()) return
        const list = unwrapResponse(response)
        if (!Array.isArray(list)) throw new Error('车辆数据格式不正确')
        fuelVehicles.value = list.map((item) => normalizeFuelVehicle(item))
        const preferred = fuelVehicles.value.find((item) => item.defaultVehicle) || (fuelVehicles.value.length === 1 ? fuelVehicles.value[0] : null)
        if (preferred && !form.vehicleName) {
          form.vehicleName = preferred.vehicleName
          applyFuelVehicleDefaults(form, preferred)
        }
      }))
    }
    if (type.loadHealthVisits) {
      tasks.push(listHealthVisits({pageNo: 1, pageSize: 100}).then((response) => {
        if (!isCurrent()) return
        const payload = unwrapResponse(response)
        const list = Array.isArray(payload) ? payload : payload?.list || payload?.records || []
        healthVisits.value = list.filter((item) => item?.id != null && item.id !== '')
      }))
    }
    if (type.loadChildren) {
      tasks.push(listGrowthChildren().then(response => {
        if (!isCurrent()) return
        const children = unwrapResponse(response)
        if (!Array.isArray(children)) throw new Error('宝宝档案数据格式不正确')
        growthChildren.value = children
        if (children.length === 1) form.childId = String(children[0].id)
      }))
    }
    dictionaryFields.forEach((field) => {
      tasks.push(listDataDictionaryOptionsByUsage(field.dictionaryUsage).then((response) => {
        if (!isCurrent()) return
        const payload = unwrapResponse(response)
        const list = Array.isArray(payload) ? payload : payload?.list || payload?.items || []
        dictionaryOptions[field.key] = list.map((item) => ({
          itemCode: item.itemCode || item.code || item.itemValue || item.value || '',
          value: item.itemValue || item.value || item.itemCode || item.code || '',
          label: item.itemLabel || item.label || item.itemValue || item.value || '',
          isDefault: Boolean(item.isDefault)
        })).filter((item) => item.value && item.label)
        const currentValue = form[field.key]
        if (field.type === 'dictionary-multi' && !currentValue?.length) {
          form[field.key] = dictionaryOptions[field.key].filter((item) => item.isDefault).map((item) => item.value)
        } else if (field.type === 'dictionary-select' && !currentValue) {
          form[field.key] = dictionaryOptions[field.key].find((item) => item.isDefault)?.value || ''
        }
      }))
    })
    // 等待所有默认值落定；部分选项加载失败也不能把其余默认值误判成用户修改。
    const results = await Promise.allSettled(tasks)
    if (!isCurrent()) return
    const failedResult = results.find((result) => result.status === 'rejected')
    if (failedResult) throw failedResult.reason
    if (type.api === 'workLog') await loadWorkLogDefaults(isCurrent)
  } catch (error) {
    if (!isCurrent()) return
    loadError.value = error?.response?.data?.message || '表单选项加载失败，请稍后重试。'
    loadFailure.value = error
  } finally {
    if (isCurrent()) {
      initialSnapshot.value = JSON.stringify(form)
      dependencyPhase.value = ''
    }
  }
}

async function handleFieldChange(field) {
  if (activeType.value?.api === 'wow') normalizeWowSelection(field.key)
  if (activeType.value?.api === 'bill' && field.key === 'billType' && form.billType !== 'EXPENSE') {
    form.refund = false
  }
  if (activeType.value?.api === 'fuel' && field.key === 'vehicleName' && currentFuelVehicle.value) {
    applyFuelVehicleDefaults(form, currentFuelVehicle.value)
  }
  if (activeType.value?.api !== 'workLog' || field.key !== 'logDate' || !form.logDate) return
  const isCurrent = dependencyRequests.start()
  dependencyPhase.value = 'date'
  try {
    await loadWorkLogDefaults(isCurrent)
    if (!isCurrent()) return
    loadError.value = ''
    loadFailure.value = null
  } catch (error) {
    if (!isCurrent()) return
    loadError.value = '当天日志加载失败，请稍后重试。'
    loadFailure.value = error
  } finally {
    if (isCurrent()) dependencyPhase.value = ''
  }
}

async function loadWorkLogDefaults(isCurrent) {
  const date = form.logDate
  const previous = getPreviousLogDate(date)
  const [dayResponse, previousResponse] = await Promise.all([
    listWorkLogs({startDate: date, endDate: date}),
    listWorkLogs({startDate: previous, endDate: previous})
  ])
  if (!isCurrent() || form.logDate !== date) return
  const day = unwrapResponse(dayResponse) || []
  const defaults = selectPreviousLogDefaults(unwrapResponse(previousResponse) || [])
  if (defaults) {
    for (const key of ['typeCodes', 'location', 'projectCode']) {
      const options = dictionaryOptions[key] || []
      if (key === 'typeCodes') form[key] = defaults[key].filter((value) => options.some((option) => option.value === value))
      else if (options.some((option) => option.value === defaults[key])) form[key] = defaults[key]
    }
  }
  const basic = day.find((item) => !item.typeCodes?.includes('LEAVE'))
  if (basic) {
    form.location = basic.location
    form.offWorkTime = basic.offWorkTime
    form.overtimeHours = basic.overtimeHours
  }
  const remaining = Math.max(0, Number((1 - day.reduce((sum, item) => sum + Number(item.personDay || 0), 0)).toFixed(1)))
  workLogRemainingPersonDay.value = remaining
  form.personDay = remaining
  if (form.workItems.length === 1 && !form.workItems[0].content) form.workItems[0].personDay = remaining
}

function findWowOption(key, value) {
  return (dictionaryOptions[key] || []).find((item) => item.value === value || item.itemCode === value || item.label === value) || null
}

function selectOptions(field) {
  const options = dictionaryOptions[field.key] || []
  if (activeType.value?.api !== 'wow') return options
  const classOption = findWowOption('className', form.className)
  const raceOption = findWowOption('raceName', form.raceName)
  if (field.key === 'specName') {
    const allowed = new Set(classOption ? getAllowedSpecCodesByClassCode(classOption.itemCode) : [])
    return options.filter((item) => allowed.has(item.itemCode))
  }
  if (field.key === 'raceName') {
    const allowedRaces = classOption ? new Set(getAllowedRaceCodesByClassCode(classOption.itemCode)) : null
    return options.filter((item) => (!allowedRaces || allowedRaces.has(item.itemCode))
      && (!form.faction || getAllowedFactionsByRaceCode(item.itemCode).includes(form.faction)))
  }
  if (field.key === 'faction') {
    if (!raceOption) return options
    const allowed = new Set(getAllowedFactionsByRaceCode(raceOption.itemCode))
    return options.filter((item) => allowed.has(item.value))
  }
  if (field.key === 'professionPrimary') return options.filter((item) => item.value !== form.professionSecondary)
  if (field.key === 'professionSecondary') return options.filter((item) => item.value !== form.professionPrimary)
  return options
}

function normalizeWowSelection(changedKey) {
  const keepIfListed = (key) => {
    if (form[key] && !selectOptions({key}).some((item) => item.value === form[key])) form[key] = ''
  }
  keepIfListed('specName')
  keepIfListed('raceName')
  if (form.raceName) keepIfListed('faction')
  if (form.professionPrimary && form.professionPrimary === form.professionSecondary) {
    form[changedKey === 'professionPrimary' ? 'professionSecondary' : 'professionPrimary'] = ''
  }
}

async function handleTypeChange(event) {
  const nextCode = event.target.value
  const isCurrent = typeChangeRequests.start()
  const canSwitch = !isDirty.value || await confirmDialog('当前填写内容尚未保存，确认切换新增类型吗？', {
    title: '切换新增类型？',
    confirmText: '切换类型',
    cancelText: '继续填写'
  })
  if (!isCurrent()) return
  if (!canSwitch) {
    event.target.value = selectedTypeCode.value
    return
  }
  selectedTypeCode.value = nextCode
  resetForm()
  await loadDependencies(activeType.value)
}

function handleAiSaved() {
  const label = activeType.value?.label || 'AI 记录'
  aiDirty.value = false
  aiBusy.value = false
  handleVisibleChange(false)
  emit('success', `${label}已保存`)
}

function handleVisibleChange(value) {
  // 关闭确认统一由 MacDialog 处理，放弃后清空草稿，避免再次打开仍提示旧修改。
  if (!value) {
    selectedTypeCode.value = ''
    resetForm(null)
  }
  emit('update:modelValue', value)
}

function nullable(value) { return value === '' || value === undefined ? null : value }
function numeric(value) { return value === '' || value === null ? null : Number(value) }
function usesImageIcon(iconType) { return ['UPLOAD', 'URL'].includes(iconType) }
function readonlyFieldValue(field) {
  if (field.key === 'zentaoNo') return workLogZentaoSummary.value || '暂无'
  if (field.key === 'calculatedOvertimeHours') return `${workLogCalculatedOvertimeHours.value} 小时`
  return ''
}
function addWorkItem(fieldKey) { form[fieldKey].push({content: '', status: 'COMPLETED', zentaoNo: '', personDay: 0}) }
function removeWorkItem(fieldKey, index) {
  if (form[fieldKey].length > 1) form[fieldKey].splice(index, 1)
}

function validateWorkLogForm() {
  const hasCityTrip = hasWorkLogCityTrip.value
  const hasOutOfCityTrip = hasWorkLogOutOfCityTrip.value
  if (hasCityTrip && hasOutOfCityTrip) return '市内出差和市外出差不能同时选择。'
  if (isWorkLogLeave.value && !(Number(form.personDay) >= 0)) return '请填写请假人天。'
  const totalPersonDay = isWorkLogLeave.value ? Number(form.personDay)
    : Number(form.workItems.filter((item) => item.content.trim()).reduce((sum, item) => sum + Number(item.personDay || 0), 0).toFixed(1))
  const serializedWorkItem = serializeWorkItemEntries(form.workItems.map((item) => item?.content))
  if (!isWorkLogLeave.value && !serializedWorkItem) return '请至少填写一条工作内容。'
  if (serializedWorkItem.length > 4000) return '工作内容合计不能超过 4000 个字符。'
  if (!isWorkLogLeave.value && form.workItems.some((item) => item.content.trim() && (!Number.isFinite(Number(item.personDay)) || Number(item.personDay) < 0 || Number(item.personDay) > 1 || Math.abs(Number(item.personDay) * 10 - Math.round(Number(item.personDay) * 10)) > 1e-8))) {
    return '每条工作内容人天须为 0 到 1 之间且最多一位小数。'
  }
  if (totalPersonDay > workLogRemainingPersonDay.value + 1e-9) {
    return `当天剩余 ${workLogRemainingPersonDay.value.toFixed(1)} 人天，请调整人天投入。`
  }
  if (!isWorkLogWeekend.value && !form.offWorkTime) return '请填写实际下班时间。'
  return ''
}

function validateWowForm() {
  const classOption = findWowOption('className', form.className)
  const raceOption = findWowOption('raceName', form.raceName)
  const specOption = findWowOption('specName', form.specName)
  if (!classOption) return '职业字典未加载完成。'
  if (!raceOption) return '请选择种族。'
  if (!specOption) return '请选择专精。'
  if (!getAllowedRaceCodesByClassCode(classOption.itemCode).includes(raceOption.itemCode)) return '当前职业不能选择这个种族。'
  if (!getAllowedSpecCodesByClassCode(classOption.itemCode).includes(specOption.itemCode)) return '当前职业不能选择这个专精。'
  if (!form.faction) return '请选择阵营。'
  if (!getAllowedFactionsByRaceCode(raceOption.itemCode).includes(form.faction)) return '当前种族不能选择这个阵营。'
  if (form.professionPrimary && form.professionPrimary === form.professionSecondary) return '两个专业不能相同。'
  if (Number(form.mythicBestLevel) > 0 && !form.mythicDungeonName) return '当前钥匙层数大于 0 时，请选择当前钥匙副本。'
  if (form.mythicDungeonName && !(Number(form.mythicBestLevel) > 0)) return '选择当前钥匙副本后，请填写大于 0 的当前钥匙层数。'
  return ''
}

function validateHealthRecordForm(api) {
  if (api === 'healthVisit') {
    const amountText = `${form.amount ?? ''}`.trim()
    if (amountText) {
      const amountNum = Number(amountText)
      if (!Number.isFinite(amountNum) || amountNum < 0 || amountNum > 9999999999.99 || !/^\d+(?:\.\d{1,2})?$/.test(amountText)) {
        return '实际自付金额须为 0 到 9999999999.99 之间，最多保留两位小数。'
      }
    }
    const hasDetail = ['chiefComplaint', 'diagnosisSummary', 'treatmentPlan', 'doctorAdvice'].some((key) => `${form[key] || ''}`.trim())
    if (!hasDetail) return '主诉、诊断摘要、治疗方案、医嘱至少填写一项。'
  }
  const [fileNameKey, urlKey] = api === 'healthVisit' ? ['caseRecordFileName', 'caseRecordUrl'] : ['reportFileName', 'reportUrl']
  const hasName = Boolean(`${form[fileNameKey] || ''}`.trim())
  const hasUrl = Boolean(`${form[urlKey] || ''}`.trim())
  if (hasName !== hasUrl) return '附件文件名与文件地址必须同时填写。'
  return ''
}

function buildPayload(type) {
  if (type.growthKind) return growthPayload(type.growthKind, form)
  if (type.api === 'travel') return travelPayload(form)
  const payload = {...form}
  if (type.api === 'workLog') {
    payload.userId = props.currentUser.id ?? props.currentUser.userId
    payload.typeCodes = Array.isArray(form.typeCodes) ? [...form.typeCodes] : []
    payload.personDay = isWorkLogLeave.value ? Number(form.personDay)
      : Number(form.workItems.filter((item) => item.content.trim()).reduce((sum, item) => sum + Number(item.personDay || 0), 0).toFixed(1))
    if (isWorkLogLeave.value) { payload.projectCode = 'LEAVE'; payload.location = '居家' }
    payload.overtimeHours = isWorkLogWeekend.value ? Number(form.overtimeHours || 0) : calculateWeekdayOvertimeHours(form.offWorkTime)
    payload.offWorkTime = isWorkLogWeekend.value ? null : formatBackendOffWorkTime(form.offWorkTime)
    payload.businessTripAllowanceScene = hasWorkLogCityTrip.value ? 'CITY'
      : (hasWorkLogOutOfCityTrip.value ? form.businessTripAllowanceScene : null)
    payload.businessTripReimbursed = hasWorkLogCityTrip.value || hasWorkLogOutOfCityTrip.value ? Boolean(form.businessTripReimbursed) : false
    payload.workItems = form.workItems
      .map((item) => ({content: `${item?.content || ''}`.trim(), status: item?.status || 'COMPLETED', zentaoNo: `${item?.zentaoNo || ''}`.trim(), ...(isWorkLogLeave.value ? {} : {personDay: Number(item.personDay)})}))
      .filter((item) => item.content)
    payload.zentaoNo = aggregateZentaoNumbers(payload.workItems.map((item) => item.zentaoNo))
    payload.workItem = serializeWorkItemEntries(payload.workItems.map((item) => item.content))
    payload.status = payload.workItems.some((item) => item.status === 'UNFINISHED') ? 'UNFINISHED' : 'COMPLETED'
  }
  if (type.api === 'todo') {
    payload.steps = `${form.stepsText}`.split('\n').map((title) => title.trim()).filter(Boolean).map((title, index) => ({title, done: false, sortNo: index + 1}))
    delete payload.stepsText
    const reminderText = `${payload.reminderAt || ''}`.trim()
    payload.reminderAt = reminderText ? (reminderText.length === 16 ? `${reminderText}:00` : reminderText) : null
    payload.dueDate = nullable(payload.dueDate)
  }
  if (type.api === 'fuel') return fuelRecordPayload(form)
  if (type.api === 'bill') {
    payload.amount = numeric(payload.amount)
    payload.accountName = payload.accountName.trim()
    payload.refund = form.billType === 'EXPENSE' && Boolean(form.refund)
  }
  if (type.api === 'budget') {
    payload.year = Number(form.year)
    payload.annualLimit = numeric(form.annualLimit)
    payload.alertThreshold = Number(form.alertThreshold)
    payload.budgetName = form.budgetName.trim()
  }
  if (type.api === 'wow') {
    Object.assign(payload, {
      level: Number(form.level), itemLevel: Number(form.itemLevel), isFeatured: Boolean(form.isFeatured),
      mythicBestLevel: Number(form.mythicBestLevel || 0), mythicDungeonName: form.mythicDungeonName || null,
      mythicRuns: [], weeklyVaults: [], keybindings: [], macros: [],
      professionPrimary: form.professionPrimary || null, professionSecondary: form.professionSecondary || null
    })
  }
  if (type.api === 'knowledge') {
    payload.tags = `${form.tagsText}`.split(/[，,、/\n]/).map((item) => item.trim()).filter(Boolean)
    delete payload.tagsText
    payload.source = nullable(payload.source)
  }
  if (type.api === 'dentalCleaning') return dentalCleaningPayload(payload)
  if (type.api === 'healthRecord') return buildCoreMetricPayload(form)
  if (type.api === 'healthVisit' || type.api === 'healthReport') Object.keys(payload).forEach((key) => { if (key !== 'visitId') payload[key] = nullable(payload[key]) })
  if (type.api === 'healthVisit') payload.amount = numeric(payload.amount)
  if (type.api === 'healthReport') payload.visitId = normalizeHealthId(form.visitId)
  return payload
}

async function saveTravel(payload) {
  try {
    return await createTravelRecord(payload)
  } catch (error) {
    const code = error?.response?.data?.code
    const message = `${error?.response?.data?.message || error?.message || ''}`
    if (code !== 'TRAVEL_DUPLICATE' && !message.includes('TRAVEL_DUPLICATE') && !message.includes('重复')) throw error
    const confirmed = await confirmDialog('存在相同日期、车次和起终点的行程，仍要保存吗？', {
      title: '发现相似行程',
      confirmText: '仍然保存',
      cancelText: '返回检查'
    })
    if (!confirmed) throw error
    return createTravelRecord({...payload, duplicateConfirmed: true})
  }
}

const growthHandlers = {
  child: payload => createGrowthChild(payload),
  measurement: payload => createGrowthMeasurement(form.childId, payload),
  vaccination: payload => createGrowthVaccination(form.childId, payload),
  milestone: payload => createGrowthMilestone(form.childId, payload)
}

const apiHandlers = {
  workLog: (payload) => createWorkLog(payload), passwordMemo: (payload) => createPasswordMemo(payload), todo: (payload) => createTodoTask(payload),
  fuel: (payload) => createFuelRecord(payload), wow: (payload) => createWowCharacter(payload), bill: (payload) => createPersonalBill(payload),
  budget: (payload) => createAnnualBudget(payload), knowledge: (payload) => createKnowledgeEntry(payload),
  dentalCleaning: (payload) => createDentalCleaning(payload),
  healthRecord: (payload) => createHealthRecord(payload), healthVisit: (payload) => createHealthVisit(payload), healthReport: (payload) => createHealthReport(payload),
  travel: saveTravel
}

async function submit() {
  const type = activeType.value
  if (!type || submitting.value || loadingDependencies.value) return
  submitError.value = ''
  submitFailure.value = null
  const passwordIdentityMissing = type.api === 'passwordMemo'
    && !`${form.username || ''}`.trim()
    && !`${form.registeredPhone || ''}`.trim()
    && !`${form.registeredEmail || ''}`.trim()
  if (passwordIdentityMissing) { submitError.value = '用户名、注册手机、注册邮箱至少填写一项。'; return }
  if (type.api === 'dentalCleaning' && !`${form.hospitalName || ''}`.trim()) {
    submitError.value = '请填写洁牙机构。'
    return
  }
  if (type.api === 'fuel') {
    submitError.value = validateFuelRecord(form)
    if (submitError.value) return
  }
  if (type.api === 'bill' && Number(form.amount) <= 0) { submitError.value = '账单金额必须大于 0。'; return }
  if (type.api === 'budget' && !(Number(form.annualLimit) > 0)) { submitError.value = '项目年度额度必须大于 0。'; return }
  if (type.api === 'budget' && !`${form.budgetName}`.trim()) { submitError.value = '请填写预算项目。'; return }
  if (type.api === 'workLog') {
    submitError.value = validateWorkLogForm()
    if (submitError.value) return
  }
  if (type.api === 'wow') {
    submitError.value = validateWowForm()
    if (submitError.value) return
  }
  if (type.api === 'healthVisit' || type.api === 'healthReport') {
    submitError.value = validateHealthRecordForm(type.api)
    if (submitError.value) return
  }
  if (type.loadChildren && !selectedGrowthChild.value) { submitError.value = '请选择宝宝。'; return }
  if (type.growthKind === 'measurement' && !hasGrowthMeasurement(form)) { submitError.value = '身高、体重、头围至少填写一项。'; return }
  if (type.api === 'travel') {
    submitError.value = validateTravelRecord(form)
    if (submitError.value) return
  }
  if (type.api === 'healthRecord') {
    submitError.value = validateCoreMetricForm(form)
    if (submitError.value) return
  }
  submitting.value = true
  try {
    const save = type.growthKind ? growthHandlers[type.growthKind] : apiHandlers[type.api]
    unwrapResponse(await save(buildPayload(type)))
    const message = type.api === 'knowledge' && `${props.currentUser.roleCode || props.currentUser.role}`.toUpperCase() !== 'ADMIN'
      ? '投稿已提交，等待管理员审核'
      : `${type.label}成功`
    emit('success', message)
    emit('update:modelValue', false)
    selectedTypeCode.value = ''
    resetForm(null)
  } catch (error) {
    submitError.value = error?.response?.data?.message || error?.message || '保存失败，请检查后重试。'
    submitFailure.value = error
  } finally {
    submitting.value = false
  }
}

watch(() => props.modelValue, async (visible) => {
  if (!visible) {
    selectedTypeCode.value = ''
    resetForm(null)
    return
  }
  if (selectedTypeCode.value) return
  const initial = props.types.find(type => type.typeCode === props.initialTypeCode)
  selectedTypeCode.value = initial?.typeCode || ''
  resetForm(initial || null)
  if (initial) await loadDependencies(initial)
}, {immediate: true})
</script>

<style scoped>
.quick-create-shell {
  display: grid;
  gap: 18px;
  color: var(--theme-text);
}

.type-picker {
  display: grid;
  gap: 9px;
  padding: 16px 18px;
  border: 1px solid var(--theme-border);
  border-radius: 16px;
  background: var(--theme-card-surface-muted);
  box-shadow: inset 0 0.5px 0 var(--theme-highlight-soft);
}

.type-picker > span,
.form-field > span {
  color: var(--theme-text-soft);
  font-size: 13px;
  font-weight: 500;
}

.type-picker select,
.form-field input,
.form-field select,
.form-field textarea {
  width: 100%;
  min-height: 40px;
  box-sizing: border-box;
  padding: 9px 12px;
  border: 1px solid var(--theme-border-strong);
  border-radius: 12px;
  background: var(--theme-field-surface);
  color: var(--theme-text);
  font: inherit;
  font-weight: 400;
  outline: none;
  transition: border-color 160ms var(--theme-ease-out), box-shadow 160ms var(--theme-ease-out);
}

.type-picker select:focus,
.form-field input:focus,
.form-field select:focus,
.form-field textarea:focus {
  border-color: var(--theme-accent);
  box-shadow: 0 0 0 3px var(--theme-focus-ring);
}

.quick-empty {
  min-height: 210px;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  padding: 28px;
  border: 1px dashed var(--theme-border-strong);
  border-radius: 18px;
  background: var(--theme-card-surface-muted);
  color: var(--theme-text-muted);
  text-align: center;
}

.quick-empty::before {
  content: '+';
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  margin-bottom: 4px;
  border: 1px solid color-mix(in srgb, var(--theme-accent) 28%, var(--theme-border));
  border-radius: 13px;
  background: var(--theme-accent-soft);
  color: var(--theme-accent);
  font-size: 25px;
  font-weight: 500;
}

.quick-empty strong {
  color: var(--theme-text);
  font-size: 20px;
}

.quick-empty span {
  font-size: 14px;
}

.quick-form {
  display: grid;
  gap: 18px;
}

.form-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--theme-divider);
}

.form-heading > div:last-child {
  display: grid;
  gap: 2px;
}

.form-heading strong {
  color: var(--theme-text);
  font-size: 20px;
}

.form-heading span {
  color: var(--theme-text-muted);
  font-size: 12px;
}

.form-mark {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 1px solid var(--theme-border);
  border-radius: 13px;
  background: var(--theme-accent);
  box-shadow: var(--theme-shadow-xs);
  color: var(--theme-on-accent);
  font-weight: 600;
}

.form-mark-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.form-mark-preset {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
}

.form-mark-preset:deep(svg) {
  width: 24px;
  height: 24px;
  fill: currentColor;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px;
}

.form-field {
  display: grid;
  align-content: start;
  gap: 7px;
}

.form-field b {
  color: var(--theme-danger);
}

.wide-field {
  grid-column: 1 / -1;
}

.form-field textarea {
  min-height: 86px;
  resize: vertical;
}

.readonly-value {
  min-height: 40px;
  display: flex;
  align-items: center;
  padding: 9px 12px;
  box-sizing: border-box;
  border: 1px solid var(--theme-border);
  border-radius: 12px;
  background: var(--theme-card-surface-muted);
  color: var(--theme-text-soft);
  font-size: 13px;
  overflow-wrap: anywhere;
}

.check-control {
  min-height: 41px;
  display: flex !important;
  align-items: center;
  gap: 8px;
}

.check-control input {
  width: 18px !important;
  height: 18px;
}

.form-error {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--theme-danger) 26%, transparent);
  border-radius: 10px;
  background: var(--theme-danger-soft);
  color: var(--theme-danger);
  font-size: 13px;
}

.quick-submit {
  min-height: 40px;
  padding: 9px 20px;
  border: 1px solid color-mix(in srgb, var(--theme-accent) 72%, var(--theme-border));
  border-radius: 999px;
  background: var(--theme-accent);
  box-shadow:
    var(--theme-shadow-xs),
    inset 0 0.5px 0 rgba(255, 255, 255, 0.24);
  color: var(--theme-on-accent);
  font-weight: 600;
  cursor: pointer;
  transition: background-color 160ms var(--theme-ease-out), transform 110ms var(--theme-ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .quick-submit:hover:not(:disabled) {
    background: var(--theme-accent-strong);
  }
}

.quick-submit:active:not(:disabled) {
  transform: scale(var(--theme-press-scale));
  transition-duration: 100ms;
}

.quick-submit:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.dictionary-checks {
  min-height: 42px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 7px;
  border: 1px solid var(--theme-border);
  border-radius: 12px;
  background: var(--theme-card-surface-muted);
}

.dictionary-checks label {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid var(--theme-border);
  border-radius: 999px;
  background: var(--theme-control-surface);
  color: var(--theme-text-soft);
  font-weight: 500;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, transform 100ms ease-out;
}

.dictionary-checks label:active {
  transform: scale(var(--theme-press-scale));
}

.dictionary-checks label.selected {
  border-color: color-mix(in srgb, var(--theme-accent) 48%, var(--theme-border));
  background: var(--theme-accent-soft);
  color: var(--theme-text);
}

.dictionary-checks input {
  width: 15px !important;
  height: 15px;
}

.dictionary-empty {
  padding: 5px 8px;
  color: var(--theme-text-muted);
  font-size: 13px;
}

.work-item-editor {
  display: grid;
  gap: 10px;
}

.work-item-row {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr) 138px 82px auto auto;
  align-items: center;
  gap: 8px;
}

.work-item-row.without-person-day {
  grid-template-columns: 30px minmax(0, 1fr) 138px auto auto;
}

.work-item-index {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  background: var(--theme-accent-soft);
  color: var(--theme-accent);
  font-size: 12px;
  font-weight: 600;
}

.work-item-row button,
.work-item-add {
  padding: 9px 12px;
  border: 1px solid var(--theme-border);
  border-radius: 10px;
  background: var(--theme-control-surface);
  color: var(--theme-text-soft);
  font-weight: 500;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, transform 100ms ease-out;
}

.work-item-row button:active:not(:disabled),
.work-item-add:active:not(:disabled) {
  transform: scale(var(--theme-press-scale));
}

.work-item-row button:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.work-item-status {
  display: grid;
  grid-template-columns: repeat(2, auto);
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--theme-divider);
  border-radius: 11px;
  background: var(--theme-segmented-track);
}

.work-item-row .work-item-status button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 6px 10px;
  border-color: transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--theme-text-muted);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

.work-item-status button > span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.work-item-status button.active {
  background: var(--theme-segmented-thumb);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14), inset 0 0.5px 0 var(--theme-highlight);
  color: var(--theme-text);
}

.work-item-status button.is-completed > span {
  color: var(--theme-success);
}

.work-item-status button.is-unfinished > span {
  color: var(--theme-warning);
}

.work-item-add {
  justify-self: start;
  border-color: color-mix(in srgb, var(--theme-accent) 36%, var(--theme-border));
  color: var(--theme-accent);
  font-weight: 500;
}

.personal-bill-quick-form {
  padding: 18px;
  border: 1px solid var(--theme-border);
  border-radius: 18px;
  background: var(--theme-card-surface-muted);
}

.personal-bill-quick-form .field-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.personal-bill-quick-form .field-amount,
.personal-bill-quick-form .field-categoryName,
.personal-bill-quick-form .field-accountName,
.personal-bill-quick-form .field-paymentMethod,
.personal-bill-quick-form .field-merchantName {
  grid-column: span 2;
}

.personal-bill-quick-form .field-note {
  grid-column: 1 / -1;
}

.personal-bill-quick-form .form-field input,
.personal-bill-quick-form .form-field select,
.personal-bill-quick-form .form-field textarea {
  border-color: var(--theme-border-strong);
  background: var(--theme-field-surface);
  color: var(--theme-text);
  color-scheme: inherit;
}

.personal-bill-quick-form .field-amount {
  position: relative;
}

.personal-bill-quick-form .field-amount input {
  height: 58px;
  padding-right: 42px;
  border-color: color-mix(in srgb, var(--theme-accent) 42%, var(--theme-border));
  font-size: 25px;
  font-weight: 650;
}

.personal-bill-quick-form .field-amount::after {
  content: '¥';
  position: absolute;
  right: 14px;
  bottom: 13px;
  color: var(--theme-accent);
  font-size: 21px;
  font-weight: 600;
}

@media (max-width: 720px) {
  .quick-create-shell,
  .quick-form {
    gap: 16px;
  }

  .field-grid {
    grid-template-columns: 1fr;
  }

  .wide-field {
    grid-column: auto;
  }

  .type-picker {
    padding: 14px;
    border-radius: 18px;
  }

  .type-picker > span,
  .form-field > span {
    font-size: 14px !important;
    line-height: 1.4;
  }

  .type-picker select,
  .form-field input,
  .form-field select {
    min-height: 44px;
    font-size: 16px !important;
  }

  .type-picker select optgroup,
  .type-picker select option {
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif !important;
    line-height: 1.45 !important;
  }

  .type-picker select optgroup {
    font-size: 14px !important;
    font-weight: 700;
  }

  .type-picker select option {
    font-size: 16px !important;
    font-weight: 500;
  }

  .form-field textarea {
    min-height: 104px;
    font-size: 16px;
  }

  .quick-empty {
    min-height: 160px;
  }

  .work-item-row,
  .work-item-row.without-person-day {
    grid-template-columns: 26px minmax(0, 1fr);
  }

  .work-item-row input[type="number"],
  .work-item-row .work-item-zentao {
    grid-column: 2;
  }

  .work-item-row button {
    grid-column: 2;
    justify-self: end;
    min-height: 44px;
    padding: 8px 12px;
  }

  .work-item-status {
    grid-column: 2;
    width: 100%;
    box-sizing: border-box;
  }

  .work-item-row .work-item-status button {
    grid-column: auto;
    justify-content: center;
    min-height: 38px;
  }

  .work-item-add,
  .quick-submit,
  .check-control {
    min-height: 44px;
  }

  .dictionary-checks label {
    min-height: 44px;
    box-sizing: border-box;
  }

  .personal-bill-quick-form {
    padding: 13px;
  }

  .personal-bill-quick-form .field-grid {
    grid-template-columns: 1fr;
  }

  .personal-bill-quick-form .field-amount,
  .personal-bill-quick-form .field-categoryName,
  .personal-bill-quick-form .field-accountName,
  .personal-bill-quick-form .field-paymentMethod,
  .personal-bill-quick-form .field-merchantName {
    grid-column: auto;
  }
}
</style>
