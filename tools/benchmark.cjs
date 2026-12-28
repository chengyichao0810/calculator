// 只测已分词的 evaluate，不含输入、页面渲染、网络或存储。
const { evaluate } = require('../miniprogram/utils/calculator.ts')
const { performance } = require('node:perf_hooks')
const { cpus } = require('node:os')
const assert = require('node:assert/strict')

const warmup = 5
const batches = 31
function measure(operands) {
  // 每增加两个操作数就在 1 后面追加一组 + 2 × 3。
  const tokens = ['1']
  for (let i = 1; i < operands; i += 2) tokens.push('+', '2', '×', '3')
  const expected = 1 + 6 * ((operands - 1) / 2)
  const repeats = Math.max(10, Math.floor(3000 / operands))
  const samples = []
  for (let round = -warmup; round < batches; round++) {
    let sum = 0
    const start = performance.now()
    for (let i = 0; i < repeats; i++) sum += evaluate(tokens)
    const us = 1000 * (performance.now() - start) / repeats
    assert.equal(sum, expected * repeats)
    if (round >= 0) samples.push(us)
  }
  const sorted = [...samples].sort((a,b) => a-b)
  const percentile = p => sorted[Math.ceil(p * batches) - 1]
  return { operands, expected, repeats, median: percentile(0.5), p95: percentile(0.95), samples }
}

console.log(JSON.stringify({
  date: new Date().toISOString(), node: process.version, cpu: cpus()[0].model,
  platform: process.platform, arch: process.arch, unit: 'us/evaluation, batch mean',
  warmup, batches, rows: [3, 11, 51, 101, 501].map(measure)
}, null, 2))
