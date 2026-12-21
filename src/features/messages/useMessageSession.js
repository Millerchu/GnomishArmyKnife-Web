import {onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {useRoute} from 'vue-router'
import {readAuthState} from '../../utils/authStorage'
import {refreshMessages, startMessageSession, stopMessageSession} from './state'

const PUBLIC_PATHS = ['/login', '/register']

// 记录当前已挂载的内联消息入口数量，存在时根组件自动隐藏悬浮铃铛避免重复。
export const inlineMessageHostCount = ref(0)

export function registerInlineMessageHost() {
  inlineMessageHostCount.value += 1
  let active = true
  return () => {
    if (!active) return
    active = false
    inlineMessageHostCount.value = Math.max(0, inlineMessageHostCount.value - 1)
  }
}

// 消息会话只在根组件跟随登录态启停；展示组件（MessageHost）可随路由挂载/卸载而不影响会话。
export function useMessageSession() {
  const route = useRoute()

  function syncSession() {
    const auth = readAuthState()
    if (auth.token && auth.user && !PUBLIC_PATHS.includes(route.path)) startMessageSession(auth.token)
    else stopMessageSession()
  }

  function onVisibilityChange() {
    if (document.visibilityState !== 'visible') return
    syncSession()
    refreshMessages()
  }

  watch(() => route.path, syncSession)

  onMounted(() => {
    syncSession()
    window.addEventListener('gak:auth-changed', syncSession)
    window.addEventListener('storage', syncSession)
    window.addEventListener('online', refreshMessages)
    document.addEventListener('visibilitychange', onVisibilityChange)
  })

  onBeforeUnmount(() => {
    stopMessageSession()
    window.removeEventListener('gak:auth-changed', syncSession)
    window.removeEventListener('storage', syncSession)
    window.removeEventListener('online', refreshMessages)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })
}
