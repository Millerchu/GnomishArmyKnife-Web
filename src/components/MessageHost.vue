<template>
  <div
    v-if="active"
    ref="host"
    class="message-host"
    :class="{'is-inline': inline}"
    @keydown.esc.stop="closePanel"
  >
    <button ref="bell" class="message-bell" type="button" :aria-label="`消息，${state.unreadCount} 条未读`"
      :aria-expanded="open" aria-controls="message-popover" @click="togglePanel">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"/><path d="M9 21h6"/></svg>
      <span v-if="state.unreadCount" class="message-badge">{{ state.unreadCount > 99 ? '99+' : state.unreadCount }}</span>
    </button>
    <Transition name="message-flyout">
      <section v-if="open" id="message-popover" class="message-popover" aria-label="未读消息">
        <header><div><strong>消息</strong><small>{{ state.unreadCount }} 条未读</small></div><button :disabled="busy || !state.unreadCount" @click="readAll">全部已读</button></header>
        <p v-if="state.error || actionError" class="message-error" role="alert">{{ actionError || state.error }} <button @click="refreshMessages">重试</button></p>
        <p v-if="state.loading && !unreadRecent.length" class="message-empty">正在加载消息…</p>
        <p v-else-if="!unreadRecent.length && !state.error" class="message-empty">暂无未读消息<br><small>新的通知会出现在这里</small></p>
        <ul class="message-preview-list">
          <li v-for="item in unreadRecent" :key="item.id"><button class="message-preview" @click="view(item.id)">
            <span class="message-dot unread" :class="{important: item.priority === 'IMPORTANT'}"></span>
            <span><strong>{{ item.title }}</strong><small>{{ sourceLabel(item.source) }} · {{ formatMessageTime(item.receivedAt) }}</small></span>
          </button></li>
        </ul>
        <footer><button @click="view()">查看全部消息 <span aria-hidden="true">→</span></button></footer>
      </section>
    </Transition>
    <Transition name="apple-toast">
      <aside v-if="state.notice && !open" class="message-toast" :class="{important: state.notice.important}" role="status" aria-live="polite">
        <button class="message-toast-close" aria-label="关闭消息提示" @click="dismissMessageNotice">×</button>
        <small>{{ state.notice.source || '消息中心' }}</small><strong>{{ state.notice.title }}</strong>
        <button @click="view(state.notice.id); dismissMessageNotice()">查看消息 →</button>
      </aside>
    </Transition>
  </div>
