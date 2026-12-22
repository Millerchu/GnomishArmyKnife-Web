const MIME_EXTENSION_MAP = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif'
}

function pad2(value) {
  return String(value).padStart(2, '0')
}

function formatTimestamp(date) {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`
}

function resolveExtension(mimeType) {
  const normalized = `${mimeType || ''}`.toLowerCase().trim()
  if (MIME_EXTENSION_MAP[normalized]) return MIME_EXTENSION_MAP[normalized]
  const subType = normalized.split('/')[1]?.split('+')[0]?.replace(/[^a-z0-9]/g, '')
  return subType || 'png'
}

function normalizePastedFile(file, index, total, now) {
  const rawName = `${file?.name || ''}`.trim()
  const isGenericName = !rawName || /^image(\.[a-z0-9]+)?$/i.test(rawName) || rawName.toLowerCase() === 'blob'
  if (!isGenericName) return file
  const ext = resolveExtension(file?.type)
  const suffix = total > 1 ? `-${index + 1}` : ''
  const fileName = `pasted-image-${formatTimestamp(now)}${suffix}.${ext}`
  if (typeof File === 'function') {
    return new File([file], fileName, {
      type: file?.type || 'image/png',
      lastModified: file?.lastModified || now.getTime()
    })
  }
  return file
}

export function extractClipboardImageFiles(clipboardData, now = new Date()) {
  if (!clipboardData) return []
  const rawFiles = []
  const items = Array.from(clipboardData.items || [])
  for (const item of items) {
    if (item?.kind === 'file' && `${item.type || ''}`.toLowerCase().startsWith('image/')) {
      const file = typeof item.getAsFile === 'function' ? item.getAsFile() : null
      if (file) rawFiles.push(file)
    }
  }
  if (!rawFiles.length) {
    const files = Array.from(clipboardData.files || [])
    for (const file of files) {
      if (`${file?.type || ''}`.toLowerCase().startsWith('image/')) {
        rawFiles.push(file)
      }
    }
  }
  return rawFiles.map((file, index) => normalizePastedFile(file, index, rawFiles.length, now))
}

export function hasClipboardPlainText(clipboardData) {
  if (!clipboardData || typeof clipboardData.getData !== 'function') return false
  return Boolean(clipboardData.getData('text/plain'))
}

export function matchesAccept(file, accept) {
  const rules = `${accept || ''}`
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
  if (!rules.length || rules.includes('*/*')) return true
  const mime = `${file?.type || ''}`.toLowerCase().trim()
  const name = `${file?.name || ''}`.toLowerCase().trim()
  return rules.some((rule) => {
    if (rule.endsWith('/*')) {
      return mime.startsWith(rule.slice(0, -1))
    }
    if (rule.startsWith('.')) {
      return name.endsWith(rule)
    }
    return mime === rule
  })
}
