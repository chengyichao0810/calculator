// index.ts 计算器页面：只负责接收按键、调用 utils/calculator.ts、刷新显示
import {
  CalcState,
  HistoryItem,
  createState,
  fromHistory,
  pressKey,
  getDisplay,
  getExpression,
} from '../../utils/calculator'

/** 按键类型，对应 wxss 中的样式：功能键 / 运算符 / 数字 / 等号 */
type KeyType = 'func' | 'op' | 'num' | 'equal'

interface Key {
  key: string
  label: string
  type: KeyType
}

/** 键盘布局，从左到右、从上到下，每行 4 个 */
const KEYS: Key[] = [
  { key: 'C', label: 'C', type: 'func' },
  { key: 'back', label: '⌫', type: 'func' },
  { key: '%', label: '%', type: 'func' },
  { key: '÷', label: '÷', type: 'op' },
  { key: '7', label: '7', type: 'num' },
  { key: '8', label: '8', type: 'num' },
  { key: '9', label: '9', type: 'num' },
  { key: '×', label: '×', type: 'op' },
  { key: '4', label: '4', type: 'num' },
  { key: '5', label: '5', type: 'num' },
  { key: '6', label: '6', type: 'num' },
  { key: '−', label: '−', type: 'op' },
  { key: '1', label: '1', type: 'num' },
  { key: '2', label: '2', type: 'num' },
  { key: '3', label: '3', type: 'num' },
  { key: '+', label: '+', type: 'op' },
  { key: '±', label: '±', type: 'num' },
  { key: '0', label: '0', type: 'num' },
  { key: '.', label: '.', type: 'num' },
  { key: '=', label: '=', type: 'equal' },
]

/** 历史记录保存在本地缓存里的键名，以及最多保存的条数 */
const HISTORY_STORAGE_KEY = 'calcHistory'
const MAX_HISTORY = 20

/** 按数字长度选字号，避免长数字超出屏幕 */
function getDisplaySize(text: string): string {
  if (text.length > 12) return 'size-s'
  if (text.length > 9) return 'size-m'
  return 'size-l'
}

Component({
  data: {
    keys: KEYS,
    calc: createState(),
    display: '0',
    displaySize: 'size-l',
    expression: '',
    isError: false,
    history: [] as HistoryItem[],
    showHistory: false,
  },

  lifetimes: {
    attached() {
      // 读取上次保存的历史记录
      const saved = wx.getStorageSync(HISTORY_STORAGE_KEY)
      if (Array.isArray(saved)) this.setData({ history: saved as HistoryItem[] })
    },
  },

  methods: {
    /** 所有按键的点击事件 */
    onKeyTap(e: WechatMiniprogram.TouchEvent) {
      const key = e.currentTarget.dataset.key as string
      const result = pressKey(this.data.calc, key)
      if (result.history) this.addHistory(result.history)
      this.render(result.state)
    },

    /** 保存新状态，并刷新显示区 */
    render(calc: CalcState) {
      const display = getDisplay(calc)
      this.setData({
        calc,
        display,
        displaySize: getDisplaySize(display),
        expression: getExpression(calc),
        isError: calc.error !== '',
      })
    },

    /** 新记录放在最前面，超过上限时删掉最旧的 */
    addHistory(item: HistoryItem) {
      const history = [item, ...this.data.history].slice(0, MAX_HISTORY)
      this.setData({ history })
      wx.setStorageSync(HISTORY_STORAGE_KEY, history)
    },

    toggleHistory() {
      this.setData({ showHistory: !this.data.showHistory })
    },

    /** 点击某条历史记录：把它的结果作为当前值，回到计算界面 */
    useHistory(e: WechatMiniprogram.TouchEvent) {
      const index = e.currentTarget.dataset.index as number
      const item = this.data.history[index]
      if (!item) return
      this.setData({ showHistory: false })
      this.render(fromHistory(item))
    },

    clearHistory() {
      wx.showModal({
        title: '提示',
        content: '确定清空所有历史记录吗？',
        success: (res) => {
          if (!res.confirm) return
          this.setData({ history: [] })
          wx.removeStorageSync(HISTORY_STORAGE_KEY)
        },
      })
    },
  },
})
