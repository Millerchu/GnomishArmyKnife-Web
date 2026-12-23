import test from 'node:test'
import assert from 'node:assert/strict'

import {
  canRequestDialogClose,
  projectSheetOffset,
  rubberbandSheetOffset,
  shouldDismissSheetOnRelease
} from '../macDialogState.js'

test('canRequestDialogClose only allows an open unlocked dialog to close', () => {
  assert.equal(canRequestDialogClose({modelValue: true, closeDisabled: false}), true)
  assert.equal(canRequestDialogClose({modelValue: false, closeDisabled: false}), false)
  assert.equal(canRequestDialogClose({modelValue: true, closeDisabled: true}), false)
})

test('rubberbandSheetOffset tracks downward drag 1:1 and resists upward overshoot', () => {
  assert.equal(rubberbandSheetOffset(0, 500), 0)
  assert.equal(rubberbandSheetOffset(120, 500), 120)

  const smallUp = rubberbandSheetOffset(-40, 500)
  const largeUp = rubberbandSheetOffset(-400, 500)
  assert.ok(smallUp < 0 && Math.abs(smallUp) < 40)
  assert.ok(largeUp < smallUp && Math.abs(largeUp) < 400)
})

test('projectSheetOffset projects momentum forward along velocity sign', () => {
  assert.equal(projectSheetOffset(100, 0), 100)
  assert.ok(projectSheetOffset(100, 600) > 100)
  assert.ok(projectSheetOffset(100, -600) < 100)
})

test('shouldDismissSheetOnRelease respects closeDisabled, flick velocity, and projected distance', () => {
  assert.equal(shouldDismissSheetOnRelease({
    offsetY: 300,
    velocityY: 800,
    panelHeight: 500,
    closeDisabled: true
  }), false)

  assert.equal(shouldDismissSheetOnRelease({
    offsetY: 40,
    velocityY: 700,
    panelHeight: 500
  }), true)

  assert.equal(shouldDismissSheetOnRelease({
    offsetY: 220,
    velocityY: -300,
    panelHeight: 500
  }), false)

  assert.equal(shouldDismissSheetOnRelease({
    offsetY: 210,
    velocityY: 0,
    panelHeight: 500
  }), true)

  assert.equal(shouldDismissSheetOnRelease({
    offsetY: 80,
    velocityY: 0,
    panelHeight: 500
  }), false)
})
