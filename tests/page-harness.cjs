// 在 Node 中运行真实页面方法。仅适配微信运行环境和 TypeScript 导入，不修改业务文件。
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { stripTypeScriptTypes } = require('node:module')
const { compileFunction } = require('node:vm')
const engine = require('../miniprogram/utils/calculator.ts')

const file = join(__dirname, '../miniprogram/pages/index/index.ts')
const source = readFileSync(file, 'utf8')
const adapted = source.replace(
  /import\s*\{([^}]+)\}\s*from\s*['"]\.\.\/\.\.\/utils\/calculator['"]/,
  'const {$1} = engine'
)
if (adapted === source) throw Error('计算模块导入方式发生变化，请更新测试适配器')
const loadPage = compileFunction(stripTypeScriptTypes(adapted), ['Component', 'wx', 'engine'], { filename: file })

function mount(storage = new Map()) {
  let definition
  let modal
  const wx = {
    getStorageSync(key) { return structuredClone(storage.get(key)) },
    setStorageSync(key, value) { storage.set(key, structuredClone(value)) },
    removeStorageSync(key) { storage.delete(key) },
    showModal(options) { modal = options },
  }
  loadPage(component => { definition = component }, wx, engine)
  const page = {
    data: structuredClone(definition.data),
    setData(patch) { Object.assign(this.data, patch) },
    ...definition.methods,
  }
  definition.lifetimes.attached.call(page)
  const event = dataset => ({ currentTarget: { dataset } })
  return {
    page, storage, data: page.data,
    type(keys) {
      for (const key of keys) page.onKeyTap(event({ key: key === '⌫' ? 'back' : key }))
    },
    select(index) { page.useHistory(event({ index })) },
    get modal() { return modal },
    answer(confirm) {
      if (!modal) throw Error('没有等待确认的对话框')
      modal.success({ confirm, cancel: !confirm })
      modal = undefined
    },
  }
}

module.exports = { mount }
