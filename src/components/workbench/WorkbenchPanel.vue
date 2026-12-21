<template>
  <section ref="workbenchRoot" class="workbench" :class="{'is-editing': editing}">
    <header class="wb-glass wb-heading">
      <div><h1>{{ greeting }}，{{ displayName }} <small>侏儒军刀 · 个人工作台</small></h1><p class="wb-mobile-date">{{ dateText }}</p><p v-if="todaySummary" class="wb-summary">{{ todaySummary }}</p></div>
      <div class="wb-heading-actions"><button type="button" class="wb-search-trigger" @click="openSearch">⌕ 搜索应用 <kbd>{{ shortcut }} K</kbd></button><button type="button" :aria-pressed="editing" :disabled="loading || source === 'unavailable' || saving" @click="editing ? finish() : beginEditing()">{{ waitingForSync ? '正在同步…' : saving ? '正在保存…' : editing ? '完成整理' : '☷ 整理工作台' }}</button><button class="wb-primary wb-quick-trigger" type="button" :disabled="loading || !types.length" @click="$emit('create', '')">＋ 快速新增</button></div>
    </header>
    <div v-if="syncNotice" class="wb-warning wb-sync-notice" role="status">{{ syncNotice }}</div>
    <WorkbenchConflictDialog v-if="conflict" :document="conflict" :saving="saving" :error="storageError" @dismiss="conflict = null" @cloud="useCloud" @overwrite="overwriteCloud" />
    <div v-if="source === 'admin-fallback' && !loading" class="wb-warning" role="status">管理员兜底目录 · 当前账号尚未写入正式授权，建议尽快在权限管理中补齐授权。</div>
    <div v-if="loading" class="wb-glass wb-page-state" role="status">正在读取当前账号的应用权限…</div>
    <div v-else-if="source === 'unavailable'" class="wb-glass wb-page-state" role="alert"><h2>权限不可用</h2><p>应用权限接口当前不可用，请先恢复后端权限服务。</p><button type="button" @click="$emit('retry-permissions')">重新读取权限</button></div>
    <template v-if="authorizedCards.length">
      <div v-if="editing" class="wb-organize">
        <div>
          <strong>整理工作台</strong>
          <p id="wb-edit-help">{{ mobile ? '用 ↑ ↓ 调整顺序。' : '拖动手柄移动，拖动右下角缩放。聚焦卡片后也可用方向键移动，Shift＋方向键切换尺寸。' }} 完成整理后保存。</p>
          <p v-if="dirty" class="wb-dirty" role="status">有未保存更改</p>
          <p v-if="storageError" role="alert">{{ storageError }}</p>
        </div>
        <div class="wb-organize-actions">
          <button type="button" :disabled="saving" @click="resetLayout">恢复默认</button>
          <button type="button" :disabled="saving" @click="cancel">取消</button>
        </div>
      </div>
      <div v-if="editing && availableCards.length" class="wb-add-components" role="group" aria-label="添加组件">
        <strong>添加组件</strong>
        <button v-for="card in availableCards" :key="card.id" type="button" :disabled="saving"
          :data-add-card="card.id" :aria-label="`添加${card.title}组件`" @click="addCard(card)">
          ＋ {{ card.title }}
        </button>
      </div>
      <p class="wb-sr-only" aria-live="polite" aria-atomic="true">{{ announcement }}</p>
      <WorkbenchGrid v-if="displayCards.length" :cards="displayCards" :mobile="mobile" :editing="editing && !saving" @change="changeGrid">
        <template #default="{card}">
        <section class="wb-glass wb-card" :data-card="card.id" :tabindex="editing ? 0 : undefined" :aria-label="`${card.title}，尺寸${sizeLabels[card.size]}`" :aria-describedby="editing ? 'wb-edit-help' : undefined" :aria-keyshortcuts="editing ? (mobile ? 'ArrowUp ArrowDown' : 'ArrowUp ArrowDown ArrowLeft ArrowRight Shift+ArrowUp Shift+ArrowDown Shift+ArrowLeft Shift+ArrowRight') : undefined" @keydown.self="onCardKey($event, card)">
          <header class="wb-card-head">
            <span v-if="editing && !mobile" class="wb-drag-handle" aria-hidden="true">⠿</span>
            <AuthenticatedImage v-if="cardApp(card)?.iconType === 'UPLOAD' && cardApp(card)?.iconAttachmentId" :attachment-id="cardApp(card).iconAttachmentId" alt="" />
            <AppIconImage v-else-if="cardApp(card)?.iconUrl" :src="cardApp(card).iconUrl" :chroma-key="cardApp(card).iconChromaKey" alt="" />
            <h2 class="wb-card-title" :class="{'is-clickable': !editing && Boolean(cardRoute(card))}" :title="!editing && cardRoute(card) ? `双击进入${card.title}` : undefined" @dblclick="openCardApp(card)">{{ card.title }}</h2>
            <button v-if="!editing && mobile && card.mobileFolded" type="button" class="wb-fold" :aria-label="`${folded[card.id] ? '展开' : '收起'}${card.title}`" :aria-expanded="!folded[card.id]" @click="folded[card.id] = !folded[card.id]">{{ folded[card.id] ? '▸' : '▾' }}</button>
            <button v-if="!editing && types.some(type => type.typeCode === card.createType)" type="button" class="wb-card-create" @click="$emit('create', card.createType)">
              <span aria-hidden="true">＋</span> {{ card.createLabel }}
            </button>
          </header>
          <div v-if="editing" class="wb-edit-controls">
            <template v-if="mobile"><button type="button" :disabled="saving || displayCards[0]?.id === card.id" :aria-label="`上移${card.title}`" @click="move(card.id, -1)">↑</button><button type="button" :disabled="saving || displayCards.at(-1)?.id === card.id" :aria-label="`下移${card.title}`" @click="move(card.id, 1)">↓</button></template>
            <template v-else><button v-for="size in ['S', 'M', 'L']" :key="size" type="button" :disabled="saving" :aria-pressed="card.size === size" :aria-label="`将${card.title}设为${sizeLabels[size]}号`" @click="resizeCard(card.id, size)">{{ size }}</button></template>
            <button type="button" class="wb-remove-card" :disabled="saving" :aria-label="`删除${card.title}组件`" @click="removeCard(card)">删除</button>
          </div>
          <p v-if="mobile && folded[card.id] && !editing" class="wb-fold-summary">{{ foldedSummary(card.id) }}</p>
          <WorkbenchCardContent v-show="!mobile || !folded[card.id] || editing" :inert="editing">
            <component :is="components[card.id]" :refresh-key="refreshKey" @state="states[card.id] = $event" />
          </WorkbenchCardContent>
        </section>
        </template>
      </WorkbenchGrid>
      <p v-else-if="authorizedCards.length" class="wb-glass wb-page-state">{{ editing ? '工作台还没有组件。' : '工作台还没有组件，可在「整理工作台」中添加。' }}</p>
    </template>
    <template v-if="!loading && source !== 'unavailable'">
      <AppDock v-if="tools.length" :tools="tools" :source="source" :is-mobile-viewport="mobile" @order="$emit('order', $event)" @notice="(...args) => $emit('notice', ...args)" />
      <div v-else class="wb-glass wb-page-state"><h2>当前账号暂无可见应用</h2><p>请先在权限管理中完成授权。</p></div>
    </template>
  </section>
