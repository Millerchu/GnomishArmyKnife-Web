<template>
  <CardState :loading="loading" :error="error" :empty="empty" empty-title="尚无套餐额度记录"
    empty-text="到智订的「套餐额度」记录一次用量，首页就会显示仪表盘。"
    route="/ai-subscriptions?view=quota" app-name="套餐额度" @retry="load">
    <div class="quota-dashboard">
      <svg class="gauge-defs" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient :id="`${uid}-healthy`" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#10b981" />
            <stop offset="100%" stop-color="#22d3ee" />
          </linearGradient>
          <linearGradient :id="`${uid}-cool`" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#14b8a6" />
            <stop offset="100%" stop-color="#38bdf8" />
          </linearGradient>
          <linearGradient :id="`${uid}-warn`" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#fb923c" />
          </linearGradient>
          <linearGradient :id="`${uid}-critical`" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#fb7185" />
            <stop offset="100%" stop-color="#ef4444" />
          </linearGradient>
        </defs>
      </svg>

      <section v-for="account in data" :key="account.accountId" class="quota-pod"
        :style="{'--tool-color': toolColor(account.toolCode)}" @dblclick="openQuota(account.accountId)">
        <header class="quota-pod-head">
          <div class="quota-brand">
            <span class="quota-brand-dot" aria-hidden="true" />
            <strong>{{ accountName(account) }}</strong>
          </div>
          <time class="quota-time" :datetime="account.observedAt">记录于 {{ quotaDateLabel(account.observedAt) }}</time>
        </header>

        <div v-if="gaugeEntries(account).length" class="quota-gauges">
          <template v-for="(entry, index) in gaugeEntries(account)" :key="entry.key">
            <!-- 双环同心仪表盘：5H 额度（外环）+ 周额度（内环） -->
            <article v-if="entry.type === 'dual'" tabindex="0"
              class="quota-gauge-tile is-dual"
              :class="`tone-${gaugeTone(entry.outer)}`"
              :style="{'--gauge-delay': `${index * 65}ms`, '--outer-color': toneHex(gaugeTone(entry.outer)), '--inner-color': toneHex(gaugeTone(entry.inner))}">
              <span v-if="hasResetInfo([entry.outer, entry.inner])" class="gauge-reset-hint" aria-hidden="true" title="悬停查看下次重置时间"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6M12 2v3M19 5l2 2"/></svg></span>
              <div class="gauge-dial is-dual-dial">
                <svg viewBox="0 0 120 98" class="gauge-svg" aria-hidden="true" focusable="false">
                  <g class="gauge-ticks">
                    <line v-for="tick in dualTicks.filter(tick => tick.major)" :key="tick.index"
                      :x1="tick.x1" :y1="tick.y1" :x2="tick.x2" :y2="tick.y2"
                      :class="['gauge-tick', {major: tick.major, lit: isTickLit(tick, entry.outer.percent)}]" />
                  </g>
                  <circle :cx="CENTER_X" :cy="CENTER_Y" r="25.5" class="gauge-inner-ring" />
                  <!-- 外环：5H -->
                  <path :d="DUAL_OUTER_PATH" class="gauge-track is-dual-outer" />
                  <path v-if="clampPercent(entry.outer.percent) > 0" :d="DUAL_OUTER_PATH"
                    class="gauge-arc is-dual-outer"
                    :stroke="`url(#${uid}-${gaugeTone(entry.outer)})`"
                    :style="{'--arc-length': DUAL_OUTER_LEN, '--arc-offset': arcOffset(entry.outer.percent, DUAL_OUTER_LEN), '--gauge-color': toneHex(gaugeTone(entry.outer))}" />
                  <g v-if="clampPercent(entry.outer.percent) > 0" class="gauge-tip"
                    :style="{'--gauge-color': toneHex(gaugeTone(entry.outer))}">
                    <circle :cx="tipPoint(entry.outer.percent, DUAL_OUTER_R).x" :cy="tipPoint(entry.outer.percent, DUAL_OUTER_R).y" r="5.2" class="gauge-tip-halo" />
                    <circle :cx="tipPoint(entry.outer.percent, DUAL_OUTER_R).x" :cy="tipPoint(entry.outer.percent, DUAL_OUTER_R).y" r="2.3" class="gauge-tip-core" />
                  </g>
                  <!-- 内环：周 -->
                  <path :d="DUAL_INNER_PATH" class="gauge-track is-dual-inner" />
                  <path v-if="clampPercent(entry.inner.percent) > 0" :d="DUAL_INNER_PATH"
                    class="gauge-arc is-dual-inner"
                    :stroke="`url(#${uid}-${gaugeTone(entry.inner)})`"
                    :style="{'--arc-length': DUAL_INNER_LEN, '--arc-offset': arcOffset(entry.inner.percent, DUAL_INNER_LEN), '--gauge-color': toneHex(gaugeTone(entry.inner)), '--gauge-delay': `${index * 65 + 110}ms`}" />
                  <g v-if="clampPercent(entry.inner.percent) > 0" class="gauge-tip"
                    :style="{'--gauge-color': toneHex(gaugeTone(entry.inner))}">
                    <circle :cx="tipPoint(entry.inner.percent, DUAL_INNER_R).x" :cy="tipPoint(entry.inner.percent, DUAL_INNER_R).y" r="4.6" class="gauge-tip-halo" />
                    <circle :cx="tipPoint(entry.inner.percent, DUAL_INNER_R).x" :cy="tipPoint(entry.inner.percent, DUAL_INNER_R).y" r="2" class="gauge-tip-core" />
                  </g>
                  <text x="14" y="94" class="gauge-scale">0</text>
                  <text x="106" y="94" text-anchor="end" class="gauge-scale">100</text>
                </svg>
                <div class="gauge-readout is-dual-readout">
                  <div class="dual-center-row" role="meter" aria-valuemin="0" aria-valuemax="100"
                    :aria-valuenow="entry.outer.percent"
                    :aria-label="meterAriaLabel(entry.outer)">
                    <span class="dual-ring-tag outer">5H</span>
                    <strong class="dual-center-val">{{ entry.outer.percent }}<small>%</small></strong>
                  </div>
                  <div class="dual-center-row" role="meter" aria-valuemin="0" aria-valuemax="100"
                    :aria-valuenow="entry.inner.percent"
                    :aria-label="meterAriaLabel(entry.inner)">
                    <span class="dual-ring-tag inner">周</span>
                    <strong class="dual-center-val">{{ entry.inner.percent }}<small>%</small></strong>
                  </div>
                </div>
              </div>
              <div class="gauge-meta is-dual-meta">
                <div class="dual-legend-item">
                  <span class="dual-legend-dot outer" aria-hidden="true" />
                  <span class="dual-legend-name" :title="entry.outer.label">{{ entry.outer.label }}</span>
                  <b class="dual-legend-val">{{ readingLabel(entry.outer) }} {{ entry.outer.percent }}%</b>
                </div>
                <div class="dual-legend-item">
                  <span class="dual-legend-dot inner" aria-hidden="true" />
                  <span class="dual-legend-name" :title="entry.inner.label">{{ entry.inner.label }}</span>
                  <b class="dual-legend-val">{{ readingLabel(entry.inner) }} {{ entry.inner.percent }}%</b>
                </div>
                <small v-if="entry.outer.remaining != null" class="gauge-quantity">{{ entry.outer.label }} · 剩余 {{ quantity(entry.outer.remaining) }} {{ entry.outer.unit }}</small>
                <small v-if="entry.inner.remaining != null" class="gauge-quantity">{{ entry.inner.label }} · 剩余 {{ quantity(entry.inner.remaining) }} {{ entry.inner.unit }}</small>
              </div>
              <div class="gauge-tooltip" role="tooltip">
                <div class="tooltip-title">下次重置时间</div>
                <div class="tooltip-row">
                  <span class="tooltip-key"><i class="tooltip-dot" :style="{background: 'var(--outer-color)'}" />{{ entry.outer.label }}</span>
                  <strong class="tooltip-val">{{ resetSummary(entry.outer) }}</strong>
                </div>
                <div class="tooltip-row">
                  <span class="tooltip-key"><i class="tooltip-dot" :style="{background: 'var(--inner-color)'}" />{{ entry.inner.label }}</span>
                  <strong class="tooltip-val">{{ resetSummary(entry.inner) }}</strong>
                </div>
              </div>
            </article>

            <!-- 单环仪表盘 -->
            <article v-else tabindex="0"
              class="quota-gauge-tile" :class="`tone-${gaugeTone(entry.window)}`"
              :style="{'--gauge-delay': `${index * 65}ms`}">
              <span v-if="hasResetInfo([entry.window])" class="gauge-reset-hint" aria-hidden="true" title="悬停查看下次重置时间"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6M12 2v3M19 5l2 2"/></svg></span>
              <div class="gauge-dial" role="meter" aria-valuemin="0" aria-valuemax="100"
                :aria-valuenow="entry.window.percent"
                :aria-label="meterAriaLabel(entry.window)">
                <svg viewBox="0 0 120 96" class="gauge-svg" aria-hidden="true" focusable="false">
                  <g class="gauge-ticks">
                    <line v-for="tick in ticks.filter(tick => tick.major)" :key="tick.index"
                      :x1="tick.x1" :y1="tick.y1" :x2="tick.x2" :y2="tick.y2"
                      :class="['gauge-tick', {major: tick.major, lit: isTickLit(tick, entry.window.percent)}]" />
                  </g>
                  <circle :cx="CENTER_X" :cy="CENTER_Y" r="34" class="gauge-inner-ring" />
                  <path :d="ARC_PATH" class="gauge-track" />
                  <path v-if="clampPercent(entry.window.percent) > 0" :d="ARC_PATH" class="gauge-arc"
                    :stroke="`url(#${uid}-${gaugeTone(entry.window)})`"
                    :style="{'--arc-length': ARC_LENGTH, '--arc-offset': arcOffset(entry.window.percent, ARC_LENGTH)}" />
                  <g v-if="clampPercent(entry.window.percent) > 0" class="gauge-tip">
                    <circle :cx="tipPoint(entry.window.percent, RADIUS).x" :cy="tipPoint(entry.window.percent, RADIUS).y" r="5.6" class="gauge-tip-halo" />
                    <circle :cx="tipPoint(entry.window.percent, RADIUS).x" :cy="tipPoint(entry.window.percent, RADIUS).y" r="2.5" class="gauge-tip-core" />
                  </g>
                  <text x="15" y="92" class="gauge-scale">0</text>
                  <text x="105" y="92" text-anchor="end" class="gauge-scale">100</text>
                </svg>
                <div class="gauge-readout">
                  <span class="gauge-reading">{{ readingLabel(entry.window) }}</span>{{ ' ' }}<strong class="gauge-percent">{{ entry.window.percent }}<small>%</small></strong>
                </div>
              </div>
              <div class="gauge-meta">
                <span class="gauge-label" :title="entry.window.label">{{ entry.window.label }}</span>
                <small v-if="entry.window.remaining != null" class="gauge-quantity">剩余 {{ quantity(entry.window.remaining) }} {{ entry.window.unit }}</small>
              </div>
              <div class="gauge-tooltip" role="tooltip">
                <div class="tooltip-title">下次重置时间</div>
                <div class="tooltip-row">
                  <span class="tooltip-key"><i class="tooltip-dot" :style="{background: 'var(--gauge-color)'}" />{{ entry.window.label }}</span>
                  <strong class="tooltip-val">{{ resetSummary(entry.window) }}</strong>
                </div>
              </div>
            </article>
          </template>
        </div>

        <ul v-if="statusWindows(account).length" class="quota-statuses">
          <li v-for="window in statusWindows(account)" :key="window.label" class="quota-status-chip">
            <span class="status-dot" aria-hidden="true" />
            <span class="status-name">{{ window.label }}</span>
            <strong v-if="window.remaining != null" class="status-val">剩余 {{ quantity(window.remaining) }} {{ window.unit }}</strong>
            <small v-else class="status-val">{{ window.resetHint || '暂无比例' }}</small>
          </li>
        </ul>
      </section>
    </div>
  </CardState>
