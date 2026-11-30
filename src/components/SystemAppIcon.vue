<template>
  <AuthenticatedImage v-if="attachmentId" :attachment-id="attachmentId" :alt="alt" />
  <AppIconImage
    v-else-if="['UPLOAD', 'URL'].includes(app.iconType) && app.iconUrl"
    class="system-app-image"
    :src="app.iconUrl" :alt="alt" :chroma-key="app.iconChromaKey"
  />
  <span v-else-if="app.iconType === 'PRESET'" class="system-app-preset" v-html="getPresetIconSvg(app.iconPreset)" />
  <span v-else>{{ app.iconText || buildAppIconText(app.name) }}</span>
</template>

<script setup>
import {computed} from 'vue'
import AppIconImage from '@/components/AppIconImage.vue'
import AuthenticatedImage from '@/components/AuthenticatedImage.vue'
import {getPresetIconSvg} from '@/constants/appIconLibrary'
import {buildAppIconText} from '@/utils/appCatalogDraft'

const props = defineProps({app: {type: Object, required: true}})
const alt = computed(() => props.app.name || '应用图标')
const attachmentId = computed(() => {
  if (props.app.iconType !== 'UPLOAD') return null
  // 部分系统目录响应只包含附件地址，保留原始字符串 ID。
  return props.app.iconAttachmentId || /^\/api\/attachments\/(\d+)\/content$/.exec(props.app.iconUrl)?.[1]
})
</script>

<style scoped>
.system-app-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.system-app-preset :deep(svg) {
  width: var(--system-app-preset-size, 28px);
  height: var(--system-app-preset-size, 28px);
}
</style>
