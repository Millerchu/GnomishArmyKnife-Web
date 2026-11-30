import {getCurrentScope, onScopeDispose} from 'vue'

export function createLatestRequestGuard() {
  let generation = 0
  let disposed = false

  if (getCurrentScope()) {
    onScopeDispose(() => { disposed = true })
  }

  return {
    start() {
      const current = ++generation
      return () => !disposed && current === generation
    },
    invalidate() {
      generation += 1
    }
  }
}
