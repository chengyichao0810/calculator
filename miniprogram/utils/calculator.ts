/**
 * 计算器核心逻辑
 *
 * 这里只有与界面无关的纯函数：输入旧状态，返回新状态。
 * 页面（pages/index/index.ts）只负责把按键事件交给这些函数，再把结果显示出来。
 */

/** 四种运算符（使用显示用的符号 − × ÷，负数里的负号仍是普通的 '-'） */
export type Operator = '+' | '−' | '×' | '÷'

const OPERATORS: string[] = ['+', '−', '×', '÷']

/** 一个数最多输入 15 位数字（JS 数字能精确表示的大约位数） */
const MAX_DIGITS = 15

/** 计算器状态 */
export interface CalcState {
  /** 已经输入完成的数字和运算符，数字与运算符交替，如 ['1', '+', '2', '×'] */
  tokens: string[]
  /** 正在输入的数字，'' 表示还没开始输入 */
  current: string
  /**
   * current 是算出来的值（按了 = 或 %），不是手动输入的。
   * 这时再按数字或小数点会替换它，而不是接在后面；退格也不能删它。
   */
  evaluated: boolean
  /** 出错信息（如除以 0），'' 表示没有出错 */
  error: string
  /** 上一次按 = 时的算式，用于在结果上方显示 */
  lastExpression: string
}

/** 一条历史记录 */
export interface HistoryItem {
  expression: string
  result: string
}

export function createState(): CalcState {
  return { tokens: [], current: '', evaluated: false, error: '', lastExpression: '' }
}

/** 用一条历史结果作为当前值（之后可以接着运算） */
export function fromHistory(item: HistoryItem): CalcState {
  return { ...createState(), current: item.result, evaluated: true, lastExpression: item.expression }
}

export function isOperator(token: string): token is Operator {
  return OPERATORS.indexOf(token) !== -1
}

// ==================== 计算部分 ====================

/**
 * 浮点误差说明：计算机用二进制存小数，0.1、0.2 都存不精确，
 * 所以 JS 中 0.1 + 0.2 = 0.30000000000000004。
 * 修正思路：加、减、乘的结果小数位数是可以确定的，按这个位数四舍五入即可。
 */

/** 一个数的小数位数，如 0.25 → 2，1.5e-7 → 8 */
function decimalPlaces(n: number): number {
  const [mantissa, exponent] = String(n).split('e')
  const fraction = mantissa.split('.')[1] || ''
  return Math.max(0, fraction.length - (exponent ? Number(exponent) : 0))
}

/**
 * 按指定小数位数四舍五入。
 * 部分旧版 JS 引擎的 toFixed 只接受 0~20，超过 20 位时不取整，交给最后的 fixPrecision 处理。
 */
function roundTo(n: number, places: number): number {
  return places > 20 ? n : Number(n.toFixed(places))
}

/** 最终结果保留 15 位有效数字，去掉除法等产生的尾部误差 */
export function fixPrecision(n: number): number {
  return Number(n.toPrecision(15))
}

/** 计算 a op b */
function applyOperator(a: number, op: Operator, b: number): number {
  const da = decimalPlaces(a)
  const db = decimalPlaces(b)
  switch (op) {
    case '+':
      return roundTo(a + b, Math.max(da, db)) // 0.1 + 0.2：最多 1 位小数
    case '−':
      return roundTo(a - b, Math.max(da, db))
    case '×':
      return roundTo(a * b, da + db) // 0.1 × 0.2：最多 2 位小数
    case '÷':
      if (b === 0) throw new Error('除数不能为 0')
      return a / b // 除法结果可能无限循环，不在中间步骤取整
  }
}

/** 百分比：除以 100 等于小数点左移两位 */
export function divideBy100(n: number): number {
  return roundTo(n / 100, decimalPlaces(n) + 2)
}

/**
 * 按「先乘除、后加减」计算算式。
 * tokens 是数字与运算符交替的数组，如 ['1', '+', '2', '×', '3']
 *
 * 第一遍：从左到右只算 × 和 ÷，把结果合并回去  → 数字 [1, 6]，运算符 ['+']
 * 第二遍：从左到右算剩下的 + 和 −              → 7
 */
