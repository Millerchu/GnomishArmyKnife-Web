<template>
  <Teleport to="body">
    <Transition :name="transitionName">
      <div
        v-if="modelValue"
        ref="dialogMask"
        class="mac-dialog-mask"
        :class="[mobilePresentationClass, {'is-instant': instant}]"
        :style="{zIndex: dialogZIndex}"
        role="presentation"
        @pointerdown="activateDialog"
        @click.self="handleMaskClick"
      >
        <section
          ref="dialogPanel"
          class="mac-dialog-panel"
          :class="[
            panelClass,
            mobilePresentationClass,
            {
              dragging: isDragging,
              'sheet-dragging': isSheetDragging,
              'sheet-settling': isSheetSettling,
              'is-instant': instant
            }
          ]"
          :inert="isCloseConfirmationVisible || undefined"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :style="panelStyle"
          tabindex="-1"
        >
          <div
            v-if="mobilePresentation === 'sheet'"
            class="mac-dialog-grabber"
            aria-hidden="true"
            @pointerdown="startSheetDrag"
            @pointermove="moveSheetDrag"
            @pointerup="endSheetDrag"
            @pointercancel="endSheetDrag"
          >
            <span class="mac-dialog-grabber-pill"></span>
          </div>

          <header
            class="mac-dialog-head"
            :class="{draggable: isDesktopDragAvailable}"
            @pointerdown="handleHeaderPointerDown"
            @pointermove="handleHeaderPointerMove"
            @pointerup="handleHeaderPointerUp"
            @pointercancel="handleHeaderPointerUp"
          >
            <div class="mac-dialog-title-block">
              <h3 :id="titleId" class="mac-dialog-title">{{ title }}</h3>
              <p v-if="subtitle" class="mac-dialog-subtitle">{{ subtitle }}</p>
            </div>
            <button
              type="button"
              class="mac-dialog-close close"
              :disabled="closeDisabled"
              aria-label="关闭弹窗"
              title="关闭"
              @pointerdown.stop
              @click="requestClose"
            >
              <span class="mac-dialog-close-circle" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </span>
            </button>
          </header>

          <div class="mac-dialog-body">
            <slot/>
          </div>

          <footer v-if="$slots.footer" class="mac-dialog-actions">
            <slot name="footer"/>
          </footer>
        </section>

        <Transition name="mac-dialog-confirm">
          <div
            v-if="isCloseConfirmationVisible"
            class="mac-dialog-confirm-layer"
            role="presentation"
            @click.stop
          >
            <section
              ref="closeConfirmation"
              class="mac-dialog-confirm-card"
              role="alertdialog"
              aria-modal="true"
              :aria-labelledby="closeConfirmationTitleId"
              :aria-describedby="closeConfirmationDescriptionId"
              @keydown.tab="handleCloseConfirmationTab"
            >
              <div class="mac-dialog-confirm-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M12 8.1v5.2"/>
                  <path d="M12 16.8h.01"/>
                  <path d="M10.2 4.7 3.3 17a2 2 0 0 0 1.8 3h13.8a2 2 0 0 0 1.8-3L13.8 4.7a2 2 0 0 0-3.6 0Z"/>
                </svg>
              </div>
              <div class="mac-dialog-confirm-copy">
                <span>未保存的内容</span>
                <h4 :id="closeConfirmationTitleId">放弃未保存的更改？</h4>
                <p :id="closeConfirmationDescriptionId">
                  “{{ title }}”中的修改尚未保存。关闭后，本次填写内容将无法恢复。
                </p>
              </div>
              <div class="mac-dialog-confirm-actions">
                <button
                  ref="continueEditingButton"
                  type="button"
                  class="mac-dialog-confirm-keep"
                  @click="dismissCloseConfirmation"
                >
                  继续填写
                </button>
                <button
                  type="button"
                  class="mac-dialog-confirm-discard"
                  @click="confirmClose"
                >
                  放弃更改并关闭
                </button>
              </div>
            </section>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import {reactive} from 'vue'

import {
  canRequestDialogClose,
  rubberbandSheetOffset,
  shouldDismissSheetOnRelease
} from './macDialogState.js'

let dialogIdSeed = 0

const DIALOG_Z_INDEX_BASE = 90
const DIALOG_Z_INDEX_STEP = 2
const DIALOG_DRAG_GUTTER_PX = 12
const MOBILE_VIEWPORT_MAX_PX = 720
const SHEET_VELOCITY_SAMPLE_COUNT = 5
const MOBILE_PRESENTATION_CLASS_BY_MODE = Object.freeze({
  window: 'mobile-presentation-window',
  sheet: 'mobile-presentation-sheet',
  fullScreen: 'mobile-presentation-full-screen'
})
const FOCUSABLE_ELEMENT_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])'
].join(',')
const activeDialogIdStack = reactive([])

