<template>
  <MacDialog :model-value="Boolean(detail)" :title="detail?.title || ''" width="560px"
    :confirm-on-dirty="false" @update:model-value="close">
    <dl v-if="detail" class="record-details">
      <template v-for="[label, value] in detail.fields" :key="label">
        <dt>{{ label }}</dt>
        <dd>{{ value === '' ? '—' : value ?? '—' }}</dd>
      </template>
    </dl>
  </MacDialog>
</template>

<script setup>
import MacDialog from './MacDialog.vue'

const detail = defineModel({type: Object, default: null})

function close(open) {
  if (!open) detail.value = null
}
</script>

<style scoped>
.record-details {
  display: grid;
  grid-template-columns: minmax(5em, auto) minmax(0, 1fr);
  gap: 12px 20px;
  margin: 0;
}

.record-details dt {
  color: var(--theme-text-muted);
}

.record-details dd {
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
