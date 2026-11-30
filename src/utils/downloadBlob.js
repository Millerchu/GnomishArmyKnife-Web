export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  try {
    anchor.click()
  } finally {
    anchor.remove()
    // Some browsers start reading the URL after the click handler finishes.
    window.setTimeout(() => URL.revokeObjectURL(url), 10000)
  }
}