export default {
  name: 'MacDialog',
  props: {
    trapFocus: Boolean,
    instant: {
      type: Boolean,
      default: false
    },
    modelValue: {
      type: Boolean,
      default: false
    },
    title: {
      type: String,
      required: true
    },
    subtitle: {
      type: String,
      default: ''
    },
    width: {
      type: String,
      default: '720px'
    },
    closeOnMask: {
      type: Boolean,
      default: false
    },
    confirmOnDirty: {
      type: Boolean,
      default: true
    },
    dirty: {
      type: Boolean,
      default: null
    },
    // 业务表单快照覆盖 DOM 兜底，包含附件、子表和自定义控件的真实待提交值。
    formState: {
      type: [Object, Array, String],
      default: undefined
    },
    formReady: {
      type: Boolean,
      default: true
    },
    // 仅在载入另一份表单或保存成功后切换，提交失败不得重置未保存状态。
    formBaselineKey: {
      type: [String, Number],
      default: 0
    },
    closeDisabled: {
      type: Boolean,
      default: false
    },
    panelClass: {
      type: [String, Array, Object],
      default: ''
    },
    mobilePresentation: {
      type: String,
      default: 'window',
      validator: (value) => Object.hasOwn(MOBILE_PRESENTATION_CLASS_BY_MODE, value)
    }
  },
  emits: [
    'update:modelValue',
    'cancel',
    'close'
  ],
  data() {
    dialogIdSeed += 1
    return {
      dialogId: dialogIdSeed,
      openerFocusElement: null,
      isKeydownListening: false,
      viewportWidth: typeof window === 'undefined' ? 0 : window.innerWidth,
      dragOffset: {x: 0, y: 0},
      dragState: null,
      sheetOffsetY: 0,
      sheetDragState: null,
      isSheetSettling: false,
      sheetSettleTimer: null,
      initialEditableState: null,
      isCloseConfirmationVisible: false,
      closeRequestFocusElement: null
    }
  },
  computed: {
    transitionName() {
      return this.instant ? 'mac-dialog-instant' : 'mac-dialog'
    },
    isDragging() {
      return this.dragState !== null
    },
    isSheetDragging() {
      return this.sheetDragState !== null
    },
    isMobileSheetMode() {
      return this.mobilePresentation === 'sheet'
        && this.viewportWidth > 0
        && this.viewportWidth <= MOBILE_VIEWPORT_MAX_PX
    },
    isDesktopDragAvailable() {
      return !this.instant && this.viewportWidth > MOBILE_VIEWPORT_MAX_PX
    },
    mobilePresentationClass() {
      return MOBILE_PRESENTATION_CLASS_BY_MODE[this.mobilePresentation]
    },
    panelStyle() {
      const style = {
        maxWidth: this.width,
        width: this.width,
        '--mac-dialog-drag-x': `${this.dragOffset.x}px`,
        '--mac-dialog-drag-y': `${this.dragOffset.y + this.sheetOffsetY}px`
      }
      if (this.sheetOffsetY !== 0) {
        style.transform = `translate3d(0px, ${this.sheetOffsetY}px, 0)`
      }
      return style
    },
    dialogStackIndex() {
      return activeDialogIdStack.indexOf(this.dialogId)
    },
    dialogZIndex() {
      const stackIndex = Math.max(this.dialogStackIndex, 0)
      return DIALOG_Z_INDEX_BASE + stackIndex * DIALOG_Z_INDEX_STEP
    },
    titleId() {
      return `mac-dialog-title-${this.dialogId}`
    },
    closeConfirmationTitleId() {
      return `mac-dialog-close-confirmation-title-${this.dialogId}`
    },
    closeConfirmationDescriptionId() {
      return `mac-dialog-close-confirmation-description-${this.dialogId}`
    }
  },
  watch: {
    formReady(isReady) {
      if (isReady && this.modelValue && this.initialEditableState === null) {
        this.captureInitialEditableState()
      }
    },
    formBaselineKey() {
      this.resetDragOffset()
      this.resetSheetDrag()
      if (this.modelValue) this.captureInitialEditableState()
    },
    modelValue(isOpen) {
      this.resetDragOffset()
      this.resetSheetDrag()
      if (isOpen) {
        this.rememberOpenerFocus()
        this.activateDialog()
        this.addKeydownListener()
        this.focusOnOpen()
        this.captureInitialEditableState()
        return
      }

      this.resetCloseProtection()
      this.deactivateDialog()
      this.restoreOpenerFocus()
    }
  },
  mounted() {
    window.addEventListener('resize', this.updateViewportWidth)
    if (this.modelValue) {
      this.rememberOpenerFocus()
      this.activateDialog()
      this.addKeydownListener()
      this.focusOnOpen()
      this.captureInitialEditableState()
    }
  },
  beforeUnmount() {
    window.removeEventListener('resize', this.updateViewportWidth)
    this.clearSheetSettleTimer()
    this.deactivateDialog()
  },
  methods: {
    rememberOpenerFocus() {
      const active = document.activeElement
      if (active && active !== document.body && active !== document.documentElement) {
        this.openerFocusElement = active
      } else {
        this.openerFocusElement = null
      }
    },
    restoreOpenerFocus() {
      const opener = this.openerFocusElement
      this.openerFocusElement = null
      if (!opener?.isConnected) return
      const active = document.activeElement
      const panel = this.$refs.dialogPanel
      if (!active || active === document.body || active === document.documentElement || panel?.contains(active)) {
        opener.focus?.()
      }
    },
    resetDragOffset() {
      this.dragOffset = {x: 0, y: 0}
      this.dragState = null
    },
    clearSheetSettleTimer() {
      if (this.sheetSettleTimer !== null) {
        clearTimeout(this.sheetSettleTimer)
        this.sheetSettleTimer = null
      }
    },
    resetSheetDrag() {
      this.clearSheetSettleTimer()
      this.sheetDragState = null
      this.isSheetSettling = false
      this.sheetOffsetY = 0
    },
    settleSheetToZero() {
      this.clearSheetSettleTimer()
      this.isSheetSettling = true
      this.sheetOffsetY = 0
      this.sheetSettleTimer = setTimeout(() => {
        this.isSheetSettling = false
        this.sheetSettleTimer = null
      }, 280)
    },
    requestClose() {
      const canClose = canRequestDialogClose({
        modelValue: this.modelValue,
        closeDisabled: this.closeDisabled
      })
      if (!canClose) {
        return false
      }

      if (this.shouldConfirmClose()) {
        this.openCloseConfirmation()
        return false
      }

      this.performClose()
      return true
    },
    performClose() {
      this.resetCloseProtection()
      this.deactivateDialog()
      this.resetDragOffset()
      this.resetSheetDrag()
      this.$emit('update:modelValue', false)
      this.$emit('cancel')
      this.$emit('close')
      this.restoreOpenerFocus()
    },
    confirmClose() {
      this.performClose()
    },
    openCloseConfirmation() {
      if (this.isCloseConfirmationVisible) {
        return
      }

      this.closeRequestFocusElement = document.activeElement
      this.isCloseConfirmationVisible = true
      this.$nextTick(() => {
        this.$refs.continueEditingButton?.focus()
      })
    },
    dismissCloseConfirmation() {
      if (!this.isCloseConfirmationVisible) {
        return
      }

      const focusTarget = this.closeRequestFocusElement
      this.isCloseConfirmationVisible = false
      this.closeRequestFocusElement = null
      this.$nextTick(() => {
        if (focusTarget?.isConnected) {
          focusTarget.focus()
          return
        }
        this.$refs.dialogPanel?.focus()
      })
    },
    resetCloseProtection() {
      this.initialEditableState = null
      this.isCloseConfirmationVisible = false
      this.closeRequestFocusElement = null
    },
    captureInitialEditableState() {
      this.initialEditableState = null
      this.$nextTick(() => {
        if (this.modelValue && this.formReady) {
          this.initialEditableState = this.serializeEditableState()
        }
      })
    },
    serializeEditableState() {
      if (this.formState !== undefined) {
        return JSON.stringify(this.formState)
      }
      const editableElements = this.$refs.dialogPanel?.querySelectorAll([
        'input:not([type="button"]):not([type="submit"]):not([type="reset"])',
        'select',
        'textarea',
        '[contenteditable="true"]'
      ].join(',')) || []

      const editableState = [...editableElements].map((element) => {
        const tagName = element.tagName.toLowerCase()
        const inputType = element.type || ''
        let value = element.value
        if (inputType === 'checkbox' || inputType === 'radio') {
          value = element.checked
        } else if (inputType === 'file') {
          value = [...(element.files || [])]
            .map((file) => [file.name, file.size, file.lastModified])
        } else if (tagName === 'select' && element.multiple) {
          value = [...element.selectedOptions].map((option) => option.value)
        } else if (element.isContentEditable) {
          value = element.textContent
        }

        return [tagName, inputType, value]
      })
      return JSON.stringify(editableState)
    },
    shouldConfirmClose() {
      if (!this.confirmOnDirty) {
        return false
      }
      if (this.dirty !== null) {
        return this.dirty
      }
      if (this.initialEditableState === null) {
        return false
      }
      return this.serializeEditableState() !== this.initialEditableState
    },
    handleCloseConfirmationTab(event) {
      const focusableElements = [...(this.$refs.closeConfirmation?.querySelectorAll(
        FOCUSABLE_ELEMENT_SELECTOR
      ) || [])]
      if (focusableElements.length === 0) {
        return
      }

      const firstElement = focusableElements[0]
      const lastElement = focusableElements.at(-1)
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault()
        lastElement.focus()
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault()
        firstElement.focus()
      }
    },
    close() {
      this.requestClose()
    },
    addKeydownListener() {
      if (this.isKeydownListening) {
        return
      }

      document.addEventListener('keydown', this.handleKeydown)
      this.isKeydownListening = true
    },
    removeKeydownListener() {
      if (!this.isKeydownListening) {
        return
      }

      document.removeEventListener('keydown', this.handleKeydown)
      this.isKeydownListening = false
    },
    removeFromDialogStack() {
      const stackIndex = activeDialogIdStack.indexOf(this.dialogId)
      if (stackIndex >= 0) {
        activeDialogIdStack.splice(stackIndex, 1)
      }
    },
    activateDialog() {
      if (!this.modelValue) {
        return
      }

      this.removeFromDialogStack()
      activeDialogIdStack.push(this.dialogId)
    },
    deactivateDialog() {
      this.removeKeydownListener()
      this.removeFromDialogStack()
    },
    isTopmostDialog() {
      return activeDialogIdStack.at(-1) === this.dialogId
    },
    handleHeaderPointerDown(event) {
      if (this.isMobileSheetMode) {
        this.startSheetDrag(event)
        return
      }
      this.startDrag(event)
    },
    handleHeaderPointerMove(event) {
      if (this.sheetDragState) {
        this.moveSheetDrag(event)
        return
      }
      this.moveDrag(event)
    },
    handleHeaderPointerUp(event) {
      if (this.sheetDragState) {
        this.endSheetDrag(event)
        return
      }
      this.endDrag(event)
    },
    startSheetDrag(event) {
      if (
        !this.isMobileSheetMode
        || this.isCloseConfirmationVisible
        || event.isPrimary === false
        || (event.pointerType === 'mouse' && event.button !== 0)
        || event.target?.closest?.('button, a, input, select, textarea, [data-dialog-no-drag]')
      ) {
        return
      }
      const panel = this.$refs.dialogPanel
      if (!panel) return
      this.clearSheetSettleTimer()
      this.isSheetSettling = false
      const now = event.timeStamp || performance.now()
      this.sheetDragState = {
        pointerId: event.pointerId,
        startY: event.clientY,
        originY: this.sheetOffsetY,
        panelHeight: panel.getBoundingClientRect().height || 400,
        samples: [{y: event.clientY, t: now}]
      }
      event.currentTarget?.setPointerCapture?.(event.pointerId)
    },
    moveSheetDrag(event) {
      if (!this.sheetDragState || event.pointerId !== this.sheetDragState.pointerId) {
        return
      }
      const rawDelta = this.sheetDragState.originY + (event.clientY - this.sheetDragState.startY)
      this.sheetOffsetY = rubberbandSheetOffset(rawDelta, this.sheetDragState.panelHeight)
      const now = event.timeStamp || performance.now()
      this.sheetDragState.samples.push({y: event.clientY, t: now})
      if (this.sheetDragState.samples.length > SHEET_VELOCITY_SAMPLE_COUNT) {
        this.sheetDragState.samples.shift()
      }
    },
    endSheetDrag(event) {
      if (!this.sheetDragState || event.pointerId !== this.sheetDragState.pointerId) {
        return
      }
      event.currentTarget?.releasePointerCapture?.(event.pointerId)
      const {samples, panelHeight} = this.sheetDragState
      const first = samples[0]
      const last = samples.at(-1)
      const dt = last && first ? last.t - first.t : 0
      const velocityY = dt > 0 ? ((last.y - first.y) / dt) * 1000 : 0
      const offsetY = this.sheetOffsetY
      this.sheetDragState = null

      const shouldDismiss = shouldDismissSheetOnRelease({
        offsetY,
        velocityY,
        panelHeight,
        closeDisabled: this.closeDisabled
      })
      if (shouldDismiss) {
        const closed = this.requestClose()
        if (!closed) {
          this.settleSheetToZero()
        }
        return
      }
      this.settleSheetToZero()
    },
    startDrag(event) {
      if (
        !this.isDesktopDragAvailable
        || event.button !== 0
        || event.isPrimary === false
        || event.target.closest('button, a, input, select, textarea, [data-dialog-no-drag]')
      ) {
        return
      }

      const dialogPanel = this.$refs.dialogPanel
      const dialogMask = this.$refs.dialogMask
      if (!dialogPanel || !dialogMask) {
        return
      }

      const panelRect = dialogPanel.getBoundingClientRect()
      const maskRect = dialogMask.getBoundingClientRect()
      const minX = this.dragOffset.x + maskRect.left + DIALOG_DRAG_GUTTER_PX - panelRect.left
      const maxX = this.dragOffset.x + maskRect.right - DIALOG_DRAG_GUTTER_PX - panelRect.right
      const minY = this.dragOffset.y + maskRect.top + DIALOG_DRAG_GUTTER_PX - panelRect.top
      const maxY = this.dragOffset.y + maskRect.bottom - DIALOG_DRAG_GUTTER_PX - panelRect.bottom

      this.dragState = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: this.dragOffset.x,
        originY: this.dragOffset.y,
        minX: Math.min(minX, maxX),
        maxX: Math.max(minX, maxX),
        minY: Math.min(minY, maxY),
        maxY: Math.max(minY, maxY)
      }
      event.currentTarget.setPointerCapture?.(event.pointerId)
      event.preventDefault()
    },
    moveDrag(event) {
      if (!this.dragState || event.pointerId !== this.dragState.pointerId) {
        return
      }

      const x = this.dragState.originX + event.clientX - this.dragState.startX
      const y = this.dragState.originY + event.clientY - this.dragState.startY
      this.dragOffset = {
        x: Math.min(this.dragState.maxX, Math.max(this.dragState.minX, x)),
        y: Math.min(this.dragState.maxY, Math.max(this.dragState.minY, y))
      }
    },
    endDrag(event) {
      if (!this.dragState || event.pointerId !== this.dragState.pointerId) {
        return
      }

      event.currentTarget.releasePointerCapture?.(event.pointerId)
      this.dragState = null
    },
    updateViewportWidth() {
      this.viewportWidth = window.innerWidth
    },
    handleMaskClick() {
      if (this.closeOnMask) {
        this.requestClose()
      }
    },
    focusOnOpen() {
      if (this.trapFocus) {
        this.$nextTick(() => {
          if (this.modelValue && this.isTopmostDialog()) this.$refs.dialogPanel?.focus()
        })
      }
    },
    handleDialogTab(event) {
      const panel = this.$refs.dialogPanel
      if (!panel) return
      const controls = [...panel.querySelectorAll(FOCUSABLE_ELEMENT_SELECTOR)]
        .filter(element => !element.closest('[hidden], [inert]') && getComputedStyle(element).display !== 'none')
      const first = controls[0] || panel
      const last = controls.at(-1) || panel
      const active = document.activeElement
      const outside = !panel.contains(active) || active === panel
      if (event.shiftKey && (outside || active === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (outside || active === last)) {
        event.preventDefault()
        first.focus()
      }
    },
    handleKeydown(event) {
      if (!event.defaultPrevented && event.key === 'Tab' && this.trapFocus
        && this.isTopmostDialog() && !this.isCloseConfirmationVisible) {
        this.handleDialogTab(event)
        return
      }
      if (
        event.defaultPrevented
        || event.key !== 'Escape'
        || !this.isTopmostDialog()
      ) {
        return
      }

      event.preventDefault()
      if (this.isCloseConfirmationVisible) {
        this.dismissCloseConfirmation()
        return
      }
      this.requestClose()
    }
  }
}
</script>

