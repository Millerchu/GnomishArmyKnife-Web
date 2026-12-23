export function canRequestDialogClose({modelValue, closeDisabled}) {
  return Boolean(modelValue && !closeDisabled)
}

/**
 * 移动端 Bottom Sheet 纵向阻尼计算：
 * 向下拖动 1:1 跟手；向上超出顶部边界时应用 Apple 橡皮筋阻力公式。
 */
export function rubberbandSheetOffset(deltaY, panelHeight, constant = 0.55) {
  if (!Number.isFinite(deltaY) || deltaY === 0) {
    return 0
  }
  if (deltaY > 0) {
    return deltaY
  }
  const safeHeight = Math.max(Number(panelHeight) || 0, 1)
  const overshoot = Math.abs(deltaY)
  return -((overshoot * safeHeight * constant) / (safeHeight + constant * overshoot))
}

/**
 * Apple Designing Fluid Interfaces 指数衰减投影函数：
 * 根据释放瞬间的纵向速度（px/s）投影静止位置。
 */
export function projectSheetOffset(offsetY, velocityY, decelerationRate = 0.99) {
  const safeOffset = Number.isFinite(offsetY) ? offsetY : 0
  const safeVelocity = Number.isFinite(velocityY) ? velocityY : 0
  const clampedRate = Math.min(Math.max(decelerationRate, 0.5), 0.9999)
  return safeOffset + ((safeVelocity / 1000) * clampedRate) / (1 - clampedRate)
}

/**
 * 判断移动端 Sheet 释放时是否应当关闭：
 * 快速下滑轻扫直接关闭；否则根据速度投影落点是否超过面板高度的 36% 决定。
 */
export function shouldDismissSheetOnRelease({
  offsetY,
  velocityY,
  panelHeight,
  closeDisabled = false
}) {
  if (closeDisabled) {
    return false
  }
  const safeHeight = Math.max(Number(panelHeight) || 0, 1)
  const safeOffset = Number.isFinite(offsetY) ? offsetY : 0
  const safeVelocity = Number.isFinite(velocityY) ? velocityY : 0
  if (safeVelocity > 450 && safeOffset > 12) {
    return true
  }
  if (safeVelocity < -120) {
    return false
  }
  return projectSheetOffset(safeOffset, safeVelocity) > safeHeight * 0.36
}
