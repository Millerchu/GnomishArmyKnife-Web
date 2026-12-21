<template>
  <div class="wb-card-body" :aria-busy="isLoading">
    <div class="wb-message-tabs" role="tablist" aria-label="我的消息视图" @keydown="onTabKeydown">
      <button
        :id="unreadTabId"
        type="button"
        role="tab"
        class="wb-message-tab"
        :class="{'is-active': activeTab === 'unread'}"
        :aria-selected="activeTab === 'unread'"
        :aria-controls="panelId"
        :tabindex="activeTab === 'unread' ? 0 : -1"
        @click="activeTab = 'unread'"
      >
        <span>未读消息</span>
        <span v-if="state.unreadCount" class="wb-message-tab-badge">{{ unreadBadge }}</span>
      </button>
      <button
        :id="allTabId"
        type="button"
        role="tab"
        class="wb-message-tab"
        :class="{'is-active': activeTab === 'all'}"
        :aria-selected="activeTab === 'all'"
        :aria-controls="panelId"
        :tabindex="activeTab === 'all' ? 0 : -1"
        @click="activeTab = 'all'"
      >
        <span>全部消息</span>
      </button>
    </div>

    <div
      :id="panelId"
      class="wb-message-panel"
      role="tabpanel"
      :aria-labelledby="activeTab === 'unread' ? unreadTabId : allTabId"
    >
      <p v-if="errorText" class="wb-inline-error" role="alert">
        {{ errorText }} <button type="button" class="wb-link" :disabled="state.loading || fallbackLoading" @click="retry">重试</button>
      </p>
      <p v-if="isLoading" class="wb-fine" role="status">正在加载消息…</p>
      <ul v-else-if="visibleMessages.length" class="wb-message-list">
        <li v-for="item in visibleMessages" :key="item.id">
          <button type="button" class="wb-message-row" @click="router.push({path: '/messages', query: {message: String(item.id)}})">
            <strong class="wb-truncate" :title="item.title">{{ item.title }}</strong>
            <span v-if="!item.readAt" class="wb-message-unread">未读</span>
            <time>{{ formatMessageTime(item.receivedAt) }}</time>
          </button>
        </li>
      </ul>
      <p v-else-if="!errorText" class="wb-fine">{{ emptyText }}</p>
    </div>

    <footer v-if="showFooter" class="wb-card-footer">
      <button type="button" class="wb-link" @click="router.push('/messages')">查看全部消息 →</button>
    </footer>
  </div>
</template>

<script setup>
import {computed, onBeforeUnmount, ref, useId, watch} from 'vue'
import {useRouter} from 'vue-router'
import {listInbox} from '@/api/messages'
import {formatMessageTime, messageState as state, refreshMessages} from '@/features/messages/state'

defineOptions({inheritAttrs: false})
defineProps({showFooter: {type: Boolean, default: false}})

const CARD_LIMIT = 3

const router = useRouter()
const uid = useId()
const unreadTabId = `${uid}-tab-unread`
const allTabId = `${uid}-tab-all`
const panelId = `${uid}-panel`

const activeTab = ref('unread')
const fallbackUnread = ref([])
const fallbackLoading = ref(false)
const fallbackError = ref('')

let fallbackRequestVersion = 0
let disposed = false

const unreadRecent = computed(() => state.recent.filter(item => !item.readAt))
const allRecent = computed(() => state.recent.slice(0, CARD_LIMIT))
const needsUnreadFallback = computed(() => {
  if (!state.revision || !state.unreadCount) return false
  return unreadRecent.value.length < Math.min(CARD_LIMIT, state.unreadCount)
})

const unreadMessages = computed(() => {
  if (!needsUnreadFallback.value) return unreadRecent.value.slice(0, CARD_LIMIT)
  return (fallbackUnread.value.length ? fallbackUnread.value : unreadRecent.value).slice(0, CARD_LIMIT)
})

const visibleMessages = computed(() => activeTab.value === 'unread' ? unreadMessages.value : allRecent.value)
const unreadBadge = computed(() => state.unreadCount > 99 ? '99+' : String(state.unreadCount))
const isLoading = computed(() => (state.loading && !state.revision) || (activeTab.value === 'unread' && fallbackLoading.value && !visibleMessages.value.length))
const errorText = computed(() => state.error || (activeTab.value === 'unread' ? fallbackError.value : ''))
const emptyText = computed(() => activeTab.value === 'unread' ? '暂无未读消息' : '暂无消息')

async function loadFallbackUnread() {
  const version = ++fallbackRequestVersion
  fallbackLoading.value = true
  fallbackError.value = ''
  try {
    const result = await listInbox({pageNo: 1, pageSize: CARD_LIMIT, unread: true})
    if (disposed || version !== fallbackRequestVersion) return
    fallbackUnread.value = Array.isArray(result?.list) ? result.list : []
  } catch {
    if (disposed || version !== fallbackRequestVersion) return
    fallbackError.value = '未读消息加载失败，请重试'
  } finally {
    if (!disposed && version === fallbackRequestVersion) fallbackLoading.value = false
  }
}

watch(
  [() => state.revision, () => state.unreadCount, () => unreadRecent.value.length, activeTab],
  () => {
    if (!needsUnreadFallback.value) {
      fallbackRequestVersion++
      fallbackUnread.value = []
      fallbackError.value = ''
      fallbackLoading.value = false
      return
    }
    if (activeTab.value === 'unread') loadFallbackUnread()
  },
  {immediate: true}
)

function retry() {
  if (state.error) {
    refreshMessages()
  } else if (activeTab.value === 'unread' && fallbackError.value) {
    loadFallbackUnread()
  }
}

function onTabKeydown(event) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const next = event.key === 'Home' ? 'unread'
    : event.key === 'End' ? 'all'
      : activeTab.value === 'unread' ? 'all' : 'unread'
  activeTab.value = next
  const targetId = next === 'unread' ? unreadTabId : allTabId
  document.getElementById(targetId)?.focus()
}

onBeforeUnmount(() => {
  disposed = true
  fallbackRequestVersion++
})
</script>

<style scoped>
.wb-message-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 3px;
  padding: 2px;
  border: 1px solid var(--theme-border);
  border-radius: 10px;
  background: var(--theme-surface-muted);
}

.workbench .wb-message-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 26px;
  padding: 3px 8px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--theme-text-muted);
  font-size: 12px;
  font-weight: 500;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.workbench .wb-message-tab:hover {
  color: var(--theme-text);
  background: var(--theme-surface-hover);
}

.workbench .wb-message-tab.is-active {
  background: var(--theme-surface-raised, var(--theme-surface));
  border-color: var(--theme-border);
  color: var(--theme-text);
  font-weight: 600;
}

.wb-message-tab-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--theme-accent);
  color: var(--theme-on-accent, #fff);
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.wb-message-panel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.wb-message-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.wb-message-list li + li {
  border-top: 1px solid var(--theme-border);
}

.workbench .wb-message-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 3px 8px;
  width: 100%;
  padding: 7px 6px;
  border: 0;
  background: transparent;
  text-align: left;
}

.workbench .wb-message-row:hover {
  background: var(--theme-surface-hover);
}

.wb-message-row strong {
  font-size: 13px;
}

.wb-message-row time {
  grid-column: 1 / -1;
  color: var(--theme-text-muted);
  font-size: 11px;
}

.wb-message-unread {
  color: var(--theme-link);
  font-size: 11px;
  font-weight: 600;
}
</style>
