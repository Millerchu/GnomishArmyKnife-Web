export const WORKBENCH_GRID_KEY = 'gak_workbench_grid_v2'
export const WORKBENCH_LAYOUT_KEY = 'gak_workbench_layout_v1'
export const DOCK_COLLAPSED_KEY = 'gak_workbench_dock_collapsed_v1'
export const DOCK_ORDER_KEY = 'home_tool_custom_order'
const workbenchKeys = [WORKBENCH_GRID_KEY, WORKBENCH_LAYOUT_KEY, DOCK_COLLAPSED_KEY, DOCK_ORDER_KEY]

export function userStorageKey(key, userId) {
  return userId == null || userId === '' ? key : `${key}:${userId}`
}

export function readUserStorage(storage, key, userId) {
  const scopedKey = userStorageKey(key, userId)
  if (scopedKey !== key) migrateLegacyWorkbenchStorage(storage, userId)
  return storage.getItem(scopedKey)
}

function migrateLegacyWorkbenchStorage(storage, userId) {
  const legacy = workbenchKeys.map(key => [key, storage.getItem(key)]).filter(([, value]) => value !== null)
  if (!legacy.length) return

  // 全局应用排序可能先于工作台读取。整组迁移才能保证网格与应用坞归属同一账号。
  const scopedKeys = Array.from({length: storage.length}, (_, index) => storage.key(index))
  const hasScopedPreferences = scopedKeys.some(key => workbenchKeys.some(name => key?.startsWith(`${name}:`)))
  try {
    // 旧版本已经存在用户缓存时，无后缀值可能是迁移残留，无法判断归属。
    if (!hasScopedPreferences) {
      for (const [key, value] of legacy) storage.setItem(userStorageKey(key, userId), value)
    }
    for (const [key] of legacy) storage.removeItem(key)
  } catch { /* 存储受限时仍只读取账号键。 */ }
}

export function normalizeWorkbenchOrder(order) {
  return Array.isArray(order) ? [...new Set(order.filter(key => typeof key === 'string' && key.trim()))] : []
}
