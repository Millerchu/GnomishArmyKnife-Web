<template>
  <div class="wb-card-body" :aria-busy="state.loading && !state.revision">
    <p v-if="state.revision" class="wb-fine">{{ state.unreadCount }} 条未读</p>
    <p v-if="state.error" class="wb-inline-error" role="alert">
      {{ state.error }} <button type="button" class="wb-link" :disabled="state.loading" @click="refreshMessages">重试</button>
    </p>
    <p v-if="state.loading && !state.revision" class="wb-fine" role="status">正在加载消息…</p>
    <ul v-else-if="recent.length" class="wb-message-list">
      <li v-for="item in recent" :key="item.id">
        <button type="button" class="wb-message-row" @click="router.push({path: '/messages', query: {message: String(item.id)}})">
          <strong class="wb-truncate" :title="item.title">{{ item.title }}</strong>
          <span v-if="!item.readAt" class="wb-message-unread">未读</span>
          <time>{{ formatMessageTime(item.receivedAt) }}</time>
        </button>
      </li>
    </ul>
    <p v-else-if="!state.error" class="wb-fine">暂无消息</p>
    <footer class="wb-card-footer">
      <button type="button" class="wb-link" @click="router.push('/messages')">查看全部消息 →</button>
    </footer>
  </div>
</template>

<script setup>
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {formatMessageTime, messageState as state, refreshMessages} from '@/features/messages/state'

defineOptions({inheritAttrs: false})

const router = useRouter()
const recent = computed(() => state.recent.slice(0, 3))
</script>

<style scoped>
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
