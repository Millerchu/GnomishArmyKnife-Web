import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const componentSource = readFileSync(
  new URL('../MacWindowControls.vue', import.meta.url),
  'utf8'
)

const extractButtonByClass = (className) => {
  const buttonPattern = new RegExp(
    `<button\\b(?=[^>]*\\bclass="mac-window-dot ${className}")[^>]*>[\\s\\S]*?<\\/button>`
  )
  const buttonMatch = componentSource.match(buttonPattern)

  assert.ok(buttonMatch, `missing ${className} control button`)
  return buttonMatch[0]
}

const extractObjectProperty = (propertyName) => {
  const propertyMatch = componentSource.match(new RegExp(`\\b${propertyName}\\s*:`))
  assert.ok(propertyMatch, `missing ${propertyName} property`)

  const openingBraceIndex = componentSource.indexOf('{', propertyMatch.index)
  assert.notEqual(openingBraceIndex, -1, `missing ${propertyName} configuration`)

  let braceDepth = 0
  for (let index = openingBraceIndex; index < componentSource.length; index += 1) {
    if (componentSource[index] === '{') {
      braceDepth += 1
    } else if (componentSource[index] === '}') {
      braceDepth -= 1
    }

    if (braceDepth === 0) {
      return componentSource.slice(openingBraceIndex, index + 1)
    }
  }

  assert.fail(`unclosed ${propertyName} configuration`)
}