export function evaluate(tokens: string[]): number {
  // 第一遍：处理乘除
  const numbers: number[] = [Number(tokens[0])]
  const ops: Operator[] = []
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i] as Operator
    const n = Number(tokens[i + 1])
    if (op === '×' || op === '÷') {
      const left = numbers.pop() as number
      numbers.push(applyOperator(left, op, n))
    } else {
      ops.push(op)
      numbers.push(n)
    }
  }

  // 第二遍：处理加减
  let result = numbers[0]
  for (let i = 0; i < ops.length; i++) {
    result = applyOperator(result, ops[i], numbers[i + 1])
  }

  if (!isFinite(result)) throw new Error('结果超出范围')
  return fixPrecision(result)
}

/**
 * 数字转字符串。
 * 超过 15 位的整数 JS 已经无法精确表示，改用科学计数法，如 9.999999998e+19，
 * 避免显示出一串看似精确、末尾却不对的数字。
 */
function numberToString(n: number): string {
  return Math.abs(n) >= 1e15 ? n.toExponential() : String(n)
}

/** 去掉末尾多余的小数点，如 '5.' → '5' */
function normalize(numStr: string): string {
  return numStr.endsWith('.') ? numStr.slice(0, -1) : numStr
}

/** 统计数字位数（不算负号和小数点） */
function digitCount(numStr: string): number {
  return numStr.replace(/[-.]/g, '').length
}

// ==================== 按键处理 ====================
// 每个函数都不修改传入的 state，而是返回一个新的 state。

/** 出错后按任意键先回到初始状态 */
function recover(state: CalcState): CalcState {
  return state.error ? createState() : state
}

/** 科学计数法形式的数（如 1e+30）不能逐位编辑，只能整体替换 */
function isEditable(numStr: string): boolean {
  return numStr.indexOf('e') === -1
}

/** 数字键 0-9 */
export function inputDigit(state: CalcState, digit: string): CalcState {
  const s = recover(state)
  // 刚算完结果、或当前是科学计数法时，输入新数字表示开始新的计算
  let current = s.evaluated || !isEditable(s.current) ? '' : s.current
  if (digitCount(current) >= MAX_DIGITS) return s

  if (current === '0') current = digit
  else if (current === '-0') current = '-' + digit
  else current += digit

  return { ...s, current, evaluated: false, lastExpression: '' }
}

/** 小数点 */
export function inputDot(state: CalcState): CalcState {
  const s = recover(state)
  let current = s.evaluated || !isEditable(s.current) ? '' : s.current
  if (current.indexOf('.') !== -1) return s // 已经有小数点

  if (current === '') current = '0.'
  else if (current === '-') current = '-0.'
  else current += '.'

  return { ...s, current, evaluated: false, lastExpression: '' }
}

/** 运算符 + − × ÷ */
export function inputOperator(state: CalcState, op: Operator): CalcState {
  if (state.error) return state
  const tokens = state.tokens.slice()

  if (state.current === '') {
    if (tokens.length === 0) {
      tokens.push('0', op) // 什么都没输入就按运算符，视为 0
    } else {
      tokens[tokens.length - 1] = op // 连续按运算符，替换上一个
    }
  } else {
    tokens.push(normalize(state.current), op)
  }

  return { ...state, tokens, current: '', evaluated: false, lastExpression: '' }
}

/** 正负号 ± */
export function toggleSign(state: CalcState): CalcState {
  if (state.error) return state
  const cur = state.current === '' ? '0' : state.current
  const current = cur.startsWith('-') ? cur.slice(1) : '-' + cur
  return { ...state, current, lastExpression: '' }
}

/** 百分号 %：当前数字除以 100 */
export function percent(state: CalcState): CalcState {
  if (state.error || state.current === '') return state
  const value = divideBy100(Number(normalize(state.current)))
  return { ...state, current: numberToString(value), evaluated: true, lastExpression: '' }
}

