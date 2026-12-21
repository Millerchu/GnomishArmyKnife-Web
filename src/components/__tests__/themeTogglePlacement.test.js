import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const homeSource = readFileSync(new URL('../../views/Home.vue', import.meta.url), 'utf8')

test('主页右上角在日期与系统菜单之间挂载主题切换按钮', () => {
  const topRightStart = homeSource.indexOf('<div class="top-right-wrap">')
  const dateIndex = homeSource.indexOf('<span class="current-date">', topRightStart)
  const themeToggleIndex = homeSource.indexOf('<ThemeToggle', topRightStart)
  const systemMenuIndex = homeSource.indexOf('<div ref="systemMenuRef"', topRightStart)

  assert.ok(topRightStart >= 0)
  assert.ok(dateIndex > topRightStart)
  assert.ok(themeToggleIndex > dateIndex)
  assert.ok(systemMenuIndex > themeToggleIndex)
  assert.match(homeSource, /import ThemeToggle from '@\/components\/ThemeToggle\.vue'/)
})

test('AppPageHeader 根据视口宽度动态预留全局消息按钮空间，且业务页面不重复硬编码 48px 偏移', () => {
  const headerSource = readFileSync(new URL('../AppPageHeader.vue', import.meta.url), 'utf8')
  assert.match(headerSource, /\.app-page-header\s*:deep\(\.theme-toggle\)\s*\{[\s\S]*margin-inline-end:\s*clamp\(/)
  assert.match(headerSource, /@media\s*\(max-width:\s*720px\)\s*\{[\s\S]*\.app-page-header\s*:deep\(\.theme-toggle\)/)

  const checkedFiles = [
    '../../views/FuelStats.vue',
    '../../views/WorkLog.vue',
    '../../views/PasswordMemo.vue',
    '../../views/PersonalBills.vue',
    '../../views/TravelRecords.vue',
    '../../views/SystemLog.vue',
    '../../features/messages/messages.css'
  ]
  for (const relativePath of checkedFiles) {
    const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /theme-toggle[\s\S]{0,40}margin-inline-end:\s*48px/, `${relativePath} should not hardcode 48px theme-toggle offset`)
  }
})
