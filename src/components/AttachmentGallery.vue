<template>
  <div v-if="attachments.length" class="attachment-gallery">
    <button v-for="attachment in attachments" :key="attachment.id" type="button"
      :aria-pressed="inlinePreview ? preview?.id === attachment.id : undefined" @click="open(attachment)">
      <AuthenticatedImage
        v-if="attachment.image || `${attachment.contentType || ''}`.startsWith('image/')"
        :attachment-id="attachment.id"
        :thumbnail="attachment.thumbnailAvailable !== false"
        :alt="attachment.originalFileName"
      />
      <span v-else class="gallery-file">{{ attachment.originalFileName }}</span>
    </button>
    <section v-if="preview" class="gallery-preview" aria-label="原图预览">
      <button type="button" @click="preview = null">收起原图</button>
      <AuthenticatedImage :attachment-id="preview.id" :thumbnail="false" :alt="preview.originalFileName" />
    </section>
  </div>
</template>

<script>
import {computed, ref} from 'vue'
import AuthenticatedImage from '@/components/AuthenticatedImage.vue'
import {getAttachmentBlob} from '@/api/attachment'

export default {
  name: 'AttachmentGallery',
  components: {AuthenticatedImage},
  props: {
    attachments: {type: Array, default: () => []},
    inlinePreview: {type: Boolean, default: false}
  },
  setup(props) {
    const previewId = ref(null)
    const preview = computed({
      get: () => props.attachments.find(({id}) => id === previewId.value),
      set: (attachment) => { previewId.value = attachment?.id ?? null }
    })
    const open = async (attachment) => {
      if (props.inlinePreview) {
        preview.value = previewId.value === attachment.id ? null : attachment
        return
      }
      const response = await getAttachmentBlob(attachment.id, false)
      const url = URL.createObjectURL(response.data)
      window.open(url, '_blank', 'noopener')
      window.setTimeout(() => URL.revokeObjectURL(url), 60000)
    }
    return {open, preview}
  }
}
</script>

<style scoped>
.attachment-gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 10px; }
.attachment-gallery > button { height: 104px; padding: 0; overflow: hidden; border: 1px solid var(--theme-border); border-radius: 13px; background: var(--theme-surface-muted); cursor: zoom-in; }
.attachment-gallery > button > * { width: 100%; height: 100%; }
.gallery-file { display: grid; place-items: center; padding: 10px; color: var(--theme-text-soft); font-size: 12px; overflow-wrap: anywhere; }
.gallery-preview { grid-column: 1 / -1; display: grid; gap: 8px; }
.gallery-preview > button { justify-self: end; min-height: 44px; padding: 0 12px; border: 1px solid var(--theme-border); border-radius: 8px; background: var(--theme-surface-muted); color: var(--theme-text); cursor: pointer; }
.gallery-preview :deep(img) { max-height: 55vh; object-fit: contain; }
</style>