const extractStyleRule = (selector) => {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const ruleMatch = componentSource.match(
    new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`)
  )

  assert.ok(ruleMatch, `missing ${selector} style rule`)
  return ruleMatch[1]
}

test('MacWindowControls exposes accessible window control buttons', () => {
  const controlsGroup = componentSource.match(
    /<div\b(?=[^>]*\bclass="mac-window-controls")[^>]*>/
  )?.[0]
  assert.ok(controlsGroup, 'missing window controls group')
  assert.match(controlsGroup, /\brole="group"/)
  assert.match(controlsGroup, /\baria-label="弹窗窗口控制"/)

  const closeButton = extractButtonByClass('close')
  assert.match(closeButton, /\btype="button"/)
  assert.match(closeButton, /:disabled="closeDisabled"/)
  assert.match(closeButton, /\baria-label="取消并关闭弹窗"/)
  assert.match(closeButton, /\btitle="取消并关闭"/)
  assert.match(closeButton, /@click="\$emit\('close'\)"/)
  assert.match(closeButton, /class="mac-window-glyph close-glyph"/)
  assert.match(closeButton, /\baria-hidden="true"/)

  const minimizeButton = extractButtonByClass('minimize')
  assert.match(minimizeButton, /\btype="button"/)
  assert.match(minimizeButton, /:disabled="closeDisabled"/)
  assert.match(minimizeButton, /\baria-label="收起弹窗"/)
  assert.match(minimizeButton, /\btitle="收起"/)
  assert.match(minimizeButton, /@click="\$emit\('minimize'\)"/)
  assert.match(minimizeButton, /class="mac-window-glyph minimize-glyph"/)
  assert.match(minimizeButton, /\baria-hidden="true"/)

  const zoomButton = extractButtonByClass('zoom')
  assert.match(zoomButton, /\btype="button"/)
  assert.doesNotMatch(zoomButton, /:disabled=/)
  assert.match(zoomButton, /:aria-label="maximized \? '还原弹窗' : '最大化弹窗'"/)
  assert.match(zoomButton, /:title="maximized \? '还原' : '最大化'"/)
  assert.match(zoomButton, /@click="\$emit\('toggle-maximize'\)"/)
  assert.match(zoomButton, /class="mac-window-glyph zoom-glyph"/)
  assert.match(zoomButton, /\baria-hidden="true"/)
})

test('MacWindowControls declares independent props and exact emitted events', () => {
  const closeDisabledProperty = extractObjectProperty('closeDisabled')
  assert.match(closeDisabledProperty, /\btype:\s*Boolean\b/)
  assert.match(closeDisabledProperty, /\bdefault:\s*false\b/)

  const maximizedProperty = extractObjectProperty('maximized')
  assert.match(maximizedProperty, /\btype:\s*Boolean\b/)
  assert.match(maximizedProperty, /\bdefault:\s*false\b/)

  const emitsMatch = componentSource.match(/\bemits:\s*\[([^\]]*)\]/)
  assert.ok(emitsMatch, 'missing emits declaration')
  const emittedEvents = [...emitsMatch[1].matchAll(/['"]([^'"]+)['"]/g)]
    .map((eventMatch) => eventMatch[1])
    .sort()

  assert.deepEqual(emittedEvents, ['close', 'minimize', 'toggle-maximize'])
})

test('MacWindowControls scales the visible dot and the larger hit area independently', () => {
  const controlsGroupRule = extractStyleRule('.mac-window-controls')
  assert.match(controlsGroupRule, /--mac-window-target:\s*clamp\(2\.25rem,[^;]+vw[^;]+2\.75rem\)/)
  assert.match(controlsGroupRule, /--mac-window-indicator:\s*clamp\(1rem,[^;]+vw[^;]+1\.375rem\)/)
  assert.match(controlsGroupRule, /\bgap:\s*0\.25rem\s*;/)
  assert.match(componentSource, /@media \(max-width: 720px\), \(pointer: coarse\)\s*\{\s*\.mac-window-controls\s*\{\s*--mac-window-target:\s*2\.75rem\s*;/)

  const buttonRule = extractStyleRule('.mac-window-dot')
  assert.match(buttonRule, /\binline-size:\s*var\(--mac-window-target\)\s*;/)
  assert.match(buttonRule, /\bblock-size:\s*var\(--mac-window-target\)\s*;/)
  assert.match(buttonRule, /\bflex:\s*none\s*;/)
  assert.match(buttonRule, /\bbackground:\s*transparent\s*;/)
  assert.match(buttonRule, /\bdisplay:\s*inline-flex\s*;/)
  assert.match(buttonRule, /\balign-items:\s*center\s*;/)
  assert.match(buttonRule, /\bjustify-content:\s*center\s*;/)

  const visibleDotRule = extractStyleRule('.mac-window-dot::before')
  assert.match(visibleDotRule, /\binline-size:\s*var\(--mac-window-indicator\)\s*;/)
  assert.match(visibleDotRule, /\bblock-size:\s*var\(--mac-window-indicator\)\s*;/)

  const closeDotRule = extractStyleRule('.mac-window-dot.close::before')
  assert.match(closeDotRule, /\bbackground:\s*#ff5f57\s*;/)

  const minimizeDotRule = extractStyleRule('.mac-window-dot.minimize::before')
  assert.match(minimizeDotRule, /\bbackground:\s*#febc2e\s*;/)

  const zoomDotRule = extractStyleRule('.mac-window-dot.zoom::before')
  assert.match(zoomDotRule, /\bbackground:\s*#28c840\s*;/)

  const disabledDotRule = extractStyleRule('.mac-window-dot:disabled::before')
  assert.match(disabledDotRule, /\bfilter:\s*grayscale\(0\.7\)\s*;/)
  assert.match(disabledDotRule, /\bopacity:\s*0\.45\s*;/)
})

test('MacWindowControls draws glyphs from the exact center instead of a font baseline', () => {
  const glyphRule = extractStyleRule('.mac-window-glyph')
  assert.match(glyphRule, /\bposition:\s*absolute\s*;/)
  assert.match(glyphRule, /\btop:\s*50%\s*;/)
  assert.match(glyphRule, /\bleft:\s*50%\s*;/)
  assert.match(glyphRule, /\btransform:\s*translate\(-50%,\s*-50%\)\s*;/)

  const glyphStrokeRule = extractStyleRule('.mac-window-glyph::after')
  assert.match(glyphStrokeRule, /\btop:\s*50%\s*;/)
  assert.match(glyphStrokeRule, /\bleft:\s*50%\s*;/)
  assert.match(glyphStrokeRule, /\binline-size:\s*55%\s*;/)
  assert.match(glyphStrokeRule, /\bblock-size:\s*0\.125rem\s*;/)
})

test('MacDialog stacks title below window controls on narrow panels so titles stay centered', () => {
  const dialogSource = readFileSync(
    new URL('../MacDialog.vue', import.meta.url),
    'utf8'
  )

  assert.match(dialogSource, /\.mac-dialog-panel\s*\{[\s\S]*container-type:\s*inline-size\s*;/)
  assert.match(
    dialogSource,
    /@container\s*\(max-width:\s*560px\)\s*\{[\s\S]*\.mac-dialog-head\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;[\s\S]*\.mac-dialog-title-block\s*\{[\s\S]*grid-column:\s*1\s*\/\s*-1\s*;/
  )
  assert.match(
    dialogSource,
    /\.mac-dialog-panel:is\(\s*\.mobile-presentation-sheet,\s*\.mobile-presentation-full-screen\s*\)\s*\.mac-dialog-head\s*\{[\s\S]*grid-template-columns:\s*2\.75rem\s+minmax\(0,\s*1fr\)\s+2\.75rem\s*;/
  )
})
