// 用真实按键路径展示二进制浮点和已提交结果的精度边界。
const calc = require('../miniprogram/utils/calculator.ts')
const inputs = ['0.1+0.2=', '1÷3×3=', '1÷3=×3=', '999999999999999+0.01−999999999999999=', '200+10%=']
for (const keys of inputs) {
  let s = calc.createState()
  for (const key of keys) s = calc.pressKey(s, key).state
  console.log(keys, '→', calc.getDisplay(s))
}
const tiny = calc.divideBy100(1e-20)
console.log('1e-20 / 100 →', tiny, '相对误差', Math.abs(tiny - 1e-22) / 1e-22)
