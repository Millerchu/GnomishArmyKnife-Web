const handsAssets = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/'
const handsScriptIntegrity = 'sha384-oHwoZ9HyKv5ark5VOH+XWdbNfmhYtptAOBuV8plz6mAfXvTA6d8fULuYllWouEK2'
let handsLoad

export function mediaPipeHandsAsset(file) {
  return `${handsAssets}${file}`
}

export function loadMediaPipeHands() {
  if (handsLoad) return handsLoad

  handsLoad = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = mediaPipeHandsAsset('hands.js')
    script.async = true
    script.integrity = handsScriptIntegrity
    script.crossOrigin = 'anonymous'

    function fail() {
      clearTimeout(timeout)
      script.remove()
      reject(new Error('手势组件加载失败'))
    }

    const timeout = setTimeout(fail, 15000)
    script.onload = () => {
      if (typeof window.Hands !== 'function') {
        fail()
        return
      }
      clearTimeout(timeout)
      resolve(window.Hands)
    }
    script.onerror = fail
    document.head.appendChild(script)
  }).catch(error => {
    handsLoad = undefined
    throw error
  })
  return handsLoad
}
