const { test } = require('node:test')
const assert = require('node:assert/strict')
const c = require('../miniprogram/utils/calculator.ts')

test('空输入时的退格、百分号与等号无副作用', () => {
  const empty = c.createState()
  for (const key of ['back', '%', '=']) assert.deepEqual(c.pressKey(empty, key), { state: empty })
})

test('负零、符号翻转与小数点退格', () => {
  let s = c.toggleSign(c.createState())
  assert.equal(c.inputDigit(s, '8').current, '-8')
  assert.equal(c.toggleSign(s).current, '0')
  s = c.inputDot(s)
  assert.equal(s.current, '-0.')
  assert.equal(c.backspace(s).current, '')
})

test('科学计数法不可逐位修改，输入新数字可替换', () => {
  const state = c.backspace(c.inputOperator(c.fromHistory({ expression: '1 ÷ 10000000 =', result: '1e-7' }), '+'))
  assert.equal(c.backspace(state), state)
  assert.equal(c.inputDigit(state, '3').current, '3')
  assert.equal(c.inputDot(state).current, '0.')
  // 超过 20 位小数时不再 toFixed，核对相对误差，避免直接比较二进制浮点数。
  assert.ok(Math.abs(c.divideBy100(1e-20) - 1e-22) / 1e-22 <= Number.EPSILON)
})

test('按运算符前删除尾部小数点，输出保留有效小数', () => {
  const state = c.inputOperator(c.inputDot(c.inputDigit(c.createState(), '8')), '+')
  assert.deepEqual(state.tokens, ['8', '+'])
  assert.equal(c.formatNumber('-12345.60'), '-12,345.60')
  assert.equal(c.getExpression(state), '8 +')
})

// 独立参照：只处理三数两运算符，按两种括号结构直接计算，不调用被测的拆分逻辑。
test('穷举 2,000 组三数算式，与直接加括号的参照值比较', () => {
  const ops = {
    '+': (a, b) => a + b, '−': (a, b) => a - b,
    '×': (a, b) => a * b, '÷': (a, b) => a / b,
  }
  const values = [1, 2, 3, 4, 5]
  let count = 0
  for (const a of values) for (const b of values) for (const d of values) {
    for (const left of Object.keys(ops)) for (const right of Object.keys(ops)) {
      const rightFirst = '+−'.includes(left) && '×÷'.includes(right)
      const expected = rightFirst
        ? ops[left](a, ops[right](b, d))
        : ops[right](ops[left](a, b), d)
      const tokens = [String(a), left, String(b), right, String(d)]
      const actual = c.evaluate(tokens)
      assert.ok(Math.abs(actual - expected) <= 1e-12, tokens.join(' '))
      count++
    }
  }
  assert.equal(count, 2000)
})
