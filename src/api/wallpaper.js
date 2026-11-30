const WALLPAPER_API = 'https://bing.biturl.top/?resolution=1920&format=json&index=0&mkt=zh-CN'

// 壁纸地址会直接拼进 CSS url()，只接受 https 绝对地址，拒绝异常返回值写入缓存。
export function normalizeWallpaperUrl(value) {
  if (typeof value !== 'string' || !value) return ''
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : ''
  } catch (error) {
    return ''
  }
}

export async function fetchBingWallpaper() {
  const res = await fetch(WALLPAPER_API)
  if (!res.ok) throw new Error(`壁纸服务响应异常：${res.status}`)
  const data = await res.json()
  const url = normalizeWallpaperUrl(data?.url)
  if (!url) throw new Error('壁纸服务返回的地址无效')
  return url
}