</template>

<script setup>
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {listLatestAiQuotas} from '@/api/aiSubscriptions'
import {useWorkbenchResource, workbenchPayload} from '@/composables/useWorkbenchResource'
import {quotaDateLabel} from '@/utils/aiQuotaSnapshots'
import CardState from './CardState.vue'

let uidCounter = 0

const CENTER_X = 60
const CENTER_Y = 58
const RADIUS = 44
const DUAL_OUTER_R = 45
const DUAL_INNER_R = 34.5
const START_DEG = 150
const SWEEP_DEG = 240

function arcLength(radius) {
  return Number((2 * Math.PI * radius * (SWEEP_DEG / 360)).toFixed(2))
}

function polarPoint(deg, radius = RADIUS) {
  const rad = (deg * Math.PI) / 180
  return {
    x: Number((CENTER_X + radius * Math.cos(rad)).toFixed(2)),
    y: Number((CENTER_Y + radius * Math.sin(rad)).toFixed(2))
  }
}

function buildArcPath(radius) {
  const start = polarPoint(START_DEG, radius)
  const end = polarPoint(START_DEG + SWEEP_DEG, radius)
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 1 1 ${end.x} ${end.y}`
}

function buildTicks(innerMajor, innerMinor, outerMajor, outerMinor) {
  return Array.from({length: 21}, (_, index) => {
    const threshold = index * 5
    const deg = START_DEG + (SWEEP_DEG * threshold) / 100
    const major = index % 4 === 0
    const inner = polarPoint(deg, major ? innerMajor : innerMinor)
    const outer = polarPoint(deg, major ? outerMajor : outerMinor)
    return {index, threshold, major, x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y}
  })
}

const ARC_LENGTH = arcLength(RADIUS)
const ARC_PATH = buildArcPath(RADIUS)
const DUAL_OUTER_LEN = arcLength(DUAL_OUTER_R)
const DUAL_OUTER_PATH = buildArcPath(DUAL_OUTER_R)
const DUAL_INNER_LEN = arcLength(DUAL_INNER_R)
const DUAL_INNER_PATH = buildArcPath(DUAL_INNER_R)

const ticks = buildTicks(49.5, 50.8, 54.5, 53.2)
const dualTicks = buildTicks(50.5, 51.6, 55, 53.6)

const FIVE_HOUR_PATTERN = /5\s*(?:小时|h\b|hours?)/i
const WEEKLY_PATTERN = /(?:每?周|7\s*[天日d]\b|weekly)/i

const uid = `qgauge-${++uidCounter}`
const props = defineProps({refreshKey: Number})
const emit = defineEmits(['state'])
const router = useRouter()
const {loading, error, data, load} = useWorkbenchResource(async () => {
  const accounts = await workbenchPayload(listLatestAiQuotas())
  if (!Array.isArray(accounts)) throw new Error('额度列表格式不正确')
  return accounts
}, emit, () => props.refreshKey)

const empty = computed(() => data.value?.length === 0)
const toolNames = {CHATGPT: 'ChatGPT', GROK: 'Grok', GEMINI: 'Gemini', MUSE: 'Muse', QODERCN: 'QoderCN', WORKBUDDY: 'Workbuddy'}
const toolColors = {
  CHATGPT: '#10b981',
  GROK: '#38bdf8',
  GEMINI: '#6366f1',
  MUSE: '#f59e0b',
  QODERCN: '#a855f7',
  WORKBUDDY: '#ec4899'
}
const toneColors = {
  healthy: '#10b981',
  cool: '#38bdf8',
  warn: '#f59e0b',
  critical: '#f43f5e'
}
const numberFormat = new Intl.NumberFormat('zh-CN')

function accountName({toolCode, alias}) {
  const name = toolNames[toolCode] || toolCode
  return alias === name ? name : `${name} · ${alias}`
}
function toolColor(toolCode) { return toolColors[toolCode] || 'var(--theme-accent)' }
function toneHex(tone) { return toneColors[tone] || '#22d3ee' }
function readingLabel(window) { return window.reading === 'REMAINING' ? '剩余' : '已用' }
function quantity(value) { return numberFormat.format(BigInt(value)) }
function clampPercent(value) { return Math.min(100, Math.max(0, Number(value) || 0)) }
function statusWindows(account) { return (account.windows || []).filter(window => window.percent == null) }

function gaugeEntries(account) {
  const list = (account.windows || []).filter(window => window.percent != null)
  const fiveHourIndex = list.findIndex(window => FIVE_HOUR_PATTERN.test(window.label || ''))
  const weeklyIndex = list.findIndex((window, index) => index !== fiveHourIndex && WEEKLY_PATTERN.test(window.label || ''))
  if (fiveHourIndex < 0 || weeklyIndex < 0) {
    return list.map(window => ({type: 'single', key: window.label, window}))
  }
  const outer = list[fiveHourIndex]
  const inner = list[weeklyIndex]
  const insertAt = Math.min(fiveHourIndex, weeklyIndex)
  const entries = []
  list.forEach((window, index) => {
    if (index === insertAt) {
      entries.push({type: 'dual', key: `dual:${outer.label}:${inner.label}`, outer, inner})
    }
    if (index !== fiveHourIndex && index !== weeklyIndex) {
      entries.push({type: 'single', key: window.label, window})
    }
  })
  return entries
}

function gaugeTone(window) {
  const pct = clampPercent(window.percent)
  if (window.reading === 'REMAINING') {
    if (pct >= 50) return 'healthy'
    if (pct >= 20) return 'warn'
    return 'critical'
  }
  if (pct <= 50) return 'cool'
  if (pct <= 80) return 'warn'
  return 'critical'
}

function arcOffset(percent, totalLength = ARC_LENGTH) {
  return Number((totalLength * (1 - clampPercent(percent) / 100)).toFixed(2))
}

function tipPoint(percent, radius = RADIUS) {
  return polarPoint(START_DEG + (SWEEP_DEG * clampPercent(percent)) / 100, radius)
}

function isTickLit(tick, percent) {
  const pct = clampPercent(percent)
  return pct > 0 && tick.threshold <= pct
}

function hasResetInfo(windows) {
  return windows.some(window => Boolean(window?.resetAt || window?.resetHint))
}

function resetSummary(window) {
  if (window?.resetAt) {
    const formatted = quotaDateLabel(window.resetAt)
    return window.resetHint && window.resetHint !== formatted ? `${formatted} · ${window.resetHint}` : formatted
  }
  return window?.resetHint || '未记录'
}

function meterAriaLabel(window) {
  const base = `${window.label} · ${readingLabel(window)} ${window.percent}%`
  return window.resetAt || window.resetHint ? `${base} · 下次重置 ${resetSummary(window)}` : base
}

function openQuota(id) {
  if (id != null) router.push({path: '/ai-subscriptions', query: {view: 'quota', accountId: String(id)}})
}
</script>

<style scoped>
.quota-dashboard {
  --gauge-pod-bg: linear-gradient(155deg, color-mix(in srgb, var(--theme-surface-raised) 82%, transparent), color-mix(in srgb, var(--theme-surface-muted) 92%, transparent));
  --gauge-tile-bg: radial-gradient(circle at 50% 34%, color-mix(in srgb, var(--gauge-color, var(--theme-accent)) 12%, transparent), transparent 68%), color-mix(in srgb, var(--theme-control-surface) 44%, transparent);
  --gauge-track: color-mix(in srgb, var(--theme-text) 20%, transparent);
  --gauge-tick: color-mix(in srgb, var(--theme-text) 20%, transparent);
  --gauge-ring: color-mix(in srgb, var(--theme-text) 12%, transparent);
  --gauge-tip-bg: var(--theme-popover-surface, rgba(24, 26, 34, 0.94));
  --gauge-tip-border: var(--theme-border-strong, rgba(255, 255, 255, 0.2));
  display: grid;
  gap: 10px;
}

:global(:root[data-theme="light"]) .quota-dashboard {
  --gauge-pod-bg: linear-gradient(155deg, rgba(255, 255, 255, 0.92), rgba(242, 245, 250, 0.84));
  --gauge-tile-bg: radial-gradient(circle at 50% 34%, color-mix(in srgb, var(--gauge-color, var(--theme-accent)) 10%, transparent), transparent 70%), rgba(255, 255, 255, 0.72);
  --gauge-track: rgba(29, 29, 31, 0.18);
  --gauge-tick: rgba(29, 29, 31, 0.18);
  --gauge-ring: rgba(29, 29, 31, 0.1);
}

.gauge-defs {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
  pointer-events: none;
}

.quota-pod {
  position: relative;
  border: 1px solid var(--theme-border);
  border-radius: 14px;
  background: var(--gauge-pod-bg);
  padding: 10px 12px 12px;
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--theme-highlight) 65%, transparent);
}

.quota-pod::before {
  content: '';
  position: absolute;
  inset: 0 10px auto 10px;
  height: 2px;
  border-radius: 0 0 2px 2px;
  background: linear-gradient(90deg, var(--tool-color), color-mix(in srgb, var(--tool-color) 18%, transparent) 68%, transparent);
  opacity: 0.85;
  pointer-events: none;
}

.quota-pod-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px 10px;
  flex-wrap: wrap;
  margin-bottom: 9px;
}

.quota-brand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.quota-brand-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--tool-color);
  box-shadow: 0 0 10px color-mix(in srgb, var(--tool-color) 75%, transparent);
}

.quota-brand strong {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.01em;
  overflow-wrap: anywhere;
}

.quota-time {
  font-size: 11px;
  color: var(--theme-text-muted);
  font-variant-numeric: tabular-nums;
  padding: 2px 7px;
  border-radius: 99px;
  border: 1px solid var(--theme-divider);
  background: color-mix(in srgb, var(--theme-control-surface) 55%, transparent);
}

.quota-gauges {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(126px, 1fr));
  gap: 8px;
}

.quota-gauge-tile {
  --gauge-color: #22d3ee;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px 8px 9px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--theme-border) 82%, transparent);
  background: var(--gauge-tile-bg);
  cursor: default;
  transition: transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
}

.quota-gauge-tile.is-dual {
  background:
    radial-gradient(circle at 38% 30%, color-mix(in srgb, var(--outer-color) 12%, transparent), transparent 62%),
    radial-gradient(circle at 65% 42%, color-mix(in srgb, var(--inner-color) 10%, transparent), transparent 64%),
    color-mix(in srgb, var(--theme-control-surface) 44%, transparent);
}

:global(:root[data-theme="light"]) .quota-gauge-tile.is-dual {
  background:
    radial-gradient(circle at 38% 30%, color-mix(in srgb, var(--outer-color) 10%, transparent), transparent 62%),
    radial-gradient(circle at 65% 42%, color-mix(in srgb, var(--inner-color) 9%, transparent), transparent 64%),
    rgba(255, 255, 255, 0.74);
}

.quota-gauge-tile:hover,
.quota-gauge-tile:focus-visible {
  transform: translateY(-1px);
  border-color: color-mix(in srgb, var(--gauge-color) 52%, var(--theme-border));
  box-shadow: 0 8px 20px -10px color-mix(in srgb, var(--gauge-color) 42%, transparent);
  z-index: 4;
  outline: none;
}

.quota-gauge-tile:focus-visible {
  box-shadow: 0 0 0 2px var(--theme-accent), 0 8px 20px -10px color-mix(in srgb, var(--gauge-color) 42%, transparent);
}

.gauge-reset-hint {
  position: absolute;
  top: 6px;
  right: 7px;
  font-size: 11px;
  line-height: 1;
  opacity: 0.55;
  transition: opacity 160ms ease, transform 160ms ease;
}

.quota-gauge-tile:hover .gauge-reset-hint,
.quota-gauge-tile:focus-visible .gauge-reset-hint {
  opacity: 0.95;
  transform: scale(1.1);
}

.tone-healthy { --gauge-color: #10b981; }
.tone-cool { --gauge-color: #38bdf8; }
.tone-warn { --gauge-color: #f59e0b; }
.tone-critical { --gauge-color: #f43f5e; }

.gauge-dial {
  position: relative;
  width: 100%;
  max-width: 126px;
  aspect-ratio: 120 / 96;
}

.gauge-dial.is-dual-dial {
  max-width: 142px;
  aspect-ratio: 120 / 98;
}

.gauge-svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.gauge-tick {
  stroke: var(--gauge-tick);
  stroke-width: 1;
  stroke-linecap: round;
  transition: stroke 260ms ease;
}

.gauge-tick.major {
  stroke-width: 1.45;
}

.gauge-tick.lit {
  stroke: color-mix(in srgb, var(--gauge-color) 82%, transparent);
}

.gauge-inner-ring {
  fill: none;
  stroke: var(--gauge-ring);
  stroke-width: 1;
  stroke-dasharray: none;
}

.gauge-track {
  fill: none;
  stroke: var(--gauge-track);
  stroke-width: 7;
  stroke-linecap: round;
}

.gauge-track.is-dual-outer,
.gauge-arc.is-dual-outer {
  stroke-width: 6.2;
}

.gauge-track.is-dual-inner,
.gauge-arc.is-dual-inner {
  stroke-width: 5.2;
}

.gauge-arc {
  fill: none;
  stroke-width: 7;
  stroke-linecap: round;
  stroke-dasharray: var(--arc-length);
  stroke-dashoffset: var(--arc-offset);
  filter: drop-shadow(0 0 5px color-mix(in srgb, var(--gauge-color) 55%, transparent));
  animation: gauge-sweep 760ms cubic-bezier(0.22, 1, 0.36, 1) var(--gauge-delay, 0ms) backwards;
}

:global(:root[data-theme="light"]) .gauge-arc {
  filter: drop-shadow(0 2px 4px color-mix(in srgb, var(--gauge-color) 28%, transparent));
}

.gauge-tip {
  animation: gauge-tip-pop 380ms ease-out calc(var(--gauge-delay, 0ms) + 260ms) backwards;
}

.gauge-tip-halo {
  fill: color-mix(in srgb, var(--gauge-color) 34%, transparent);
}

.gauge-tip-core {
  fill: #ffffff;
  stroke: var(--gauge-color);
  stroke-width: 1.6;
}

.gauge-scale {
  fill: var(--theme-text-muted);
  font-size: 8.5px;
  font-variant-numeric: tabular-nums;
  opacity: 0.72;
}

.gauge-readout {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding-top: 10px;
  pointer-events: none;
}

.gauge-readout.is-dual-readout {
  padding-top: 12px;
  gap: 2px;
}

.dual-center-row {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  line-height: 1.1;
}

.dual-ring-tag {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.03em;
  padding: 0 3px;
  border-radius: 4px;
}

.dual-ring-tag.outer {
  color: var(--outer-color);
  background: color-mix(in srgb, var(--outer-color) 16%, transparent);
}

.dual-ring-tag.inner {
  color: var(--inner-color);
  background: color-mix(in srgb, var(--inner-color) 16%, transparent);
}

.dual-center-val {
  font-size: 13.5px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--theme-text);
}

.dual-center-val small {
  font-size: 9.5px;
  font-weight: 700;
  opacity: 0.8;
}

.gauge-reading {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--theme-text-muted);
  line-height: 1.1;
}

.gauge-percent {
  font-size: 21px;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--theme-text);
  margin-top: 1px;
}

.gauge-percent small {
  font-size: 11px;
  font-weight: 700;
  color: var(--gauge-color);
  margin-left: 1px;
}

.gauge-meta {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 2px;
  margin-top: 2px;
  width: 100%;
  min-width: 0;
}

.gauge-meta.is-dual-meta {
  align-items: stretch;
  text-align: left;
  gap: 3px;
  margin-top: 4px;
  padding-top: 5px;
  border-top: 1px solid color-mix(in srgb, var(--theme-divider) 80%, transparent);
}

.dual-legend-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  min-width: 0;
}

.dual-legend-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.dual-legend-dot.outer {
  background: var(--outer-color);
  box-shadow: 0 0 6px color-mix(in srgb, var(--outer-color) 70%, transparent);
}

.dual-legend-dot.inner {
  background: var(--inner-color);
  box-shadow: 0 0 6px color-mix(in srgb, var(--inner-color) 70%, transparent);
}

.dual-legend-name {
  color: var(--theme-text-soft);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dual-legend-val {
  color: var(--theme-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.gauge-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--theme-text-soft);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gauge-quantity {
  font-size: 10.5px;
  color: var(--theme-text-muted);
  font-variant-numeric: tabular-nums;
  padding: 1px 6px;
  border-radius: 99px;
  background: color-mix(in srgb, var(--theme-control-surface) 65%, transparent);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 悬停 / 聚焦显示的下次重置时间 HUD 浮层 */
.gauge-tooltip {
  position: absolute;
  left: 6px;
  right: 6px;
  bottom: 6px;
  z-index: 12;
  padding: 7px 9px;
  border-radius: 10px;
  border: 1px solid var(--gauge-tip-border);
  background: var(--gauge-tip-bg);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.34);
  opacity: 0;
  transform: translateY(6px);
  pointer-events: none;
  transition: opacity 160ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}

.quota-gauge-tile:hover .gauge-tooltip,
.quota-gauge-tile:focus-visible .gauge-tooltip,
.quota-gauge-tile:focus-within .gauge-tooltip {
  opacity: 1;
  transform: translateY(0);
}

.tooltip-title {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--theme-text-muted);
  margin-bottom: 4px;
}

.tooltip-row {
  display: flex;
  flex-direction: column;
  gap: 1px;
  font-size: 11px;
  line-height: 1.3;
}

.tooltip-row + .tooltip-row {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--theme-divider);
}

.tooltip-key {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--theme-text-soft);
  font-size: 10.5px;
}

.tooltip-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.tooltip-val {
  color: var(--theme-text);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  padding-left: 11px;
  overflow-wrap: anywhere;
}

.quota-statuses {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.quota-status-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border-radius: 99px;
  border: 1px dashed var(--theme-border);
  background: color-mix(in srgb, var(--theme-control-surface) 45%, transparent);
  font-size: 11px;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--theme-text-muted);
  opacity: 0.65;
}

.status-name {
  color: var(--theme-text-soft);
}

.status-val {
  color: var(--theme-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

@keyframes gauge-sweep {
  from {
    stroke-dashoffset: var(--arc-length);
  }
  to {
    stroke-dashoffset: var(--arc-offset);
  }
}

@keyframes gauge-tip-pop {
  from {
    opacity: 0;
    transform: scale(0.5);
    transform-box: fill-box;
    transform-origin: center;
  }
  to {
    opacity: 1;
    transform: scale(1);
    transform-box: fill-box;
    transform-origin: center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .gauge-arc,
  .gauge-tip {
    animation: none;
  }
  .quota-gauge-tile,
  .gauge-tooltip {
    transition: none;
  }
}
</style>
