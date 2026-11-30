<template>
  <section class="unfinished-reuse-panel">
    <div class="unfinished-reuse-head">
      <div>
        <strong>继续未完成内容</strong>
        <small>选择可带入新日志；点击完成会立即更新原日志。</small>
      </div>
      <button
        v-if="loadError"
        type="button"
        class="unfinished-retry"
        :disabled="loading"
        @click="emit('retry')"
      >重新加载</button>
      <span v-else-if="items.length" class="unfinished-count">
        {{ items.length }} 项
      </span>
    </div>
    <p v-if="loading" class="unfinished-feedback">正在查找未完成内容…</p>
    <p v-else-if="loadError" class="unfinished-feedback is-error">{{ loadError }}</p>
    <div v-else-if="items.length" class="unfinished-option-list">
      <div v-for="item in items" :key="item.id" class="unfinished-option-row">
        <button
          type="button"
          :disabled="completingItemId !== null"
          class="unfinished-option"
          @click="emit('reuse', item)"
        >
          <span class="unfinished-option-meta">
            {{ formatProjectText(item.projectCode) }} · {{ item.logDate }}
          </span>
          <strong>{{ item.workItem }}</strong>
          <em>带入</em>
        </button>
        <button
          type="button"
          class="unfinished-complete"
          :disabled="completingItemId !== null"
          :aria-label="`完成：${item.workItem}`"
          @click="emit('complete', item)"
        >{{ completingItemId === item.id ? '完成中…' : '完成' }}</button>
      </div>
    </div>
    <p v-else class="unfinished-feedback">暂无可继续的未完成内容</p>
  </section>
</template>

<script setup>
defineProps({
  items: {type: Array, required: true},
  loading: Boolean,
  loadError: {type: String, default: ''},
  completingItemId: {type: [String, Number], default: null},
  formatProjectText: {type: Function, required: true}
})
const emit = defineEmits(['retry', 'reuse', 'complete'])
</script>

<style scoped>
.unfinished-reuse-panel {
  display: grid;
  gap: 9px;
  padding: 11px;
  border: 1px solid color-mix(in srgb, var(--theme-warning) 24%, var(--theme-border));
  border-radius: 14px;
  background:
    linear-gradient(135deg, var(--theme-warning-soft), transparent 55%),
    var(--theme-surface-muted);
}

.unfinished-reuse-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.unfinished-reuse-head > div {
  display: grid;
  gap: 2px;
}

.unfinished-reuse-head strong {
  color: var(--theme-text);
  font-size: 12px;
}

.unfinished-reuse-head small,
.unfinished-feedback {
  color: var(--theme-text-muted);
  font-size: 11px;
}

.unfinished-count {
  flex: 0 0 auto;
  color: var(--theme-warning);
  font-size: 11px;
  font-weight: 750;
}

.unfinished-retry {
  min-height: 28px;
  padding: 0 9px;
  border: 1px solid var(--theme-border);
  border-radius: 8px;
  color: var(--theme-link);
  background: var(--theme-control-surface);
  cursor: pointer;
  font-size: 11px;
  font-weight: 700;
}

.unfinished-feedback {
  margin: 0;
  padding: 4px 2px;
}

.unfinished-feedback.is-error {
  color: var(--theme-danger);
}

.unfinished-option-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
  max-height: 164px;
  overflow-y: auto;
}

.unfinished-option-row {
  display: flex;
  gap: 6px;
  min-width: 0;
}

.unfinished-option-row .unfinished-option {
  flex: 1;
}

.unfinished-complete {
  flex-shrink: 0;
  border: 1px solid var(--theme-divider);
  border-radius: 10px;
  padding: 0 10px;
  color: var(--theme-text);
  background: var(--theme-control-surface);
  cursor: pointer;
}

.unfinished-complete:disabled,
.unfinished-option:disabled {
  opacity: 0.6;
  cursor: wait;
}

.unfinished-option {
  position: relative;
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 9px 42px 9px 10px;
  border: 1px solid var(--theme-divider);
  border-radius: 10px;
  color: var(--theme-text);
  background: var(--theme-control-surface);
  cursor: pointer;
  text-align: left;
  transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease;
}

.unfinished-option:hover,
.unfinished-option:focus-visible {
  transform: translateY(-1px);
  border-color: color-mix(in srgb, var(--theme-warning) 48%, var(--theme-border));
  background: var(--theme-surface-hover);
}

.unfinished-option-meta {
  overflow: hidden;
  color: var(--theme-text-muted);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.unfinished-option strong {
  overflow: hidden;
  display: -webkit-box;
  color: var(--theme-text-soft);
  font-size: 12px;
  font-weight: 650;
  line-height: 1.45;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.unfinished-option em {
  position: absolute;
  top: 50%;
  right: 10px;
  color: var(--theme-warning);
  font-size: 10px;
  font-style: normal;
  font-weight: 800;
  transform: translateY(-50%);
}

@media (max-width: 720px) {
  .unfinished-option-list {
    grid-template-columns: 1fr;
    max-height: 190px;
  }
}
</style>
