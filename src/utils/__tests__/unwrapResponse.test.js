import test from 'node:test'
import assert from 'node:assert/strict'
import {unwrapResponse} from '../unwrapResponse.js'

test('解包统一响应，保留分页、数组及空数据', () => {
  const page = {list: [{id: '9007199254740993'}], total: 20}
  for (const response of [
    {data: {code: '0', data: page}},
    {data: {data: page}},
    {data: page},
    {code: '0', data: page},
    page
  ]) assert.equal(unwrapResponse(response), page)
  assert.deepEqual(unwrapResponse({data: []}), [])
  assert.equal(unwrapResponse({data: {code: '0', data: null}}), null)
  assert.equal(unwrapResponse({data: {code: '0'}}), undefined)
})

test('显式业务码必须为字符串 0，失败保留后端消息和响应', () => {
  for (const code of ['500', '200', 200, 0, 'INVALID_INPUT']) {
    const response = {status: 200, data: {code, message: '操作失败', data: null}}
    assert.throws(() => unwrapResponse(response), error =>
      error.message === '操作失败' && error.code === String(code) && error.response === response)
  }
  assert.throws(() => unwrapResponse({data: {code: '500', message: '缺少数据字段的业务错误'}}),
    /缺少数据字段的业务错误/)
  assert.throws(() => unwrapResponse({data: []}, {requireCode: true}), /请求处理失败/)
})
