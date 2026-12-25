<template>
  <div class="vault-attachment-box">
    <div class="vault-attachment-head">
      <span>{{ title }}</span>
      <input ref="fileInput" type="file" hidden :disabled="disabled" @change="selectFile" />
      <button type="button" class="upload-mini-btn" :disabled="disabled" @click="fileInput.click()">
        {{ uploading ? '上传中...' : '上传附件' }}
      </button>
    </div>
    <div v-if="attachments.length" class="vault-attachment-list">
      <div v-for="attachment in attachments" :key="attachment.id" class="attachment-row">
        <button type="button" class="attachment-chip" @click="downloadFile(attachment)">
          <span>{{ attachment.originalFileName }}</span><b>{{ formatFileSize(attachment.fileSize) }}</b>
        </button>
        <button
          type="button" class="attachment-remove" :disabled="disabled"
          :aria-label="`移除${attachment.originalFileName}`" @click="$emit('remove', attachment)"
        >×</button>
      </div>
    </div>
    <span v-else class="attachment-empty">{{ emptyText }}</span>
    <p v-if="downloadError" class="attachment-error" role="alert">{{ downloadError }}</p>
  </div>
</template>

<script setup>
import {ref} from 'vue'
import {downloadAttachment} from '@/api/attachment'

defineProps({
  attachments: {type: Array, required: true},
  title: {type: String, required: true},
  emptyText: {type: String, required: true},
  disabled: Boolean,
  uploading: Boolean
})

const emit = defineEmits(['select-file', 'remove'])
const fileInput = ref(null)
const downloadError = ref('')

function selectFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (file) emit('select-file', file)
}

function formatFileSize(fileSize) {
  const bytes = Number(fileSize) || 0
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

async function downloadFile(attachment) {
  downloadError.value = ''
  try {
    await downloadAttachment(attachment)
  } catch (error) {
    downloadError.value = error?.response?.data?.message || '附件下载失败'
  }
}
</script>

<style scoped>
.vault-attachment-box { margin-top: 12px; padding: 12px; border: 1px dashed var(--theme-border-strong); border-radius: 12px; background: var(--theme-card-surface-muted); }
.vault-attachment-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--theme-text-soft); font-size: 12px; font-weight: 600; }
.upload-mini-btn { min-height: 32px; padding: 0 12px; border: 1px solid var(--theme-border); border-radius: 999px; color: var(--theme-text-soft); background: var(--theme-control-surface); font-weight: 500; cursor: pointer; }
.vault-attachment-list { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
.attachment-row { display: flex; align-items: center; gap: 3px; min-width: 0; }
.attachment-chip { display: inline-flex; gap: 9px; min-width: 0; max-width: 260px; padding: 7px 10px; border: 1px solid var(--theme-border); border-radius: 9px; color: var(--theme-text); background: var(--theme-card-surface); cursor: pointer; }
.attachment-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.attachment-chip b { color: var(--theme-text-muted); font-size: 10px; white-space: nowrap; }
.attachment-remove { flex: none; width: 26px; height: 26px; border: 0; border-radius: 50%; color: var(--theme-danger); background: var(--theme-danger-soft); cursor: pointer; }
.upload-mini-btn:disabled, .attachment-remove:disabled { opacity: .5; cursor: default; }
.attachment-empty { display: block; margin-top: 9px; color: var(--theme-text-muted); font-size: 11px; }
.attachment-error { margin-bottom: 0; color: var(--theme-danger); font-size: 12px; }

@media (max-width: 720px) {
  .upload-mini-btn { min-height: 44px; }
  .attachment-remove { width: 44px; height: 44px; }
}
</style>