/** 退格 ⌫：删除最后一位 */
export function backspace(state: CalcState): CalcState {
  if (state.error) return createState()
  // 计算结果不能逐位删除（科学计数法更是不能删）
  if (state.evaluated || !isEditable(state.current)) return state

  if (state.current !== '') {
    let current = state.current.slice(0, -1)
    if (current === '-' || current === '-0') current = ''
    return { ...state, current }
  }

  // 正在输入的数字为空：删掉上一个运算符，并把前一个数字拿回来继续编辑
  if (state.tokens.length > 0) {
    const tokens = state.tokens.slice()
    tokens.pop() // 运算符
    const current = tokens.pop() as string // 数字
    return { ...state, tokens, current }
  }
  return state
}

/** 清零 C */
export function clear(): CalcState {
  return createState()
}

/** 等号 =，返回新状态；计算成功时同时返回一条历史记录 */
export function equals(state: CalcState): { state: CalcState; history?: HistoryItem } {
  if (state.error || state.tokens.length === 0) return { state }

  const exprTokens = state.tokens.slice()
  if (state.current !== '') {
    exprTokens.push(normalize(state.current))
  } else if (isOperator(exprTokens[exprTokens.length - 1])) {
    exprTokens.pop() // 末尾是运算符（如 "5 +"），忽略它
  }

  const expression = formatExpression(exprTokens) + ' ='
  try {
    const result = numberToString(evaluate(exprTokens))
    return {
      state: { ...createState(), current: result, evaluated: true, lastExpression: expression },
      history: { expression, result },
    }
  } catch (e) {
    return { state: { ...createState(), error: (e as Error).message, lastExpression: expression } }
  }
}

// ==================== 显示格式 ====================

/** 给整数部分加千位分隔符，如 '-1234567.89' → '-1,234,567.89' */
export function formatNumber(numStr: string): string {
  if (numStr.indexOf('e') !== -1) return numStr // 科学计数法原样显示
  const negative = numStr.startsWith('-')
  const body = negative ? numStr.slice(1) : numStr
  const dot = body.indexOf('.')
  const intPart = dot === -1 ? body : body.slice(0, dot)
  const decPart = dot === -1 ? '' : body.slice(dot)
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return (negative ? '-' : '') + withCommas + decPart
}

/** 把 tokens 转成显示用的算式，如 ['1', '+', '-2'] → '1 + (-2)' */
export function formatExpression(tokens: string[]): string {
  return tokens
    .map((t) => {
      if (isOperator(t)) return t
      const n = formatNumber(t)
      return t.startsWith('-') ? `(${n})` : n
    })
    .join(' ')
}

/** 主显示区：正在输入的数字；还没输入时显示上一个数字或 0 */
export function getDisplay(state: CalcState): string {
  if (state.error) return state.error
  if (state.current !== '') return formatNumber(state.current)
  if (state.tokens.length > 0) return formatNumber(state.tokens[state.tokens.length - 2])
  return '0'
}

/** 算式区（主显示区上方的小字） */
export function getExpression(state: CalcState): string {
  if (state.tokens.length > 0) return formatExpression(state.tokens)
  return state.lastExpression
}

// ==================== 按键入口 ====================

/**
 * 按下一个键，返回新状态。
 * key 的取值见按键的 data-key：'0'~'9'、'.'、'±'、'%'、'back'、'C'、'=' 或四种运算符。
 * 页面只负责把点击事件转成 key 传进来。
 */
export function pressKey(state: CalcState, key: string): { state: CalcState; history?: HistoryItem } {
  if (/^[0-9]$/.test(key)) return { state: inputDigit(state, key) }
  if (isOperator(key)) return { state: inputOperator(state, key) }
  switch (key) {
    case '.':
      return { state: inputDot(state) }
    case '±':
      return { state: toggleSign(state) }
    case '%':
      return { state: percent(state) }
    case 'back':
      return { state: backspace(state) }
    case 'C':
      return { state: clear() }
    case '=':
      return equals(state)
    default:
      return { state }
  }
}