<style scoped>
.mac-dialog-mask {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--theme-scrim);
  backdrop-filter: blur(14px) saturate(118%);
  -webkit-backdrop-filter: blur(14px) saturate(118%);
}

.mac-dialog-panel {
  position: relative;
  isolation: isolate;
  width: min(100%, 720px);
  max-height: calc(100vh - 48px);
  max-height: calc(100dvh - 48px);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--theme-border-strong);
  border-radius: 22px;
  background: var(--theme-surface-raised);
  box-shadow:
    var(--theme-shadow-lg),
    inset 0 0.5px 0 var(--theme-highlight);
  backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  color: var(--theme-text);
  color-scheme: inherit;
  overflow: hidden;
  transform: translate3d(var(--mac-dialog-drag-x, 0px), var(--mac-dialog-drag-y, 0px), 0);
}

.mac-dialog-panel.sheet-dragging {
  transition: none !important;
}

.mac-dialog-panel.sheet-settling {
  transition: transform 260ms var(--theme-ease-sheet, cubic-bezier(0.32, 0.72, 0, 1));
}

.mac-dialog-grabber {
  display: none;
}

.mac-dialog-head {
  position: relative;
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 44px;
  align-items: center;
  column-gap: 12px;
  min-height: 60px;
  padding: 12px 14px 12px 20px;
  border-bottom: 1px solid var(--theme-divider);
  background: var(--theme-chrome-surface);
}

