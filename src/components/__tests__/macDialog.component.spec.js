// @vitest-environment happy-dom

import {mount} from '@vue/test-utils'
import {defineComponent, nextTick} from 'vue'
import {afterEach, describe, expect, it, vi} from 'vitest'

import MacDialog from '../MacDialog.vue'

const mountedWrappers = []

const SlotProbe = defineComponent({
  name: 'SlotProbe',
  template: `
    <div class="slot-probe">
      <input class="slot-input">
      <button class="slot-focus-target" type="button">焦点目标</button>
    </div>
  `
})

function mountDialog(props = {}, options = {}) {
  const wrapper = mount(MacDialog, {
    attachTo: document.body,
    props: {
      modelValue: true,
      title: '测试弹窗',
      ...props
    },
    slots: options.slots,
    global: {
      stubs: {
        transition: true
      }
    }
  })
  mountedWrappers.push(wrapper)
  return wrapper
}

async function clickElement(element) {
  element.click()
  await nextTick()
  await nextTick()
}

function dispatchEscape(defaultPrevented = false) {
  const event = new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    cancelable: true
  })
  if (defaultPrevented) {
    event.preventDefault()
  }
  document.dispatchEvent(event)
  return event
}

function createPointerEvent(type, props = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX: props.clientX ?? 0,
    clientY: props.clientY ?? 0
  })
  Object.defineProperty(event, 'pointerId', {value: props.pointerId ?? 1})
  Object.defineProperty(event, 'pointerType', {value: props.pointerType ?? 'touch'})
  Object.defineProperty(event, 'isPrimary', {value: props.isPrimary ?? true})
  if (props.timeStamp !== undefined) {
    Object.defineProperty(event, 'timeStamp', {value: props.timeStamp})
  }
  return event
}

