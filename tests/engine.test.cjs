const { test } = require('node:test')
const assert = require('node:assert/strict')
const calc = require('../miniprogram/utils/calculator.ts')

// ⌫ 是报告中的显示符号，组件实际发送的键值为 back。
function press(sequence, state = calc.createState()) {
  let result = { state }
  for (const key of sequence) {
    result = calc.pressKey(result.state, key === '⌫' ? 'back' : key)
  }
  return result
}

const examples = [
  ['进入页面', '', '0'],
  ['先乘后加', '18+3×4.5=', '31.5'],
  ['先除后减', '9−8÷4=', '7'],
  ['同级运算从左到右', '24÷3×2=', '16'],
  ['负数参与运算', '2+±3=', '-1'],
  ['小数相加', '0.1+0.2=', '0.3'],
  ['小数相减', '0.3−0.1=', '0.2'],
  ['小数相乘', '0.1×0.2=', '0.02'],
  ['中间除法保留精度', '1÷3×3=', '1'],
  ['首位小数点补零', '.5+.5=', '1'],
  ['忽略重复小数点', '3..2', '3.2'],
  ['输入前导零', '0009', '9'],
  ['连续按运算符替换前一个', '6+×2=', '12'],
  ['默认左操作数为零', '−3=', '-3'],
  ['等号忽略尾部运算符', '5+=', '5'],
  ['百分号只作用于当前操作数', '200+10%=', '200.1'],
  ['负百分数', '2.5±%', '-0.025'],
  ['退格修改当前数字', '12⌫3', '13'],
  ['退格撤销运算符再修改', '12+⌫⌫4', '14'],
  ['清零后重新输入', '23+4C8', '8'],
  ['输入上限与千位分隔', '1234567890123456', '123,456,789,012,345'],
  ['大整数使用科学计数法', '999999999999999+1=', '1e+15'],
  ['结果接运算符继续计算', '5+2=×3=', '21'],
  ['结果接数字开启新算式', '5+2=4', '4'],
  ['结果接小数点开启新算式', '5+2=.4', '0.4'],
  ['除零提示', '8÷0=', '除数不能为 0'],
  ['错误后数字重新输入', '8÷0=7', '7'],
  ['错误后退格复位', '8÷0=⌫', '0'],
]
for (const [name, keys, expected] of examples) {
  test(name, () => assert.equal(calc.getDisplay(press(keys).state), expected))
}

test('成功时历史保留格式化算式和未加分隔符的结果', () => {
  const { state, history } = press('1250+±2=')
  assert.deepEqual(history, { expression: '1,250 + (-2) =', result: '1248' })
  assert.equal(calc.getExpression(state), history.expression)
  assert.equal(calc.getDisplay(state), '1,248')
  assert.equal(press('÷2=', calc.fromHistory(history)).state.current, '624')
})

test('除零保留算式，不生成历史', () => {
  const result = press('8÷0=')
  assert.equal(result.history, undefined)
  assert.equal(calc.getExpression(result.state), '8 ÷ 0 =')
  assert.equal(calc.pressKey(result.state, '+').state, result.state)
})

test('连续等号、未知键和退格都不重复提交结果', () => {
  const { state } = press('3+4=')
  for (const key of ['=', '?', 'back']) {
    assert.deepEqual(calc.pressKey(state, key), { state })
  }
})

test('按键不改变传入的状态及原数组', () => {
  const { state } = press('45+')
  Object.freeze(state.tokens)
  Object.freeze(state)
  assert.deepEqual(press('×', state).state.tokens, ['45', '×'])
  assert.deepEqual(press('⌫', state).state.tokens, [])
  assert.equal(press('3=', state).state.current, '48')
  assert.deepEqual(state.tokens, ['45', '+'])
})

test('非有限值被识别为溢出', () => {
  assert.throws(() => calc.evaluate(['1e308', '×', '10']), /结果超出范围/)
})
