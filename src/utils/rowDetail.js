const rowActionSelector = [
  'a', 'button', 'input', 'select', 'textarea', 'label', 'summary', '[contenteditable]',
  '[role="button"]', '[role="link"]', '[role="checkbox"]', '[role="switch"]', '[data-row-action]'
].join(', ')

export function openRowDetail(event, open) {
  const row = event.currentTarget
  const action = event.target?.closest?.(rowActionSelector)
  if (action && action !== row && row.contains(action)) return

  open()
}