.mac-dialog-title-block {
  min-width: 0;
  text-align: left;
}

.mac-dialog-head.draggable {
  cursor: grab;
  user-select: none;
}

.mac-dialog-panel.dragging,
.mac-dialog-panel.dragging .mac-dialog-head {
  cursor: grabbing;
}

.mac-dialog-panel.dragging {
  transition: none !important;
}

.mac-dialog-title {
  margin: 0;
  color: var(--theme-text);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: var(--theme-tracking-title, -0.016em);
  overflow-wrap: anywhere;
}

.mac-dialog-subtitle {
  margin: 2px 0 0;
  overflow: hidden;
  color: var(--theme-text-muted);
  font-size: 12px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mac-dialog-close {
  display: inline-grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--theme-text-soft);
  cursor: pointer;
  justify-self: end;
  transition: transform 100ms var(--theme-ease-out, ease-out);
}

.mac-dialog-close-circle {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--theme-border);
  border-radius: 999px;
  background: var(--theme-control-surface);
  color: var(--theme-text-soft);
  transition:
    background-color 140ms var(--theme-ease-out, ease),
    border-color 140ms var(--theme-ease-out, ease),
    color 140ms var(--theme-ease-out, ease);
}

@media (hover: hover) and (pointer: fine) {
  .mac-dialog-close:not(:disabled):hover .mac-dialog-close-circle {
    border-color: var(--theme-border-strong);
    background: var(--theme-surface-hover);
    color: var(--theme-text);
  }
}

