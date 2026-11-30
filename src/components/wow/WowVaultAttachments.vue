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
.vault-attachment-box { margin-top: 12px; padding: 12px; border: 1px dashed rgba(125, 211, 252, 0.25); border-radius: 10px; background: rgba(3, 17, 28, 0.32); }
.vault-attachment-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: #d8e9f2; font-size: 12px; font-weight: 700; }
.upload-mini-btn { min-height: 30px; padding: 0 10px; border: none; border-radius: 10px; color: #fff; background: rgba(255, 255, 255, 0.16); cursor: pointer; }
.vault-attachment-list { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
.attachment-row { display: flex; align-items: center; gap: 3px; min-width: 0; }
.attachment-chip { display: inline-flex; gap: 9px; min-width: 0; max-width: 260px; padding: 7px 9px; border: 1px solid rgba(125, 211, 252, 0.2); border-radius: 7px; color: #d8edf7; background: rgba(14, 50, 68, 0.52); cursor: pointer; }
.attachment-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.attachment-chip b { color: #7f9aaa; font-size: 10px; white-space: nowrap; }
.attachment-remove { flex: none; width: 25px; height: 25px; border: 0; border-radius: 50%; color: #ff9b9b; background: rgba(127, 29, 29, 0.36); cursor: pointer; }
.upload-mini-btn:disabled, .attachment-remove:disabled { opacity: .5; cursor: default; }
.attachment-empty { display: block; margin-top: 9px; color: #738a98; font-size: 11px; }
.attachment-error { margin-bottom: 0; color: var(--theme-danger); font-size: 12px; }

@media (max-width: 720px) {
  .upload-mini-btn { min-height: 44px; }
  .attachment-remove { width: 44px; height: 44px; }
}
</style>
