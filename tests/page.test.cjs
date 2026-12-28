const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mount } = require('./page-harness.cjs')

test('20 个按键键值唯一，默认显示 0', () => {
  const { data } = mount()
  assert.equal(data.keys.length, 20)
  assert.equal(new Set(data.keys.map(item => item.key)).size, 20)
  assert.equal(data.display, '0')
  assert.equal(data.showHistory, false)
})

test('按键事件同步更新算式、显示值和本地缓存', () => {
  const { type, data, storage } = mount()
  type('18+3×4.5=')
  assert.equal(data.expression, '18 + 3 × 4.5 =')
  assert.equal(data.display, '31.5')
  assert.deepEqual(storage.get('calcHistory'), [{ expression: data.expression, result: '31.5' }])
})

test('第 21 条记录移除最旧一条，重新挂载仍有 20 条', () => {
  const app = mount()
  for (let n = 1; n <= 21; n++) app.type(n + '+1=')
  const saved = mount(app.storage).data.history
  assert.deepEqual(saved, app.data.history)
  assert.deepEqual(saved.map(item => item.result), Array.from({length: 20}, (_, i) => String(22 - i)))
})

test('历史回填关闭面板并支持接续计算', () => {
  const { page, type, data, select } = mount()
  type('18+3×4.5=2+3=')
  page.toggleHistory()
  assert.ok(data.showHistory)
  select(1)
  assert.equal(data.showHistory, false)
  assert.equal(data.display, '31.5')
  type('÷3=')
  assert.equal(data.display, '10.5')
  assert.equal(data.history.length, 3)
})

test('越界的历史索引不改变当前显示', () => {
  const { data, select, type } = mount()
  type('2×3=')
  const before = structuredClone(data)
  select(7)
  assert.deepEqual(data, before)
})

test('点击清空后，取消保留历史，确认才清除缓存', () => {
  const app = mount()
  app.type('1+2=')
  app.page.clearHistory()
  assert.match(app.modal.content, /清空/)
  app.answer(false)
  assert.equal(app.data.history.length, 1)
  assert.equal(app.storage.get('calcHistory').length, 1)
  app.page.clearHistory()
  app.answer(true)
  assert.deepEqual(app.data.history, [])
  assert.equal(app.storage.has('calcHistory'), false)
})

test('C 清当前输入，保留已存历史', () => {
  const { data, type, storage } = mount()
  type('2×3=C')
  assert.equal(data.display, '0')
  assert.equal(data.expression, '')
  assert.equal(storage.get('calcHistory').length, 1)
})

test('除零提示不写入历史，输入新数字解除错误样式', () => {
  const { data, type, storage } = mount()
  type('8÷0=')
  assert.ok(data.isError)
  assert.equal(data.display, '除数不能为 0')
  assert.equal(storage.size, 0)
  type('4')
  assert.equal(data.isError, false)
  assert.equal(data.display, '4')
})

test('异常的非数组缓存不进入历史列表', () => {
  const { data } = mount(new Map([['calcHistory', 'invalid']]))
  assert.deepEqual(data.history, [])
})

test('含千分位的显示长度跨过 9 和 12 个字符时切换字号', () => {
  const { data, type } = mount()
  type('1234567')
  assert.equal(data.displaySize, 'size-l')
  type('8')
  assert.equal(data.displaySize, 'size-m')
  type('90')
  assert.equal(data.displaySize, 'size-s')
})
