<template>
  <div class="detail-grid">
    <p><span>车辆名称</span><strong>{{ record.vehicleName || '-' }}</strong></p>
    <p><span>{{ energy.name }}时间</span><strong>{{ formatDateTime(record.fuelTime || record.fuelDate) }}</strong></p>
    <p><span>当前里程</span><strong><FuelMetric :value="record.odometerKm" :precision="1" unit="km" /></strong></p>
    <p v-if="record.consumptionDistanceKm > 0"><span>{{ energy.consumption }}周期</span><strong><FuelMetric :value="record.consumptionFuelVolume" :unit="energy.unit" /> / <FuelMetric :value="record.consumptionDistanceKm" :precision="1" unit="km" /></strong></p>
    <p><span>每公里{{ energy.cost }}</span><strong><FuelMetric :value="record.costPerKm" :precision="3" unit="元/km" /></strong></p>
    <p><span>周期实付{{ energy.cost }}</span><strong><FuelMetric :value="record.consumptionAmount" prefix="¥" /></strong></p>
    <p><span>里程差</span><strong><FuelMetric :value="record.distanceKm || null" :precision="1" unit="km" /></strong></p>
    <p><span>{{ energy.volume }}</span><strong><FuelMetric :value="record.fuelVolume" :unit="energy.unit" /></strong></p>
    <p><span>{{ energy.meter }}单价</span><strong><FuelMetric :value="record.machineUnitPrice" :precision="3" :unit="'元/' + energy.unit" /></strong></p>
    <p><span>{{ energy.meter }}金额</span><strong><FuelMetric :value="record.totalAmount" prefix="¥" /></strong></p>
    <p><span>实付单价</span><strong><FuelMetric :value="record.unitPrice" :precision="3" :unit="'元/' + energy.unit" /></strong></p>
    <p><span>优惠后金额</span><strong><FuelMetric :value="record.discountedAmount" prefix="¥" /></strong></p>
    <p><span>优惠金额</span><strong><FuelMetric :value="record.discountAmount" prefix="¥" /></strong></p>
    <p><span>{{ record.fuelType === 'ELECTRIC' ? '充电类型' : '燃油标号' }}</span><strong>{{ formatFuelTypeText(record.fuelType) }}</strong></p>
    <p><span>{{ energy.name }}方式</span><strong>{{ formatFillTypeText(record.fillType, record.fuelType) }}</strong></p>
    <p v-if="record.fuelType !== 'ELECTRIC'"><span>油量警告灯</span><strong>{{ record.fuelWarningLight ? '已亮' : '未亮' }}</strong></p>
    <p><span>上次记录</span><strong>{{ record.lastRecordKnown ? '已记录' : '未记录' }}</strong></p>
    <p><span>{{ energy.station }}名称</span><strong>{{ record.stationName || '-' }}</strong></p>
    <p class="wide"><span>备注</span><strong>{{ record.note || '-' }}</strong></p>
  </div>

  <AttachmentGallery v-if="record.attachments?.length" :attachments="record.attachments" />
</template>

<script setup>
import {computed} from 'vue'
import AttachmentGallery from '@/components/AttachmentGallery.vue'
import FuelMetric from '@/components/FuelMetric.vue'
import {fuelEnergyOptions} from '@/utils/fuelRecordForm'
import {formatFillTypeText, getFuelDisplay} from '@/utils/fuelDisplay'

const props = defineProps({record: {type: Object, required: true}})
const energy = computed(() => getFuelDisplay(props.record.fuelType))
const formatDateTime = (value) => value ? String(value).replace('T', ' ').slice(0, 16) : '-'
const formatFuelTypeText = (value) => fuelEnergyOptions(value).fuelTypeOptions.find((item) => item.value === value)?.label || value || '-'
</script>

<style scoped>
.detail-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.detail-grid p {
  margin: 0;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--theme-surface-muted);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.detail-grid span {
  font-size: 12px;
  color: var(--theme-text-muted);
}

.detail-grid strong {
  line-height: 1.5;
  word-break: break-word;
}

.detail-grid .wide {
  grid-column: 1 / -1;
}

@media (max-width: 860px) {
  .detail-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 720px) {
  .detail-grid { grid-template-columns: 1fr; }
}
</style>
