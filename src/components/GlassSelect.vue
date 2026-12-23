<template>
  <div class="glass-select" :class="{disabled}" v-bind="containerAttrs()" ref="selectRef" @keydown="handleKeydown" @focusout="handleFocusout">
    <button
      ref="trigger"
      type="button"
      class="glass-select-trigger"
      :class="triggerClass"
      :disabled="disabled"
      v-bind="triggerAttrs()"
      aria-haspopup="listbox"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="open ? listboxId : undefined"
      @click="toggle"
    >
      <span class="glass-select-value" :class="{placeholder: !selectedOption}">
        {{ displayLabel }}
      </span>
      <span class="glass-select-chevron" aria-hidden="true"></span>
    </button>

    <transition name="glass-select-fade">
      <div v-if="open" :id="listboxId" class="glass-select-menu" role="listbox">
        <button
          v-for="option in options"
          :key="`${option.value}`"
          type="button"
          class="glass-select-option"
          :class="{active: option.value === modelValue}"
          role="option"
          tabindex="-1"
          :aria-selected="option.value === modelValue ? 'true' : 'false'"
          @click="select(option)"
        >
          <span>{{ option.label }}</span>
          <span v-if="option.value === modelValue" class="glass-select-check" aria-hidden="true"></span>
        </button>
      </div>
    </transition>
  </div>
</template>

<script>
let selectIdSeed = 0

export default {
  name: 'GlassSelect',
  inheritAttrs: false,
  props: {
    modelValue: {
      type: [String, Number, Boolean],
      default: ''
    },
    options: {
      type: Array,
      default: () => []
    },
    disabled: {
      type: Boolean,
      default: false
    },
    placeholder: {
      type: String,
      default: '请选择'
    },
    triggerClass: {
      type: [String, Array, Object],
      default: ''
    }
  },
  emits: ['update:modelValue', 'change'],
  data() {
    selectIdSeed += 1
    return {
      open: false,
      selectId: selectIdSeed
    }
  },
  computed: {
    listboxId() {
      return `glass-select-listbox-${this.selectId}`
    },
    selectedOption() {
      return this.options.find((option) => option.value === this.modelValue) || null
    },
    displayLabel() {
      return this.selectedOption ? this.selectedOption.label : this.placeholder
    }
  },
  watch: {
    disabled(value) {
      if (value) {
        this.open = false
      }
    }
  },
  mounted() {
    document.addEventListener('click', this.handleDocumentClick)
  },
  beforeUnmount() {
    document.removeEventListener('click', this.handleDocumentClick)
  },
  methods: {
    containerAttrs() {
      const {'aria-label': label, 'aria-labelledby': labelledBy, 'aria-describedby': describedBy, ...attrs} = this.$attrs
      return attrs
    },
    triggerAttrs() {
      return {
        'aria-label': this.$attrs['aria-label'],
        'aria-labelledby': this.$attrs['aria-labelledby'],
        'aria-describedby': this.$attrs['aria-describedby']
      }
    },
    toggle() {
      if (this.disabled) {
        return
      }
      this.open = !this.open
    },
    close() {
      this.open = false
    },
    select(option) {
      if (this.disabled) {
        return
      }
      this.$emit('update:modelValue', option.value)
      this.$emit('change', option.value)
      this.$refs.trigger?.focus()
      this.close()
    },
    handleDocumentClick(event) {
      if (!this.open || this.$refs.selectRef?.contains(event.target)) {
        return
      }
      this.close()
    },
    handleFocusout(event) {
      if (event.relatedTarget && !this.$refs.selectRef?.contains(event.relatedTarget)) this.close()
    },
    async handleKeydown(event) {
      if (this.open && event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        this.$refs.trigger?.focus()
        this.close()
        return
      }

      const direction = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
      if (!direction || this.disabled || !this.options.length) return
      event.preventDefault()
      this.open = true
      await this.$nextTick()
      const controls = [...(this.$refs.selectRef?.querySelectorAll('[role="option"]') || [])]
      const focused = controls.indexOf(document.activeElement)
      const selected = this.options.indexOf(this.selectedOption)
      const target = focused < 0
        ? (selected >= 0 ? selected : direction > 0 ? 0 : controls.length - 1)
        : (focused + direction + controls.length) % controls.length
      controls[target]?.focus()
    }
  }
}
</script>

