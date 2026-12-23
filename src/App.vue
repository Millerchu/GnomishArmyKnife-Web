<template>
  <div class="app">
    <!-- 背景层（带渐变遮罩 + 动画） -->
    <div class="bg-layer" :style="bgStyle"></div>

    <!-- 内容层 -->
    <div class="content">
      <router-view/>
    </div>
    <WorkbenchCommandHost/>
    <SystemDialogHost/>
    <MessageHost v-if="$route.path !== '/home' && showFloatingMessageHost"/>
  </div>
</template>

<script>
import {computed, onMounted, ref} from 'vue'
import SystemDialogHost from './components/SystemDialogHost.vue'
import MessageHost from './components/MessageHost.vue'
import WorkbenchCommandHost from './components/workbench/WorkbenchCommandHost.vue'
import {useWorkbenchAccess} from './composables/useWorkbenchAccess'
import {inlineMessageHostCount, useMessageSession} from './features/messages/useMessageSession'
import {fetchBingWallpaper, normalizeWallpaperUrl} from './api/wallpaper'

const FALLBACK_BACKGROUND = 'var(--theme-wallpaper-fallback)'

export default {
  components: {
    WorkbenchCommandHost,
    SystemDialogHost,
    MessageHost
  },
  setup() {
    useWorkbenchAccess(true)
    useMessageSession()
    const showFloatingMessageHost = computed(() => inlineMessageHostCount.value === 0)
    const bgStyle = ref({
      background: FALLBACK_BACKGROUND,
      opacity: 1,
      transition: 'opacity 1.2s ease, background-color 220ms var(--theme-ease-out, ease)'
    })

    // 加载 Bing 壁纸（带缓存）
    const loadWallpaper = async () => {
      const cacheKey = 'bing_wallpaper'
      const cacheDateKey = 'bing_wallpaper_date'
      const today = new Date().toDateString()

      // 如果缓存存在且是今天 → 直接用缓存
      const cachedUrl = normalizeWallpaperUrl(localStorage.getItem(cacheKey))
      const cachedDate = localStorage.getItem(cacheDateKey)

      if (cachedUrl && cachedDate === today) {
        setBg(cachedUrl)
        return
      }

      // 否则请求新壁纸
      try {
        const url = await fetchBingWallpaper()

        // 缓存
        localStorage.setItem(cacheKey, url)
        localStorage.setItem(cacheDateKey, today)

        setBg(url)
      } catch (e) {
        setFallbackBg()
        console.error('壁纸加载失败：', e)
      }
    }

    // 设置背景并淡入
    const setBg = (url) => {
      bgStyle.value = {
        background: `url(${JSON.stringify(url)}) center/cover no-repeat`,
        opacity: 1,
        transition: 'opacity 1.2s ease, background-color 220ms var(--theme-ease-out, ease)'
      }
    }

    const setFallbackBg = () => {
      bgStyle.value = {
        background: FALLBACK_BACKGROUND,
        opacity: 1,
        transition: 'opacity 1.2s ease, background-color 220ms var(--theme-ease-out, ease)'
      }
    }

    onMounted(() => {
      loadWallpaper()
    })

    return {bgStyle, showFloatingMessageHost}
  }
}
</script>

<style>
.app {
  width: 100%;
  height: 100vh;
  overflow: hidden;
  position: relative;
  background-color: var(--theme-wallpaper-fallback);
  transition: background-color 220ms var(--theme-ease-out, ease);
}

/* 背景层：壁纸与主题遮罩解耦，切换深浅主题时平滑过渡 */
.bg-layer {
  position: absolute;
  inset: 0;
  z-index: 1;
}

.bg-layer::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--theme-wallpaper-overlay);
  pointer-events: none;
  transition: background-color 220ms var(--theme-ease-out, ease), opacity 220ms var(--theme-ease-out, ease);
}

@media (prefers-reduced-motion: reduce) {
  .app,
  .bg-layer::after {
    transition: opacity 160ms ease, background-color 160ms ease;
  }
}

/* 内容层 */
.content {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 100%;
}

@media (max-width: 720px) {
  .app,
  .content {
    height: 100dvh;
    min-height: 100dvh;
  }
}
</style>
