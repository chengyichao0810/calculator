// node tools/preview.cjs [输出文件]，生成独立的浏览器演示页，运行时无网络请求。
const fs = require('node:fs')
const { join, resolve } = require('node:path')
const { stripTypeScriptTypes } = require('node:module')
const read = path => fs.readFileSync(join(__dirname, '../miniprogram', path), 'utf8')
const engine = stripTypeScriptTypes(read('utils/calculator.ts')).replace(/^export /gm, '')
const page = read('pages/index/index.ts')
const adapted = page.replace(/import\s*\{[^}]+\}\s*from\s*['"]\.\.\/\.\.\/utils\/calculator['"]/, '')
if (adapted === page) throw Error('请检查页面导入语句')
const component = stripTypeScriptTypes(adapted)
const css = read('pages/index/index.wxss').replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\bpage\s*\{/, '.frame {').replace('100vh', 'var(--height)')
  .replace(/([.\d]+)rpx/g, 'calc($1 * var(--rpx))')

// 浏览器中适配组件、临时缓存、弹窗和 WXML 视图。计算与页面业务方法均来自原项目。
function bootstrap() {
  const el = sel => document.querySelector(sel)
  const cache = new Map()
  const wx = {
    getStorageSync(k) { return cache.get(k) },
    setStorageSync(k,v) { cache.set(k, structuredClone(v)) },
    removeStorageSync(k) { cache.delete(k) },
    showModal({ title, content, success }) {
      const dlg = el('dialog')
      el('dialog h2').textContent = title
      el('dialog p').textContent = content
      dlg.returnValue = 'cancel'
      dlg.onclose = () => success({ confirm: dlg.returnValue === 'ok' })
      dlg.showModal()
    },
  }
  const add = (parent, cls, text, action) => {
    const button = document.createElement('button')
    button.className = cls
    button.textContent = text
    button.onclick = action
    parent.append(button)
    return button
  }
  const event = dataset => ({ currentTarget: { dataset } })
  function Component(options) {
    const page = {
      data: options.data, ...options.methods,
      setData(patch) { Object.assign(this.data,patch); render() },
    }
    const data = page.data
    function render() {
      el('.history-toggle').textContent = data.showHistory ? '返回' : '历史'
      el('.history').hidden = !data.showHistory
      el('.screen').hidden = data.showHistory
      el('.expression').textContent = data.expression
      el('.display').textContent = data.display
      el('.display').className = 'display ' + data.displaySize + (data.isError ? ' error' : '')
      const list = el('.history-list')
      list.replaceChildren()
      el('.history-clear').hidden = !data.history.length
      if (!data.history.length) {
        const empty = document.createElement('div')
        empty.className = 'history-empty'
        empty.textContent = '暂无历史记录'
        list.append(empty)
      }
      data.history.forEach((item,index) => {
        const row = add(list, 'history-item', '', () => page.useHistory(event({index})))
        for (const field of ['expression','result']) {
          const line = document.createElement('div')
          line.className = 'history-' + field
          line.textContent = item[field]
          row.append(line)
        }
      })
    }
    for (const { key, type, label } of data.keys) {
      const button = add(el('.keypad'), 'key ' + type, label, () => page.onKeyTap(event({key})))
      button.dataset.key = key
    }
    el('.history-toggle').onclick = () => page.toggleHistory()
    el('.history-clear').onclick = () => page.clearHistory()
    document.addEventListener('keydown', e => {
      if (el('dialog').open || e.ctrlKey || e.altKey || e.metaKey) return
      const key = ({'*':'×','/':'÷','-':'−', Enter:'=', Backspace:'back', Escape:'C', c:'C'})[e.key] || e.key
      const button = [...document.querySelectorAll('.key')].find(b => b.dataset.key === key)
      if (button) { e.preventDefault(); button.click() }
    })
    options.lifetimes.attached.call(page)
    render()
  }
  // SOURCE
}

const output = resolve(process.argv[2] || 'preview.html')
if (!/\.html$/i.test(output)) throw Error('输出应为 .html 文件')
const script = '(' + bootstrap.toString().replace('// SOURCE', () => engine + '\n' + component) + ')()'
const html = `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>微信简易计算器 · 离线仿真</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#e6edf6;font:16px Arial,'Microsoft YaHei','Segoe UI Symbol',sans-serif;color:#1f2329}
main{width:min(100vw,390px);--rpx:calc(min(100vw,390px) / 750);--height:calc(1334 * var(--rpx))}
.device{overflow:hidden;background:#f5f6f8;border-radius:18px;box-shadow:0 10px 42px #1422461a}
header{text-align:center;font-weight:bold;font-size:17px;line-height:44px}
button{display:block;background:none;border:none;cursor:pointer;padding:0;margin:0;color:inherit;font:inherit}
button:active{opacity:.6}
[hidden]{display:none!important}
.history-list{overflow:auto}.history-item,.history-clear{width:100%}
aside{font-size:12px;line-height:20px;text-align:center;color:#44546c;padding:12px 4px}
dialog{border:0;border-radius:15px;text-align:center;width:250px;font-size:15px}
dialog::backdrop{background:#10213c66}dialog h2{font-size:16px}form{display:flex;justify-content:space-around;border-top:1px solid #eee}
form button{padding:12px 24px 0}form button:last-child{color:#185ad7}
@media(max-width:400px){.device{border-radius:0}}
${css}
</style>
<main><div class="device"><header>计算器</header>
<div class="frame"><div class="calculator">
<div class="toolbar"><button class="history-toggle"></button></div>
<div class="history"><div class="history-list"></div><button class="history-clear">清空历史</button></div>
<div class="screen" aria-live="polite"><div class="expression"></div><div class="display"></div></div>
<div class="keypad"></div></div></div></div>
<aside>微信小程序界面仿真 · 支持键盘或点击<br>仅供离线演示，刷新后清空本次历史</aside></main>
<dialog><h2></h2><p></p><form method="dialog"><button value="cancel">取消</button><button value="ok">确定</button></form></dialog>
<script>${script}</script></html>`
fs.writeFileSync(output, html)
console.log(output)
