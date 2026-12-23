import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'

const dialogSource = readFileSync(
  new URL('../MacDialog.vue', import.meta.url),
  'utf8'
)

test('MacDialog removes desktop traffic-light controls and exposes a standard Apple Sheet header', () => {
  assert.doesNotMatch(dialogSource, /MacWindowControls/)
  assert.doesNotMatch(dialogSource, /mac-window-dot/)
  assert.doesNotMatch(dialogSource, /mac-dialog-minimized/)

  const closeButtonMatch = dialogSource.match(/<button\b(?=[^>]*class="mac-dialog-close close")[^>]*>[\s\S]*?<\/button>/)
  assert.ok(closeButtonMatch, 'missing Apple Sheet close button')
  const closeButton = closeButtonMatch[0]
  assert.match(closeButton, /\btype="button"/)
  assert.match(closeButton, /:disabled="closeDisabled"/)
  assert.match(closeButton, /\baria-label="关闭弹窗"/)
  assert.match(closeButton, /@click="requestClose"/)

  const closeRule = dialogSource.match(/\.mac-dialog-close\s*\{([^}]*)\}/)?.[1] || ''
  assert.match(closeRule, /\bwidth:\s*44px\s*;/)
  assert.match(closeRule, /\bheight:\s*44px\s*;/)
})

test('MacDialog provides grabber pill for mobile sheet mode, instant mode, and webkit backdrop-filter symmetry', () => {
  assert.match(dialogSource, /class="mac-dialog-grabber"/)
  assert.match(dialogSource, /class="mac-dialog-grabber-pill"/)
  assert.match(dialogSource, /instant:\s*\{\s*type:\s*Boolean,\s*default:\s*false\s*\}/)
  assert.match(dialogSource, /mac-dialog-instant/)

  const headRule = dialogSource.match(/\.mac-dialog-head\s*\{([^}]*)\}/)?.[1] || ''
  assert.match(headRule, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+44px\s*;/)

  const backdropCount = (dialogSource.match(/(?<!-webkit-)backdrop-filter:/g) || []).length
  const webkitBackdropCount = (dialogSource.match(/-webkit-backdrop-filter:/g) || []).length
  assert.ok(backdropCount > 0)
  assert.equal(webkitBackdropCount, backdropCount)
})
