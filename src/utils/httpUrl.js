export function resolveHttpUrl(value) {
  const url = typeof value === 'string' ? value.trim() : ''
  if (!/^https?:\/\//i.test(url)) return ''
  try {
    const parsed = new URL(url)
    return parsed.username || parsed.password ? '' : parsed.href
  } catch {
    return ''
  }
}
