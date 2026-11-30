<template>
  <nav v-if="lastPage > 1" class="knowledge-pagination" :aria-label="label">
    <button type="button" :disabled="loading || pageNo <= 1" @click="$emit('change', pageNo - 1)">上一页</button>
    <span aria-live="polite">第 {{ pageNo }} / {{ lastPage }} 页 · {{ total }} 条</span>
    <button type="button" :disabled="loading || pageNo >= lastPage" @click="$emit('change', pageNo + 1)">下一页</button>
  </nav>
</template>

<script setup>
import {computed} from 'vue'

const props = defineProps({
  label: {type: String, required: true},
  pageNo: {type: Number, required: true},
  pageSize: {type: Number, required: true},
  total: {type: Number, required: true},
  loading: Boolean
})

defineEmits(['change'])
const lastPage = computed(() => Math.ceil(props.total / props.pageSize))
</script>

<style scoped>
.knowledge-pagination { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px; margin-top: 12px; color: var(--theme-text-muted); font-size: 12px; }
.knowledge-pagination button { min-height: 44px; padding: 0 12px; border: 1px solid var(--theme-border); border-radius: 10px; background: var(--theme-surface-muted); color: var(--theme-text); cursor: pointer; }
.knowledge-pagination button:disabled { opacity: .5; cursor: default; }
</style>