.mac-dialog-close:not(:disabled):active {
  transform: scale(0.94);
}

.mac-dialog-close:focus-visible {
  outline: 3px solid var(--theme-focus-ring);
  outline-offset: -2px;
}

.mac-dialog-close:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}

.mac-dialog-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  padding: 20px;
  background: transparent;
  scrollbar-gutter: stable;
}

.mac-dialog-actions {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 13px 18px max(15px, env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--theme-divider);
  background: var(--theme-chrome-surface);
  backdrop-filter: var(--theme-chrome-blur);
  -webkit-backdrop-filter: var(--theme-chrome-blur);
}

.mac-dialog-panel :deep(input:not([type="checkbox"]):not([type="radio"]):not([type="file"])),
.mac-dialog-panel :deep(select),
.mac-dialog-panel :deep(textarea) {
  border: 1px solid var(--theme-border-strong) !important;
  border-radius: 10px !important;
  background: var(--theme-field-surface) !important;
  box-shadow: inset 0 0.5px 0 var(--theme-highlight-soft) !important;
}

.mac-dialog-panel :deep(input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):focus),
.mac-dialog-panel :deep(select:focus),
.mac-dialog-panel :deep(textarea:focus) {
  border-color: var(--theme-accent) !important;
  box-shadow: 0 0 0 3px var(--theme-focus-ring) !important;
}

