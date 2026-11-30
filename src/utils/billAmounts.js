const DECIMAL_AMOUNT = /^(?:\d+(?:\.\d*)?|\.\d+)$/

function fractionLength(value) {
  return value.split('.')[1]?.length ?? 0
}

function toScaledInteger(value, scale) {
  const [whole, fraction = ''] = value.split('.')
  return BigInt(whole + fraction.padEnd(scale, '0'))
}

function roundToCents(value, scale) {
  const divisor = 10n ** BigInt(scale - 2)
  const magnitude = value < 0n ? -value : value
  const rounded = (magnitude + divisor / 2n) / divisor
  const cents = Number(value < 0n ? -rounded : rounded)
  return Number.isSafeInteger(cents) ? cents : Infinity
}

export function calculateBillAmountCents(expression) {
  if (!expression) return 0
  const parts = expression.split(/([+−])/)
  const amounts = parts.filter((_, index) => index % 2 === 0)
  if (amounts.some((value) => !DECIMAL_AMOUNT.test(value))) return null

  // 保留原有多位小数输入，先用同一小数位对齐做整数运算，最后统一取到分。
  const scale = Math.max(2, ...amounts.map(fractionLength))
  const total = amounts.reduce((sum, value, index) => {
    const sign = parts[index * 2 - 1] === '−' ? -1n : 1n
    return sum + sign * toScaledInteger(value, scale)
  }, 0n)
  return roundToCents(total, scale)
}

export function toBillAmountCents(value) {
  const text = String(value ?? 0).trim()
  const negative = text.startsWith('-')
  const magnitude = negative ? text.slice(1) : text
  if (!DECIMAL_AMOUNT.test(magnitude)) return 0
  const scale = Math.max(2, fractionLength(magnitude))
  return roundToCents((negative ? -1n : 1n) * toScaledInteger(magnitude, scale), scale)
}

export function formatBillCents(cents) {
  const digits = String(Math.abs(cents)).padStart(3, '0')
  return `${cents < 0 ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`
}