</template>
<script setup>
import {computed, getCurrentInstance, ref, watch, onMounted, onBeforeUnmount} from 'vue'
import {readAuthState} from '../utils/authStorage'
import {messageState as state, refreshMessages, readAllMessages, dismissMessageNotice, sourceLabel, formatMessageTime} from '../features/messages/state'
import {registerInlineMessageHost} from '../features/messages/useMessageSession'
const props = defineProps({
  inline: {
    type: Boolean,
    default: false
  }
})
const instance = getCurrentInstance()
const currentPath = computed(() => instance?.proxy?.$route?.path || '')
const unreadRecent = computed(() => state.recent.filter(item => !item.readAt))
const active = ref(false)
const open = ref(false)
const busy = ref(false)
const actionError = ref('')
const host = ref(null)
const bell = ref(null)
let unregisterInlineHost = null
// 会话的启停由根组件 useMessageSession 负责，这里只根据登录态决定是否展示。
function syncAuth() {
  const auth = readAuthState()
  active.value = Boolean(auth.token && auth.user && !['/login', '/register'].includes(currentPath.value))
  if (!active.value) open.value = false
}
function closePanel() { open.value = false; bell.value?.focus() }
function togglePanel() { open.value = !open.value; if (open.value) refreshMessages() }
function outside(event) { if (!host.value?.contains(event.target)) open.value = false }
function view(id) { open.value = false; instance?.proxy?.$router?.push({path: '/messages', query: id ? {message: String(id)} : {}}) }
async function readAll() {
  busy.value = true; actionError.value = ''
  try { await readAllMessages() } catch { actionError.value = '标记失败，请重试' } finally { busy.value = false }
}
watch(currentPath, syncAuth)
watch(() => props.inline, (isInline) => {
  if (isInline && !unregisterInlineHost) unregisterInlineHost = registerInlineMessageHost()
  else if (!isInline && unregisterInlineHost) {
    unregisterInlineHost()
    unregisterInlineHost = null
  }
}, {immediate: true})
onMounted(() => {
  syncAuth()
  window.addEventListener('gak:auth-changed', syncAuth)
  window.addEventListener('storage', syncAuth)
  document.addEventListener('pointerdown', outside)
})
onBeforeUnmount(() => {
  unregisterInlineHost?.()
  unregisterInlineHost = null
  window.removeEventListener('gak:auth-changed', syncAuth)
  window.removeEventListener('storage', syncAuth)
  document.removeEventListener('pointerdown', outside)
})
</script>
<style scoped>
.message-host{position:fixed;right:24px;top:18px;z-index:90;color:var(--theme-text)}
.message-host.is-inline{position:relative;right:auto;top:auto;z-index:20;flex:0 0 40px}
.message-host button{font:inherit;color:inherit;cursor:pointer}
.message-bell{margin-left:auto;position:relative;display:grid;place-items:center;width:40px;height:40px;border:1px solid var(--theme-border);border-radius:50%;color:var(--theme-text-soft);background:var(--theme-control-surface);box-shadow:var(--theme-shadow-xs);backdrop-filter:var(--theme-chrome-blur);-webkit-backdrop-filter:var(--theme-chrome-blur);transition:transform 120ms var(--theme-ease-out,ease),background-color 160ms var(--theme-ease-out,ease),border-color 160ms var(--theme-ease-out,ease),color 160ms var(--theme-ease-out,ease)}
@media(hover:hover) and (pointer:fine){.message-bell:hover{border-color:color-mix(in srgb,var(--theme-accent) 42%,var(--theme-border));color:var(--theme-accent);background:var(--theme-surface-hover)}}
.message-bell[aria-expanded="true"]{border-color:color-mix(in srgb,var(--theme-accent) 42%,var(--theme-border));color:var(--theme-accent);background:var(--theme-surface-hover)}
.message-bell:active{transform:scale(var(--theme-press-scale,.97));transition-duration:100ms}
.message-bell svg{width:18px;height:18px}.message-badge{position:absolute;right:-5px;top:-5px;background:var(--theme-danger);color:var(--theme-on-accent);border-radius:12px;padding:2px 5px;font-size:10px;min-width:17px;font-weight:600}
/* 面板脱离文档流，避免展开时撑大首页工具栏。 */
.message-popover{position:absolute;top:100%;right:0;box-sizing:border-box;width:min(390px,calc(100vw - 24px));margin-top:10px;border:1px solid var(--theme-border);border-radius:18px;background:var(--theme-popover-surface);box-shadow:var(--theme-shadow-md),inset 0 .5px 0 var(--theme-highlight-soft);overflow:hidden;backdrop-filter:var(--theme-chrome-blur);-webkit-backdrop-filter:var(--theme-chrome-blur);transform-origin:top right}
.message-popover header{display:flex;align-items:center;justify-content:space-between;padding:16px 18px;border-bottom:1px solid var(--theme-divider)}
.message-popover header strong{font-size:17px;font-weight:600;letter-spacing:var(--theme-tracking-title,-.016em)}.message-popover small{display:block;margin-top:4px;color:var(--theme-text-muted);font-size:12px}
.message-popover header button,.message-popover footer button,.message-toast button{border:0;background:none;color:var(--theme-accent);font-size:13px;font-weight:500;padding:8px}
.message-preview-list{padding:0;margin:0;list-style:none;max-height:min(55vh,480px);overflow:auto}
.message-preview{display:flex;gap:10px;text-align:left;width:100%;padding:14px 18px;border:0;background:none;border-bottom:1px solid var(--theme-divider);transition:background-color 140ms ease}
@media(hover:hover) and (pointer:fine){.message-preview:hover{background:var(--theme-surface-hover)}}
.message-preview strong{font-size:14px;font-weight:500;display:block;overflow-wrap:anywhere}.message-dot{flex:0 0 7px;width:7px;height:7px;margin-top:6px;border-radius:50%}.message-dot.unread{background:var(--theme-accent)}.message-dot.unread.important{background:var(--theme-warning)}
.message-popover footer button{width:100%;padding:14px}.message-empty{text-align:center;padding:32px 18px;line-height:1.8}.message-error{padding:0 18px;font-size:13px;color:var(--theme-danger)}
.message-toast{position:absolute;top:58px;right:0;width:min(350px,calc(100vw - 24px));padding:18px 35px 12px 18px;border:1px solid var(--theme-border);border-radius:var(--theme-toast-radius);background:var(--theme-toast-surface);box-shadow:var(--theme-toast-shadow),inset 0 .5px 0 var(--theme-highlight-soft);backdrop-filter:var(--theme-toast-blur);-webkit-backdrop-filter:var(--theme-toast-blur);transform-origin:top right}
.message-toast.important{border-left:3px solid var(--theme-warning)}.message-toast strong{display:block;margin:8px 0;font-size:14px;font-weight:600;overflow-wrap:anywhere}.message-toast small{color:var(--theme-text-muted)}.message-toast .message-toast-close{position:absolute;right:8px;top:5px;font-size:20px;color:var(--theme-text-muted)}
.message-flyout-enter-active{transition:opacity 160ms var(--theme-ease-out,ease),transform 160ms var(--theme-ease-out,ease)}
.message-flyout-leave-active{transition:opacity 130ms ease-out,transform 130ms ease-out}
.message-flyout-enter-from,.message-flyout-leave-to{opacity:0;transform:translateY(-6px) scale(.96)}
.message-host button:disabled{opacity:.45;cursor:default}.message-host button:focus-visible{outline:2px solid var(--theme-accent);outline-offset:-2px}
@media(prefers-reduced-motion:reduce){.message-flyout-enter-from,.message-flyout-leave-to{transform:none}.message-flyout-enter-active,.message-flyout-leave-active{transition:opacity 160ms ease}}
@media(max-width:720px){.message-host{right:12px;top:12px}.message-host.is-inline{right:auto;top:auto;flex-basis:var(--mobile-control-size,44px)}.message-bell{width:44px;height:44px;border-radius:14px;background:color-mix(in srgb,var(--theme-control-surface) 76%,transparent)}.message-popover{margin-top:8px}.message-host.is-inline .message-popover,.message-host.is-inline .message-toast{right:var(--message-popover-inline-right,0);width:min(390px,calc(100vw - 40px));box-sizing:border-box}}
</style>