.mac-dialog-panel :deep(.action-btn) {
  border-color: color-mix(in srgb, var(--theme-accent) 70%, var(--theme-border)) !important;
  background: var(--theme-accent) !important;
  box-shadow:
    inset 0 0.5px 0 rgba(255, 255, 255, 0.28),
    var(--theme-shadow-xs) !important;
  color: var(--theme-on-accent) !important;
  font-weight: 500;
}

.mac-dialog-panel :deep(.ghost-btn),
.mac-dialog-panel :deep(.mini-btn) {
  border-color: var(--theme-border) !important;
  background: var(--theme-control-surface) !important;
  box-shadow: inset 0 0.5px 0 var(--theme-highlight-soft) !important;
  color: var(--theme-text-soft) !important;
  font-weight: 500;
}

.mac-dialog-panel :deep(.action-btn),
.mac-dialog-panel :deep(.ghost-btn),
.mac-dialog-panel :deep(.mini-btn) {
  transition:
    background-color 150ms var(--theme-ease-out, ease),
    border-color 150ms var(--theme-ease-out, ease),
    box-shadow 150ms var(--theme-ease-out, ease),
    transform 100ms var(--theme-ease-out, ease) !important;
}

@media (hover: hover) and (pointer: fine) {
  .mac-dialog-panel :deep(.action-btn:not(:disabled):hover) {
    background: var(--theme-accent-strong) !important;
  }

  .mac-dialog-panel :deep(.ghost-btn:not(:disabled):hover),
  .mac-dialog-panel :deep(.mini-btn:not(:disabled):hover) {
    border-color: var(--theme-border-strong) !important;
    background: var(--theme-surface-hover) !important;
  }
}

.mac-dialog-panel :deep(.action-btn:not(:disabled):active),
.mac-dialog-panel :deep(.ghost-btn:not(:disabled):active),
.mac-dialog-panel :deep(.mini-btn:not(:disabled):active) {
  transform: scale(var(--theme-press-scale, 0.97));
  transition-duration: 100ms !important;
}

.mac-dialog-confirm-layer {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: grid;
  place-items: center;
  padding: 24px;
  background: color-mix(in srgb, var(--theme-scrim) 88%, transparent);
  backdrop-filter: blur(12px) saturate(112%);
  -webkit-backdrop-filter: blur(12px) saturate(112%);
}

.mac-dialog-confirm-card {
  width: min(100%, 440px);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 16px;
  padding: 22px;
  border: 1px solid var(--theme-border-strong);
  border-radius: 20px;
  background: var(--theme-popover-surface);
  box-shadow:
    var(--theme-shadow-lg),
    inset 0 0.5px 0 var(--theme-highlight);
  backdrop-filter: var(--theme-chrome-blur);
  -webkit-backdrop-filter: var(--theme-chrome-blur);
  color: var(--theme-text);
}

.mac-dialog-confirm-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--theme-warning) 30%, transparent);
  border-radius: 12px;
  background: var(--theme-warning-soft);
  color: var(--theme-warning);
}

.mac-dialog-confirm-icon svg {
  width: 22px;
  height: 22px;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2;
}

.mac-dialog-confirm-copy > span {
  display: block;
  margin-bottom: 4px;
  color: var(--theme-warning);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0;
}

.mac-dialog-confirm-copy h4 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: var(--theme-tracking-title, -0.016em);
}

.mac-dialog-confirm-copy p {
  margin: 8px 0 0;
  color: var(--theme-text-muted);
  font-size: 14px;
  line-height: 1.6;
}

.mac-dialog-confirm-actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}

.mac-dialog-confirm-actions button {
  min-height: 40px;
  padding: 9px 16px;
  border-radius: 999px;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 150ms ease, background-color 150ms ease, transform 100ms var(--theme-ease-out, ease-out);
}

.mac-dialog-confirm-actions button:active {
  transform: scale(var(--theme-press-scale, 0.97));
}

.mac-dialog-confirm-actions button:focus-visible {
  outline: 3px solid var(--theme-focus-ring);
  outline-offset: 2px;
}

.mac-dialog-confirm-keep {
  border: 1px solid color-mix(in srgb, var(--theme-accent) 68%, var(--theme-border));
  background: var(--theme-accent);
  box-shadow: inset 0 0.5px 0 rgba(255, 255, 255, 0.28);
  color: var(--theme-on-accent);
  font-weight: 600;
}

.mac-dialog-confirm-discard {
  border: 1px solid color-mix(in srgb, var(--theme-danger) 30%, transparent);
  background: var(--theme-danger-soft);
  color: var(--theme-danger);
}

@media (hover: hover) and (pointer: fine) {
  .mac-dialog-confirm-keep:hover {
    background: var(--theme-accent-strong);
  }

  .mac-dialog-confirm-discard:hover {
    border-color: color-mix(in srgb, var(--theme-danger) 48%, transparent);
    background: color-mix(in srgb, var(--theme-danger) 16%, transparent);
  }
}

.mac-dialog-confirm-enter-active {
  transition: opacity 160ms ease-out;
}

.mac-dialog-confirm-leave-active {
  transition: opacity 130ms ease-out;
}

