import {onBeforeUnmount, ref} from 'vue'

export default function useCooldown() {
  const remainingSeconds = ref(0)
  let timer
  const stop = () => {
    window.clearInterval(timer)
    remainingSeconds.value = 0
  }
  const start = (seconds) => {
    stop()
    if (!(seconds > 0)) return
    const deadline = Date.now() + seconds * 1000
    const update = () => {
      const remaining = Math.ceil((deadline - Date.now()) / 1000)
      if (remaining <= 0) stop()
      else remainingSeconds.value = remaining
    }
    update()
    timer = window.setInterval(update, 250)
  }
  onBeforeUnmount(stop)
  return {remainingSeconds, start, stop}
}
