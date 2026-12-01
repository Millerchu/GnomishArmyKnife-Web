import {onScopeDispose, ref, watch} from 'vue'
import {localToday} from '@/utils/growthRecords'

export function useLocalToday(isActive) {
  const today = ref(localToday())
  let timer

  function refresh() {
    today.value = localToday()
    const midnight = new Date()
    midnight.setHours(24, 0, 0, 0)
    timer = setTimeout(refresh, Math.max(1, midnight.getTime() - Date.now()))
  }

  watch(isActive, (active) => {
    clearTimeout(timer)
    if (active) refresh()
  }, {immediate: true})
  onScopeDispose(() => clearTimeout(timer))

  return today
}