.mac-dialog-confirm-enter-active .mac-dialog-confirm-card {
  transition: opacity 160ms ease-out, transform 200ms var(--theme-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}

.mac-dialog-confirm-leave-active .mac-dialog-confirm-card {
  transition: opacity 130ms ease-out, transform 140ms ease-out;
}

.mac-dialog-confirm-enter-from,
.mac-dialog-confirm-leave-to,
.mac-dialog-confirm-enter-from .mac-dialog-confirm-card,
.mac-dialog-confirm-leave-to .mac-dialog-confirm-card {
  opacity: 0;
}

.mac-dialog-confirm-enter-from .mac-dialog-confirm-card,
.mac-dialog-confirm-leave-to .mac-dialog-confirm-card {
  transform: translateY(8px) scale(0.97);
}

/* 标准临界阻尼进出场：入场无过冲，退场干脆利落 */
.mac-dialog-enter-active {
  transition: opacity 180ms ease-out;
}

.mac-dialog-leave-active {
  transition: opacity 140ms ease-out;
}

.mac-dialog-leave-active.mac-dialog-mask {
  pointer-events: none;
}

.mac-dialog-enter-active .mac-dialog-panel {
  transition:
    transform 220ms var(--theme-ease-out, cubic-bezier(0.22, 1, 0.36, 1)),
    opacity 180ms ease-out;
}

.mac-dialog-leave-active .mac-dialog-panel {
  transition:
    transform 150ms ease-out,
    opacity 140ms ease-out;
}

.mac-dialog-enter-from,
.mac-dialog-leave-to {
  opacity: 0;
}

.mac-dialog-enter-from .mac-dialog-panel,
.mac-dialog-leave-to .mac-dialog-panel {
  opacity: 0;
  transform: translateY(8px) scale(0.96);
}

/* 键盘命令面板瞬时模式：无位移缩放，<=60ms 极速显隐 */
.mac-dialog-instant-enter-active,
.mac-dialog-instant-leave-active {
  transition: opacity 60ms linear;
}

.mac-dialog-instant-enter-from,
.mac-dialog-instant-leave-to {
  opacity: 0;
}

.mac-dialog-instant-enter-from .mac-dialog-panel,
.mac-dialog-instant-leave-to .mac-dialog-panel {
  transform: none;
}

@media (max-width: 720px) {
  .mac-dialog-mask {
    align-items: flex-end;
    min-height: 0;
    overflow: hidden;
    padding: 12px;
    padding-top: max(8px, env(safe-area-inset-top, 0px));
    padding-right: max(8px, env(safe-area-inset-right, 0px));
    padding-bottom: max(8px, env(safe-area-inset-bottom, 0px));
    padding-left: max(8px, env(safe-area-inset-left, 0px));
  }

  .mac-dialog-panel {
    min-height: 0;
    height: calc(100vh - 16px);
    height: calc(100dvh - 16px);
    height: calc(
      100dvh - 16px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)
    );
    max-width: calc(100vw - 16px) !important;
    max-width: calc(
      100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)
    ) !important;
    max-height: calc(100vh - 16px);
    max-height: calc(100dvh - 16px);
    max-height: calc(
      100dvh - 16px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)
    );
    border-radius: 22px;
  }

  .mac-dialog-head {
    min-height: 58px;
    padding: 10px 10px 10px 18px;
  }

  .mac-dialog-body {
    flex: 1 1 0;
    height: 0;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior-y: contain;
    touch-action: pan-y pinch-zoom;
    padding: 16px;
    scrollbar-gutter: auto;
  }

  .mac-dialog-actions {
    position: relative;
    z-index: 1;
    flex: 0 0 auto;
    flex-wrap: wrap;
    padding: 12px 16px max(12px, env(safe-area-inset-bottom, 0px));
  }

  .mac-dialog-actions > * {
    min-height: 44px !important;
  }

  .mac-dialog-actions :slotted(button),
  .mac-dialog-actions :slotted(a) {
    min-height: 44px !important;
  }

  .mac-dialog-mask.mobile-presentation-sheet {
    align-items: flex-end;
    padding-top: max(12px, env(safe-area-inset-top, 0px));
    padding-right: env(safe-area-inset-right, 0px);
    padding-bottom: 0;
    padding-left: env(safe-area-inset-left, 0px);
  }

  .mac-dialog-mask.mobile-presentation-full-screen {
    align-items: center;
    padding-top: max(4px, env(safe-area-inset-top, 0px));
    padding-right: max(4px, env(safe-area-inset-right, 0px));
    padding-bottom: max(4px, env(safe-area-inset-bottom, 0px));
    padding-left: max(4px, env(safe-area-inset-left, 0px));
  }

  .mac-dialog-panel.mobile-presentation-sheet {
    width: 100% !important;
    height: auto;
    max-width: none !important;
    max-height: min(78vh, 680px);
    max-height: min(
      78dvh,
      680px,
      calc(100dvh - 12px - env(safe-area-inset-top, 0px))
    );
    border-bottom: 0;
    border-radius: 24px 24px 0 0;
  }

  .mac-dialog-panel.mobile-presentation-sheet .mac-dialog-grabber {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
    padding: 8px 0 2px;
    touch-action: none;
    cursor: grab;
  }

  .mac-dialog-grabber-pill {
    width: 36px;
    height: 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--theme-text) 24%, transparent);
  }

  .mac-dialog-panel.mobile-presentation-sheet .mac-dialog-body {
    flex: 1 1 auto;
    height: auto;
  }

  .mac-dialog-panel.mobile-presentation-full-screen {
    width: 100% !important;
    height: 100%;
    max-width: none !important;
    max-height: none;
    border-radius: 20px;
  }

  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ) .mac-dialog-head {
    position: sticky;
    top: 0;
    z-index: 3;
    min-height: 56px;
    padding: 8px 10px 10px 18px;
    touch-action: none;
    background: var(--theme-chrome-surface);
    backdrop-filter: var(--theme-chrome-blur);
    -webkit-backdrop-filter: var(--theme-chrome-blur);
  }

  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ) .mac-dialog-actions {
    position: sticky;
    bottom: 0;
    z-index: 3;
    min-height: 64px;
    padding: 10px 16px max(10px, env(safe-area-inset-bottom, 0px));
    background: var(--theme-chrome-surface);
    backdrop-filter: var(--theme-chrome-blur);
    -webkit-backdrop-filter: var(--theme-chrome-blur);
  }

  .mac-dialog-enter-active.mobile-presentation-sheet .mac-dialog-panel,
  .mac-dialog-enter-active.mobile-presentation-full-screen .mac-dialog-panel {
    transition:
      transform 280ms var(--theme-ease-sheet, cubic-bezier(0.32, 0.72, 0, 1)),
      opacity 180ms ease-out;
  }

  .mac-dialog-leave-active.mobile-presentation-sheet .mac-dialog-panel,
  .mac-dialog-leave-active.mobile-presentation-full-screen .mac-dialog-panel {
    transition:
      transform 190ms ease-out,
      opacity 150ms ease-out;
  }

  .mac-dialog-enter-from.mobile-presentation-sheet .mac-dialog-panel,
  .mac-dialog-leave-to.mobile-presentation-sheet .mac-dialog-panel {
    opacity: 0;
    transform: translate3d(0, 100%, 0);
  }

  .mac-dialog-enter-from.mobile-presentation-full-screen .mac-dialog-panel,
  .mac-dialog-leave-to.mobile-presentation-full-screen .mac-dialog-panel {
    opacity: 0;
    transform: translate3d(0, 12px, 0) scale(0.985);
  }

  .mac-dialog-confirm-layer {
    align-items: end;
    padding: 12px;
  }

  .mac-dialog-confirm-card {
    width: 100%;
    padding: 18px;
    border-radius: 18px;
  }

  .mac-dialog-confirm-actions {
    flex-direction: column;
  }

  .mac-dialog-confirm-actions button {
    width: 100%;
    min-height: 44px;
  }
}