afterEach(() => {
  while (mountedWrappers.length > 0) {
    mountedWrappers.pop().unmount()
  }
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('MacDialog Apple Sheet component behavior', () => {
  it('emits update, cancel and close in order from the single right-side Apple Sheet close button', async () => {
    const eventOrder = []
    const wrapper = mountDialog({
      'onUpdate:modelValue': (value) => eventOrder.push(['update:modelValue', value]),
      onCancel: () => eventOrder.push(['cancel']),
      onClose: () => eventOrder.push(['close'])
    })

    const closeBtn = document.body.querySelector('.mac-dialog-close')
    expect(closeBtn).not.toBeNull()
    expect(document.body.querySelectorAll('.mac-window-dot')).toHaveLength(0)

    await clickElement(closeBtn)

    expect(eventOrder).toEqual([
      ['update:modelValue', false],
      ['cancel'],
      ['close']
    ])
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('uses window presentation by default, exposes mobile modes, and renders sheet grabber pill', async () => {
    const wrapper = mountDialog()
    const presentationProp = MacDialog.props.mobilePresentation
    const mask = document.body.querySelector('.mac-dialog-mask')
    const panel = document.body.querySelector('.mac-dialog-panel')

    expect(presentationProp.default).toBe('window')
    expect(presentationProp.validator('window')).toBe(true)
    expect(presentationProp.validator('sheet')).toBe(true)
    expect(presentationProp.validator('fullScreen')).toBe(true)
    expect(presentationProp.validator('fullscreen')).toBe(false)
    expect(mask.classList.contains('mobile-presentation-window')).toBe(true)
    expect(panel.classList.contains('mobile-presentation-window')).toBe(true)
    expect(panel.querySelector('.mac-dialog-grabber')).toBeNull()

    await wrapper.setProps({mobilePresentation: 'sheet'})

    expect(mask.classList.contains('mobile-presentation-sheet')).toBe(true)
    expect(panel.classList.contains('mobile-presentation-sheet')).toBe(true)
    expect(panel.querySelector('.mac-dialog-grabber-pill')).not.toBeNull()

    await wrapper.setProps({mobilePresentation: 'fullScreen'})

    expect(mask.classList.contains('mobile-presentation-full-screen')).toBe(true)
    expect(panel.classList.contains('mobile-presentation-full-screen')).toBe(true)
    expect(panel.querySelector('.mac-dialog-grabber')).toBeNull()
  })

  it('applies instant mode class and transition for keyboard command palette', async () => {
    const wrapper = mountDialog({instant: true})
    const mask = document.body.querySelector('.mac-dialog-mask')
    const panel = document.body.querySelector('.mac-dialog-panel')

    expect(wrapper.vm.transitionName).toBe('mac-dialog-instant')
    expect(mask.classList.contains('is-instant')).toBe(true)
    expect(panel.classList.contains('is-instant')).toBe(true)
  })

  it('supports mobile sheet pull-to-dismiss and rubber-banding rebound', async () => {
    const originalInnerWidth = window.innerWidth
    Object.defineProperty(window, 'innerWidth', {configurable: true, value: 390})
    try {
      const wrapper = mountDialog({mobilePresentation: 'sheet'})
      wrapper.vm.updateViewportWidth()
      await nextTick()
      const panel = document.body.querySelector('.mac-dialog-panel')
      const grabber = panel.querySelector('.mac-dialog-grabber')
      panel.getBoundingClientRect = () => ({left: 0, top: 300, right: 390, bottom: 800, height: 500})

      // 向上拉过界时应用橡皮筋阻力，不触发关闭
      grabber.dispatchEvent(createPointerEvent('pointerdown', {clientY: 310, timeStamp: 100}))
      grabber.dispatchEvent(createPointerEvent('pointermove', {clientY: 210, timeStamp: 150}))
      await nextTick()
      expect(wrapper.vm.sheetOffsetY).toBeLessThan(0)
      expect(Math.abs(wrapper.vm.sheetOffsetY)).toBeLessThan(100)
      grabber.dispatchEvent(createPointerEvent('pointerup', {clientY: 210, timeStamp: 200}))
      await nextTick()
      expect(wrapper.emitted('close')).toBeUndefined()
      expect(wrapper.vm.sheetOffsetY).toBe(0)

      // 向下轻滑超出阈值时关闭 Sheet
      grabber.dispatchEvent(createPointerEvent('pointerdown', {clientY: 310, timeStamp: 300}))
      grabber.dispatchEvent(createPointerEvent('pointermove', {clientY: 420, timeStamp: 360}))
      await nextTick()
      expect(wrapper.vm.sheetOffsetY).toBe(110)
      grabber.dispatchEvent(createPointerEvent('pointerup', {clientY: 420, timeStamp: 370}))
      await nextTick()
      expect(wrapper.emitted('close')).toHaveLength(1)
    } finally {
      Object.defineProperty(window, 'innerWidth', {configurable: true, value: originalInnerWidth})
    }
  })

  it('does not close from an accidental mask click by default', async () => {
    const wrapper = mountDialog()
    const mask = document.body.querySelector('.mac-dialog-mask')

    await clickElement(mask)

    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  it('asks for confirmation when editable values changed and keeps the form intact', async () => {
    const wrapper = mountDialog({}, {slots: {default: SlotProbe}})
    await nextTick()
    const input = document.body.querySelector('.slot-input')
    input.value = '已经填写的重要内容'
    input.focus()

    await clickElement(document.body.querySelector('.mac-dialog-close'))

    const confirmation = document.body.querySelector('.mac-dialog-confirm-card')
    expect(confirmation).not.toBeNull()
    expect(confirmation.getAttribute('role')).toBe('alertdialog')
    expect(document.body.querySelector('.mac-dialog-panel').inert).toBe(true)
    expect(document.activeElement).toBe(document.body.querySelector('.mac-dialog-confirm-keep'))
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    await clickElement(document.body.querySelector('.mac-dialog-confirm-keep'))

    expect(document.body.querySelector('.mac-dialog-confirm-card')).toBeNull()
    expect(document.body.querySelector('.mac-dialog-panel').inert).toBe(false)
    expect(document.body.querySelector('.slot-input').value).toBe('已经填写的重要内容')
    expect(document.activeElement).toBe(input)
  })

  it('only closes a changed dialog after explicitly discarding changes', async () => {
    const wrapper = mountDialog({}, {slots: {default: SlotProbe}})
    await nextTick()
    document.body.querySelector('.slot-input').value = '待放弃内容'

    dispatchEscape()
    await nextTick()
    expect(document.body.querySelector('.mac-dialog-confirm-card')).not.toBeNull()
    expect(wrapper.emitted('close')).toBeUndefined()

    dispatchEscape()
    await nextTick()
    expect(document.body.querySelector('.mac-dialog-confirm-card')).toBeNull()
    expect(wrapper.emitted('close')).toBeUndefined()

    dispatchEscape()
    await nextTick()
    await clickElement(document.body.querySelector('.mac-dialog-confirm-discard'))

    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('does not ask for confirmation after values are restored to their initial state', async () => {
    const wrapper = mountDialog({}, {slots: {default: SlotProbe}})
    await nextTick()
    const input = document.body.querySelector('.slot-input')
    input.value = '临时修改'
    input.value = ''

    await clickElement(document.body.querySelector('.mac-dialog-close'))

    expect(document.body.querySelector('.mac-dialog-confirm-card')).toBeNull()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('compares business values instead of asynchronously rendered controls', async () => {
    const wrapper = mountDialog({formState: {status: 'PLANNED', remark: ''}}, {slots: {default: SlotProbe}})
    await nextTick()
    const panel = document.body.querySelector('.mac-dialog-panel')
    panel.appendChild(document.createElement('select'))
    panel.querySelector('input').disabled = true
    await clickElement(panel.querySelector('.mac-dialog-close'))
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(document.body.querySelector('.mac-dialog-confirm-card')).toBeNull()
  })

  it('captures the baseline only after asynchronous initialization completes', async () => {
    const wrapper = mountDialog({formState: {}, formReady: false})
    await nextTick()
    await wrapper.setProps({formState: {status: 'PLANNED'}, formReady: true})
    await nextTick()
    await clickElement(document.body.querySelector('.mac-dialog-close'))
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('protects attachment additions, removals, ordering and custom control values', async () => {
    const initialForm = {attachmentIds: ['a', 'b'], category: 'work'}
    const wrapper = mountDialog({formState: initialForm})
    await nextTick()
    for (const formState of [
      {...initialForm, attachmentIds: ['a', 'b', 'c']},
      {...initialForm, attachmentIds: ['a']},
      {...initialForm, attachmentIds: ['b', 'a']},
      {...initialForm, category: 'personal'}
    ]) {
      await wrapper.setProps({formState})
      await clickElement(document.body.querySelector('.mac-dialog-close'))
      expect(document.body.querySelector('.mac-dialog-confirm-card')).not.toBeNull()
      await clickElement(document.body.querySelector('.mac-dialog-confirm-keep'))
    }
    await wrapper.setProps({formState: {...initialForm}})
    await clickElement(document.body.querySelector('.mac-dialog-close'))
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('does not discard dirty state when a save fails and loading ends', async () => {
    const wrapper = mountDialog({formState: {title: 'original'}})
    await nextTick()
    await wrapper.setProps({formState: {title: 'edited'}, formReady: false, closeDisabled: true})
    await wrapper.setProps({formReady: true, closeDisabled: false})
    await nextTick()
    await clickElement(document.body.querySelector('.mac-dialog-close'))
    expect(document.body.querySelector('.mac-dialog-confirm-card')).not.toBeNull()
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  it('uses a new baseline after successful save and detects subsequent edits', async () => {
    const wrapper = mountDialog({formState: {title: 'original'}})
    await nextTick()
    await wrapper.setProps({formState: {title: 'saved'}, formBaselineKey: 1})
    await nextTick()
    expect(wrapper.vm.shouldConfirmClose()).toBe(false)
    await wrapper.setProps({formState: {title: 'another edit'}})
    await clickElement(document.body.querySelector('.mac-dialog-close'))
    expect(document.body.querySelector('.mac-dialog-confirm-card')).not.toBeNull()
  })

  it('honors explicit dirty state for dialogs with multiple save boundaries', async () => {
    const wrapper = mountDialog({dirty: false}, {slots: {default: SlotProbe}})
    await nextTick()
    document.body.querySelector('.slot-input').value = 'loaded automatically'
    expect(wrapper.vm.shouldConfirmClose()).toBe(false)
    await wrapper.setProps({dirty: true})
    await clickElement(document.body.querySelector('.mac-dialog-close'))
    expect(document.body.querySelector('.mac-dialog-confirm-card')).not.toBeNull()
  })

  it('blocks every close entry while closeDisabled is true', async () => {
    const wrapper = mountDialog({closeDisabled: true})
    const panel = document.body.querySelector('.mac-dialog-panel')

    await clickElement(panel.querySelector('.mac-dialog-close'))
    panel.closest('.mac-dialog-mask').click()
    dispatchEscape()
    await nextTick()

    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.emitted('cancel')).toBeUndefined()
  })

  it('moves the desktop dialog from the header and ignores close button pointer events', async () => {
    const wrapper = mountDialog()
    const panel = document.body.querySelector('.mac-dialog-panel')
    const mask = panel.closest('.mac-dialog-mask')
    const header = panel.querySelector('.mac-dialog-head')
    const closeControl = panel.querySelector('.mac-dialog-close')
    const originalInnerWidth = window.innerWidth
    Object.defineProperty(window, 'innerWidth', {configurable: true, value: 1024})
    wrapper.vm.updateViewportWidth()
    panel.getBoundingClientRect = () => ({left: 200, top: 180, right: 920, bottom: 580})
    mask.getBoundingClientRect = () => ({left: 0, top: 0, right: 1200, bottom: 760})

    const dragStart = createPointerEvent('pointerdown', {clientX: 400, clientY: 240, pointerType: 'mouse'})
    header.dispatchEvent(dragStart)

    const dragMove = createPointerEvent('pointermove', {clientX: 452, clientY: 268, pointerType: 'mouse'})
    header.dispatchEvent(dragMove)
    await nextTick()

    expect(panel.style.getPropertyValue('--mac-dialog-drag-x')).toBe('52px')
    expect(panel.style.getPropertyValue('--mac-dialog-drag-y')).toBe('28px')

    header.dispatchEvent(createPointerEvent('pointerup', {pointerType: 'mouse'}))
    expect(wrapper.vm.isDragging).toBe(false)

    closeControl.dispatchEvent(createPointerEvent('pointerdown', {clientX: 880, clientY: 205, pointerId: 2, pointerType: 'mouse'}))
    expect(wrapper.vm.isDragging).toBe(false)
    Object.defineProperty(window, 'innerWidth', {configurable: true, value: originalInnerWidth})
  })

  it('only lets the topmost dialog handle Escape and restores opener focus', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()

    const firstWrapper = mountDialog({title: '第一个弹窗'})
    const secondWrapper = mountDialog({title: '第二个弹窗'})

    dispatchEscape()
    await nextTick()

    expect(secondWrapper.emitted('close')).toHaveLength(1)
    expect(firstWrapper.emitted('close')).toBeUndefined()

    dispatchEscape()
    await nextTick()
    expect(firstWrapper.emitted('close')).toHaveLength(1)
    expect(document.activeElement).toBe(opener)
  })

  it('ignores already prevented Escape events', async () => {
    const wrapper = mountDialog()

    dispatchEscape(true)
    await nextTick()

    expect(wrapper.emitted('close')).toBeUndefined()
  })

  it('registers keydown only while open and removes it on close or unmount', async () => {
    const addEventListenerSpy = vi.spyOn(document, 'addEventListener')
    const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener')
    const wrapper = mountDialog({modelValue: false})
    const keydownAdds = () => addEventListenerSpy.mock.calls
      .filter(([eventName]) => eventName === 'keydown')
    const keydownRemovals = () => removeEventListenerSpy.mock.calls
      .filter(([eventName]) => eventName === 'keydown')

    expect(keydownAdds()).toHaveLength(0)

    await wrapper.setProps({modelValue: true})
    expect(keydownAdds()).toHaveLength(1)

    await wrapper.setProps({modelValue: false})
    expect(keydownRemovals()).toHaveLength(1)

    await wrapper.setProps({modelValue: true})
    expect(keydownAdds()).toHaveLength(2)

    wrapper.unmount()
    mountedWrappers.splice(mountedWrappers.indexOf(wrapper), 1)
    expect(keydownRemovals()).toHaveLength(2)
  })

  it('uses dynamic viewport fallbacks and safe-area-aware mobile sizing', async () => {
    const componentSource = await import('../MacDialog.vue?raw')

    expect(componentSource.default).toContain('100dvh')
    expect(componentSource.default).toContain('safe-area-inset-top')
    expect(componentSource.default).toContain('safe-area-inset-bottom')
    expect(componentSource.default).toContain('safe-area-inset-left')
    expect(componentSource.default).toContain('safe-area-inset-right')
    expect(componentSource.default).toContain(
      '@media (max-width: 720px) and (max-height: 640px) and (orientation: landscape)'
    )
    expect(componentSource.default).toContain('prefers-reduced-transparency: reduce')
    expect(componentSource.default).toContain('prefers-contrast: more')
    expect(componentSource.default).toContain('prefers-reduced-motion: reduce')
  })
})
