<script setup>
import MessageHost from './MessageHost.vue'
import ThemeToggle from './ThemeToggle.vue'

defineProps({
  title: { type: String, required: true },
  icon: String,
})
defineEmits(['back'])
</script>

<template>
  <header class="app-page-header">
    <button type="button" class="app-return" aria-label="返回工作台" title="返回工作台" @click="$emit('back')">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>
    <img v-if="icon" :src="icon" alt="" width="36" height="36" />
    <h1>{{ title }}</h1>
    <div class="app-header-actions">
      <ThemeToggle />
      <MessageHost inline />
    </div>
    <div v-if="$slots.default" class="app-summary"><slot /></div>
  </header>
</template>

<style scoped>
.app-page-header {
  position: relative;
  z-index: 20;
  display: grid;
  grid-template-columns: auto auto 1fr auto;
  align-items: center;
  gap: 10px;
  margin-bottom: 18px;
  color: var(--theme-text);
}
.app-page-header h1 {
  grid-column-end: 4;
  margin: 0;
  font-size: clamp(21px, 3vw, 30px);
  font-weight: 650;
  line-height: 1.15;
  letter-spacing: -0.02em;
}
.app-page-header h1:first-of-type { grid-column-start: 2; }
.app-page-header img + h1:first-of-type { grid-column-start: 3; }
.app-header-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.app-return {
  display: inline-grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 14px;
  border: 1px solid var(--theme-border);
  background: var(--theme-control-surface);
  color: var(--theme-text);
  cursor: pointer;
  transition:
    background-color 160ms var(--theme-ease-out, ease),
    border-color 160ms var(--theme-ease-out, ease),
    color 160ms var(--theme-ease-out, ease),
    transform 120ms var(--theme-ease-out, ease);
}
@media (hover: hover) and (pointer: fine) {
  .app-return:hover {
    border-color: var(--theme-border-strong);
    background: var(--theme-surface-hover);
    color: var(--theme-accent);
  }
}
.app-return:active {
  transform: scale(var(--theme-press-scale, 0.97));
  transition-duration: 100ms;
}
.app-return:focus-visible {
  outline: 3px solid var(--theme-focus-ring);
  outline-offset: 2px;
}
.app-summary {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  font-size: 13px;
  color: var(--theme-text-muted);
}
@media (max-width: 720px) {
  .app-header-actions {
    gap: 8px;
  }
  .app-header-actions :deep(.theme-toggle) {
    width: 44px;
    height: 44px;
    flex-basis: 44px;
    border-radius: 14px;
  }
}
</style>