</template>
<script setup>
import {computed, nextTick, reactive, ref, watch} from 'vue'
import {onBeforeRouteLeave, useRouter} from 'vue-router'
import {confirmDialog} from '@/components/systemDialog'
import AppIconImage from '@/components/AppIconImage.vue'
import AuthenticatedImage from '@/components/AuthenticatedImage.vue'
import AppDock from './AppDock.vue'
import WorkbenchConflictDialog from './WorkbenchConflictDialog.vue'
import WorkbenchGrid from './WorkbenchGrid.vue'
import WorkbenchCardContent from './WorkbenchCardContent.vue'
import TodoCard from './TodoCard.vue'
import WorkLogCard from './WorkLogCard.vue'
import BillsCard from './BillsCard.vue'
import HealthCard from './HealthCard.vue'
import FuelCard from './FuelCard.vue'
import AiSubscriptionsCard from './AiSubscriptionsCard.vue'
import KnowledgeCard from './KnowledgeCard.vue'
import MessagesCard from './MessagesCard.vue'
import {WORKBENCH_CARDS} from '@/utils/workbenchLayout'
import {GRID_SIZES, gridAnnouncement, packGridCards, settleGridCards, sortGridCard, updateGridCard, visualGridOrder} from '@/utils/workbenchGrid'
import {useWorkbenchLayout} from '@/composables/useWorkbenchLayout'
import {consumption, money, percent} from '@/utils/workbenchData'
const props = defineProps({loading: Boolean, source: String, featureCodes: {type: Array, default: () => []}, tools: {type: Array, default: () => []}, types: {type: Array, default: () => []}, displayName: String, dateText: String, now: Date, mobile: Boolean, refreshKey: Number})
defineEmits(['create', 'retry-permissions', 'order', 'notice'])
const router = useRouter()
const components = {aiSubscriptions: AiSubscriptionsCard, todo: TodoCard, workLog: WorkLogCard, bills: BillsCard, health: HealthCard, fuel: FuelCard, knowledge: KnowledgeCard, messages: MessagesCard}
const {draft, current, editing, dirty, busy: saving, waitingForSync, error: storageError, notice: syncNotice, conflict, useCloud, overwriteCloud, begin, cancel, reset, finish} = useWorkbenchLayout()
onBeforeRouteLeave(() => !dirty.value || confirmDialog('放弃未保存的整理？', {confirmText: '放弃整理', cancelText: '继续整理'}))
const announcement = ref('')
const workbenchRoot = ref(null)
const sizeLabels = {S: '小', M: '中', L: '大'}
const folded = reactive(Object.fromEntries(WORKBENCH_CARDS.map(card => [card.key, Boolean(card.mobileFolded)])))
const states = reactive({})
const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
const greeting = computed(() => { const hour = (props.now || new Date()).getHours(); return hour < 6 ? '夜深了' : hour < 12 ? '上午好' : hour < 18 ? '下午好' : '晚上好' })
function canShowCard({featureCode}) {
  return !featureCode || (!props.loading && props.source !== 'unavailable' && props.featureCodes.includes(featureCode))
}
const authorizedCards = computed(() => current.value.cards.map(item => ({...item, ...WORKBENCH_CARDS.find(card => card.key === item.id)})).filter(canShowCard))
const availableCards = computed(() => authorizedCards.value.filter(card => card.hidden))
const displayCards = computed(() => {
  const cards = authorizedCards.value.filter(card => !card.hidden)
  return props.mobile ? visualGridOrder(cards) : cards
})
function compactAuthorized(target) {
  const allowed = target.cards.filter(item => !item.hidden && canShowCard(WORKBENCH_CARDS.find(card => card.key === item.id)))
  if (allowed.length === WORKBENCH_CARDS.length) return
  const packed = packGridCards(allowed)
  const settled = settleGridCards([...packed, ...target.cards.filter(card => !packed.some(item => item.id === card.id))])
  target.cards = target.cards.map(card => settled.find(item => item.id === card.id))
}
const todaySummary = computed(() => {
  if (props.loading || props.source === 'unavailable') return ''
  const visible = displayCards.value.map(card => card.id)
  if (!visible.includes('todo') || !visible.includes('workLog') || states.todo?.status !== 'ready' || states.workLog?.status !== 'ready') return ''
  const count = states.todo.data.summary?.today
  if (count == null) return ''
  return `今日${Number(count) ? `还有 ${count} 条待办` : '没有待办'}，工作日志${states.workLog.data.todayWritten ? '已写' : '未写'}。`
})
watch(() => props.loading, () => { Object.keys(states).forEach(key => delete states[key]) })
function beginEditing() { begin(); announcement.value = '' }
async function announce(id) {
  announcement.value = ''
  await nextTick()
  const card = draft.value?.cards.find(card => card.id === id)
  if (card) {
    const position = props.mobile ? {...card, x: 0, y: displayCards.value.findIndex(item => item.id === id)} : card
    announcement.value = gridAnnouncement(position, WORKBENCH_CARDS.find(card => card.key === id).title)
  }
}
function changeGrid(cards, id) {
  if (!editing.value || saving.value) return
  const changed = cards.map(({id, hidden, size, x, y, w, h}) => ({id, hidden, size, x, y, w, h}))
  const others = draft.value.cards.filter(card => !changed.some(item => item.id === card.id))
  const settled = settleGridCards([...changed, ...others], id)
  draft.value.cards = draft.value.cards.map(card => settled.find(item => item.id === card.id))
  announce(id)
}
function move(id, direction) {
  if (!editing.value || saving.value) return
  draft.value.cards = sortGridCard(draft.value.cards, id, direction, authorizedCards.value.map(card => card.id))
  announce(id)
}
function resizeCard(id, size) {
  if (!editing.value || props.mobile || saving.value) return
  const cards = updateGridCard(authorizedCards.value, id, {size})
  changeGrid(cards, id)
}
async function removeCard({id, title}) {
  if (!editing.value || saving.value) return
  const ordered = visualGridOrder(displayCards.value)
  const index = ordered.findIndex(card => card.id === id)
  const neighbor = ordered[index + 1] ?? ordered[index - 1]
  const card = draft.value.cards.find(card => card.id === id)
  card.hidden = true
  delete states[id]
  announcement.value = `已删除${title}组件，可重新添加`
  await nextTick()
  workbenchRoot.value?.querySelector(neighbor ? `[data-card="${neighbor.id}"]` : `[data-add-card="${id}"]`)?.focus()
}
async function addCard({id, title}) {
  if (!editing.value || saving.value) return
  const card = draft.value.cards.find(card => card.id === id)
  // 优先沿用删除前的尺寸与坐标；有冲突时只为重新添加的组件找位置。
  card.hidden = false
  draft.value.cards = settleGridCards(draft.value.cards, id, {preserveOthers: true})
  announcement.value = `已添加${title}组件`
  await nextTick()
  workbenchRoot.value?.querySelector(`[data-card="${id}"]`)?.focus()
}
function resetLayout() { reset(); compactAuthorized(draft.value); announcement.value = '已恢复默认布局，完成整理后保存' }
function onCardKey(event, card) {
  if (!editing.value || saving.value || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return
  if (props.mobile) {
    if (event.shiftKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    move(card.id, event.key === 'ArrowUp' ? -1 : 1)
  } else {
    event.preventDefault()
    const direction = ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1
    if (event.shiftKey) {
      const sizes = Object.keys(GRID_SIZES)
      resizeCard(card.id, sizes[Math.max(0, Math.min(2, sizes.indexOf(card.size) + direction))])
    } else {
      const change = ['ArrowLeft', 'ArrowRight'].includes(event.key) ? {x: card.x + direction} : {y: card.y + direction}
      changeGrid(updateGridCard(authorizedCards.value, card.id, change), card.id)
    }
  }
}
function openSearch() { window.dispatchEvent(new Event('gak:open-command')) }
function cardApp(card) { return props.tools.find(tool => tool.featureCode === card.featureCode) }
function cardRoute(card) { return card.route || cardApp(card)?.route || '' }
function openCardApp(card) {
  if (editing.value) return
  const target = cardRoute(card)
  if (target) router.push(target)
}
function foldedSummary(key) {
  const state = states[key]
  if (!state || state.status === 'loading') return '正在加载…'
  if (state.status === 'error') return '加载失败，展开后可重试'
  const data = state.data
  if (key === 'fuel') return data.hasRecords ? `本月实付 ${money(data.currentMonthAmount)} · 平均油耗 ${consumption(data.averageConsumption)}` : '暂无加油记录'
  if (key === 'knowledge') return data.list.length ? `最近已发布 ${data.list.length} 条 · ${data.list[0].title}` : '暂无已发布经验'
  return key === 'bills' ? `支出 ${money(data.currentMonthExpense)} · 收入 ${money(data.currentMonthIncome)} · 预算 ${Number(data.annualBudgetAmount) > 0 ? percent(data.annualBudgetUsageRate) : '未设置'}`
    : `最近测量 ${data.latestMeasureDate || '暂无'} · 就诊 ${data.lastVisitDate || '暂无'} · 报告 ${data.lastExamDate || '暂无'}`
}
</script>
<style src="./workbench.css"></style>
