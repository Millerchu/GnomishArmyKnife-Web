export function unwrapResponse(response, {requireCode = false} = {}) {
  const payload = response && Object.hasOwn(response, 'data') && !Object.hasOwn(response, 'code')
    ? response.data
    : response
  const hasCode = payload != null && Object.hasOwn(payload, 'code')
  if ((hasCode || requireCode) && payload?.code !== '0') {
    const error = new Error(payload?.message || payload?.msg || '请求处理失败')
    error.code = payload?.code == null ? '' : String(payload.code)
    error.status = response?.status
    error.response = payload === response ? {data: payload} : response
    throw error
  }

  // 兼容分页/列表的直接返回值及旧测试中不带 code 的包装。
  return hasCode || (payload != null && Object.hasOwn(payload, 'data')) ? payload.data : payload
}
