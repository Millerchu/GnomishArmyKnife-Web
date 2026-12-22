import test from 'node:test'
import assert from 'node:assert/strict'
import {extractClipboardImageFiles, hasClipboardPlainText, matchesAccept} from '../clipboardFiles.js'

test('extractClipboardImageFiles 从 clipboardData.items 提取图片并规范化默认文件名', () => {
  const now = new Date(2026, 11, 21, 19, 30, 5)
  const raw1 = new File(['img1'], 'image.png', {type: 'image/png'})
  const raw2 = new File(['img2'], 'screenshot-custom.webp', {type: 'image/webp'})
  const clipboardData = {
    items: [
      {kind: 'string', type: 'text/plain', getAsFile: () => null},
      {kind: 'file', type: 'image/png', getAsFile: () => raw1},
      {kind: 'file', type: 'application/pdf', getAsFile: () => new File(['pdf'], 'a.pdf', {type: 'application/pdf'})},
      {kind: 'file', type: 'image/webp', getAsFile: () => raw2}
    ]
  }

  const files = extractClipboardImageFiles(clipboardData, now)
  assert.equal(files.length, 2)
  assert.equal(files[0].name, 'pasted-image-20261221-193005-1.png')
  assert.equal(files[0].type, 'image/png')
  assert.equal(files[1].name, 'screenshot-custom.webp')
  assert.equal(files[1].type, 'image/webp')
})

test('extractClipboardImageFiles 在 items 为空时回退读取 clipboardData.files', () => {
  const now = new Date(2026, 11, 21, 8, 5, 9)
  const clipboardData = {
    items: [],
    files: [
      new File(['jpeg'], '', {type: 'image/jpeg'}),
      new File(['text'], 'note.txt', {type: 'text/plain'})
    ]
  }

  const files = extractClipboardImageFiles(clipboardData, now)
  assert.equal(files.length, 1)
  assert.equal(files[0].name, 'pasted-image-20261221-080509.jpg')
  assert.equal(files[0].type, 'image/jpeg')
})

test('hasClipboardPlainText 正确识别是否存在纯文本内容', () => {
  assert.equal(hasClipboardPlainText({getData: (type) => (type === 'text/plain' ? 'hello' : '')}), true)
  assert.equal(hasClipboardPlainText({getData: () => ''}), false)
  assert.equal(hasClipboardPlainText(null), false)
})

test('matchesAccept 支持 MIME、通配符与扩展名校验', () => {
  const png = new File(['a'], 'shot.png', {type: 'image/png'})
  const bmp = new File(['b'], 'shot.bmp', {type: 'image/bmp'})
  assert.equal(matchesAccept(png, 'image/jpeg,image/png,image/webp,image/gif'), true)
  assert.equal(matchesAccept(bmp, 'image/jpeg,image/png,image/webp,image/gif'), false)
  assert.equal(matchesAccept(bmp, 'image/*'), true)
  assert.equal(matchesAccept(png, '.png,.jpg'), true)
  assert.equal(matchesAccept(bmp, ''), true)
})