<style scoped>
.glass-select {
  position: relative;
  min-width: 132px;
}

.glass-select-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: 40px;
  padding: 0 13px 0 15px;
  border: 1px solid var(--theme-border-strong);
  border-radius: 12px;
  color: var(--theme-text);
  cursor: pointer;
  background: var(--theme-field-surface);
  box-shadow: inset 0 0.5px 0 var(--theme-highlight-soft);
  transition:
    border-color 160ms var(--theme-ease-out, ease),
    background-color 160ms var(--theme-ease-out, ease),
    box-shadow 160ms var(--theme-ease-out, ease),
    transform 120ms var(--theme-ease-out, ease);
}

@media (hover: hover) and (pointer: fine) {
  .glass-select-trigger:hover:not(:disabled) {
    border-color: color-mix(in srgb, var(--theme-accent) 48%, var(--theme-border));
    background: var(--theme-surface-hover);
  }
}

.glass-select-trigger:active:not(:disabled) {
  transform: scale(var(--theme-press-scale, 0.97));
  transition-duration: 100ms;
}

.glass-select-trigger:focus-visible {
  outline: none;
  border-color: var(--theme-accent);
  box-shadow: 0 0 0 3px var(--theme-focus-ring);
}

.glass-select-trigger:disabled {
  cursor: not-allowed;
  opacity: 0.58;
}

.glass-select-value {
  overflow: hidden;
  color: var(--theme-text);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.glass-select-value.placeholder {
  color: var(--theme-text-muted);
}

.glass-select-chevron {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  border-right: 1.75px solid var(--theme-text-muted);
  border-bottom: 1.75px solid var(--theme-text-muted);
  transform: translateY(-2px) rotate(45deg);
}

.glass-select-menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 60;
  width: 100%;
  min-width: max-content;
  max-height: 260px;
  overflow: auto;
  padding: 6px;
  border: 1px solid var(--theme-border-strong);
  border-radius: 14px;
  background: var(--theme-popover-surface);
  box-shadow:
    var(--theme-shadow-md),
    inset 0 0.5px 0 var(--theme-highlight-soft);
  backdrop-filter: var(--theme-chrome-blur);
  -webkit-backdrop-filter: var(--theme-chrome-blur);
  transform-origin: top center;
}

.glass-select-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  min-height: 36px;
  padding: 0 10px;
  border: 0;
  border-radius: 9px;
  color: var(--theme-text-soft);
  cursor: pointer;
  background: transparent;
  font-size: 13px;
  font-weight: 400;
  text-align: left;
  white-space: nowrap;
  transition: background-color 140ms ease, color 140ms ease;
}

.glass-select-option.active {
  color: var(--theme-text);
  font-weight: 500;
  background: var(--theme-accent-soft);
}

.glass-select-option:focus-visible {
  color: var(--theme-text);
  background: var(--theme-accent-soft);
  outline: none;
}

@media (hover: hover) and (pointer: fine) {
  .glass-select-option:hover {
    color: var(--theme-text);
    background: var(--theme-accent-soft);
  }
}

.glass-select-check {
  width: 7px;
  height: 12px;
  border-right: 1.75px solid var(--theme-accent);
  border-bottom: 1.75px solid var(--theme-accent);
  transform: rotate(40deg);
}

.glass-select-fade-enter-active {
  transition:
    opacity 160ms var(--theme-ease-out, ease),
    transform 160ms var(--theme-ease-out, ease);
}

.glass-select-fade-leave-active {
  transition:
    opacity 120ms ease-out,
    transform 120ms ease-out;
}

.glass-select-fade-enter-from,
.glass-select-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.97);
}

@media (max-width: 720px) {
  .glass-select-trigger {
    min-height: 44px;
    font-size: 16px;
  }

  .glass-select-value {
    font-size: 16px;
  }

  .glass-select-option {
    min-height: 44px;
    font-size: 15px;
  }
}
</style>
