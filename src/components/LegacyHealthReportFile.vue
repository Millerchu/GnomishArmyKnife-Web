<template>
  <span>
    <button v-if="attachmentId" type="button" :disabled="downloading" @click="download">{{ label }}</button>
    <a v-else-if="externalUrl" :href="externalUrl" target="_blank" rel="noopener noreferrer">{{ label }}</a>
    <span v-else>{{ name || '附件链接不可用' }}</span>
    <small v-if="error" role="alert">{{ error }}</small>
  </span>
</template>

<script setup>
import {computed, ref, watch} from 'vue'
import {downloadAttachment} from '@/api/attachment'
import {resolveHttpUrl} from '@/utils/httpUrl'

const props = defineProps({url: String, name: String, label: String})
const downloading = ref(false)
const error = ref('')
const externalUrl = computed(() => resolveHttpUrl(props.url))
const attachmentId = computed(() => {
  const url = props.url?.trim()
  if (!url) return null
  const path = /^\/api\/attachments\//.test(url) ? url : externalUrl.value
  if (!path) return null
  const parsed = new URL(path, window.location.origin)
  if (parsed.origin !== window.location.origin) return null
  return /^\/api\/attachments\/(\d+)\/content$/.exec(parsed.pathname)?.[1] || null
})

watch(() => props.url, () => { error.value = '' })

async function download() {
  if (downloading.value || !attachmentId.value) return
  const id = attachmentId.value
  error.value = ''
  downloading.value = true
  try {
    await downloadAttachment({id, originalFileName: props.name})
  } catch (cause) {
    if (attachmentId.value === id) error.value = cause?.response?.data?.message || '附件下载失败，请重试'
  } finally {
    downloading.value = false
  }
}
</script>

<style scoped>
button, a {
  color: var(--theme-accent);
  font: inherit;
}
button {
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  text-decoration: underline;
}
button:disabled {
  cursor: wait;
}
small {
  display: block;
  color: var(--theme-danger);
}
</style>
