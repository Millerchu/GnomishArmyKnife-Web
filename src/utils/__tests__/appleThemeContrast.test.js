import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const css = readFileSync(new URL('../../styles/macos-ui.css', import.meta.url), 'utf8')
function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(c => parseInt(c, 16) / 255)
  return rgb.map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
    .reduce((sum, x, i) => sum + x * [.2126, .7152, .0722][i], 0)
}
function contrast(a, b) {
  const colors = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (colors[0] + .05) / (colors[1] + .05)
}

test('Apple 主强调色与文字在深浅主题的实色对比至少 4.5:1', () => {
  const blocks = [...css.matchAll(/:root(?:,\s*:root)?\[data-theme="(?:dark|light)"\]\s*\{([^}]+)\}/g)]
  assert.ok(blocks.length >= 2)
  for (const [, block] of blocks.slice(0, 2)) {
    const read = name => block.match(new RegExp(`--theme-${name}:\\s*(#[0-9a-f]{6});`, 'i'))?.[1]
    assert.equal(read('on-accent')?.toLowerCase(), '#ffffff')
    assert.ok(contrast(read('accent'), read('on-accent')) >= 4.5)
    assert.ok(contrast(read('accent-strong'), read('on-accent')) >= 4.5)
  }
})

test('星空页与遗漏子组件不再绑定黑字强调前景或残留荧光渐变', () => {
  assert.doesNotMatch(css, /\.star-page\s*\{[^}]*--theme-on-accent/)
  const subComponents = [
    '../../components/HealthReportDetailsDialog.vue',
    '../../components/DentalCleaningPanel.vue',
    '../../components/wow/WowVaultAttachments.vue'
  ]
  for (const relativePath of subComponents) {
    const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /#1996ff|#27d5a4|#5ce0c2|color-scheme:\s*dark/i, `${relativePath} contains legacy hardcoded accent/dark rules`)
  }
})