@media (max-width: 720px) and (max-height: 640px) and (orientation: landscape) {
  .mac-dialog-mask {
    align-items: center;
    padding: 8px;
  }

  .mac-dialog-panel {
    height: calc(100dvh - 16px);
    max-height: calc(100dvh - 16px);
    border-radius: 18px;
  }

  .mac-dialog-head {
    padding: 8px 10px 8px 16px;
  }

  .mac-dialog-body {
    padding: 12px 14px;
  }

  .mac-dialog-actions {
    padding: 9px 14px max(9px, env(safe-area-inset-bottom, 0px));
  }

  .mac-dialog-panel.mobile-presentation-sheet {
    max-height: min(88dvh, 520px);
  }
}

@media (max-width: 720px) and (prefers-reduced-transparency: reduce) {
  .mac-dialog-mask:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ),
  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ),
  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ) .mac-dialog-head,
  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ) .mac-dialog-actions {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ) {
    background: var(--theme-popover-surface);
  }

  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ) .mac-dialog-head,
  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ) .mac-dialog-actions {
    background: var(--theme-surface-raised);
  }
}

@media (max-width: 720px) and (prefers-contrast: more) {
  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ) {
    border: 2px solid var(--theme-text);
    background: var(--theme-popover-surface);
  }

  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ) .mac-dialog-head,
  .mac-dialog-panel:is(
    .mobile-presentation-sheet,
    .mobile-presentation-full-screen
  ) .mac-dialog-actions {
    border-color: var(--theme-text);
    background: var(--theme-surface-raised);
  }

  .mac-dialog-close-circle {
    border: 2px solid var(--theme-text);
  }
}

@media (prefers-reduced-motion: reduce) {
  .mac-dialog-enter-active,
  .mac-dialog-leave-active,
  .mac-dialog-enter-active .mac-dialog-panel,
  .mac-dialog-leave-active .mac-dialog-panel,
  .mac-dialog-confirm-enter-active,
  .mac-dialog-confirm-leave-active,
  .mac-dialog-confirm-enter-active .mac-dialog-confirm-card,
  .mac-dialog-confirm-leave-active .mac-dialog-confirm-card {
    transition: opacity 160ms ease !important;
  }

  .mac-dialog-enter-from .mac-dialog-panel,
  .mac-dialog-leave-to .mac-dialog-panel,
  .mac-dialog-enter-from.mobile-presentation-sheet .mac-dialog-panel,
  .mac-dialog-leave-to.mobile-presentation-sheet .mac-dialog-panel,
  .mac-dialog-enter-from.mobile-presentation-full-screen .mac-dialog-panel,
  .mac-dialog-leave-to.mobile-presentation-full-screen .mac-dialog-panel,
  .mac-dialog-confirm-enter-from .mac-dialog-confirm-card,
  .mac-dialog-confirm-leave-to .mac-dialog-confirm-card {
    transform: none !important;
  }
}
</style>
