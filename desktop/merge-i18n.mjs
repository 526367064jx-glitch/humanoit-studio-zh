// 合并分批译稿 → src/studio-app/dict-extra.js
// 用法：node desktop/merge-i18n.mjs
// 校验每个批次的所有英文 key 都有非空中文译文（缺一不可），再生成 ES 模块。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '..')
const batchDir = path.join(here, '.qa-shots', 'i18n-batches')
const partDir = path.join(here, 'i18n-parts')
const outFile = path.join(repo, 'src', 'studio-app', 'dict-extra.js')

const missingAll = []
const weird = []
const merged = new Map()
let total = 0
for (const file of fs.readdirSync(batchDir).filter(f => /^batch-\d+\.json$/.test(f)).sort()) {
  const n = file.match(/\d+/)[0]
  const wanted = JSON.parse(fs.readFileSync(path.join(batchDir, file), 'utf8'))
  const partFile = path.join(partDir, `part-${n}.json`)
  if (!fs.existsSync(partFile)) { missingAll.push(...wanted.map(s => `part-${n} 整份缺失: ${s}`)); continue }
  const part = JSON.parse(fs.readFileSync(partFile, 'utf8'))
  for (const src of wanted) {
    total++
    const dst = part[src]
    if (typeof dst !== 'string' || !dst.trim()) { missingAll.push(src); continue }
    if (merged.has(src) && merged.get(src) !== dst) weird.push(`重复且不一致: ${src} → ${merged.get(src)} / ${dst}`)
    merged.set(src, dst)
  }
}

if (missingAll.length) {
  console.error(`缺失 ${missingAll.length} 条：`)
  for (const s of missingAll) console.error('  - ' + s)
  process.exit(1)
}

const lines = []
for (const key of [...merged.keys()].sort((a, b) => a.localeCompare(b))) {
  // 词典 key 统一小写、压缩空白；保留原文大小写不影响查找
  lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(merged.get(key))},`)
}
const header = [
  '// 由 desktop/merge-i18n.mjs 从 desktop/i18n-parts/part-*.json 自动生成（勿手改）。',
  '// 覆盖编辑器各二级/三级面板：服装配饰、美妆眼妆、手部足部测量、牙科图表、绑定控制名、动态物理、动画烘焙等。',
  'export const ZH_EXTRA = {',
  ...lines,
  '}',
  '',
].join('\n')
fs.writeFileSync(outFile, header, 'utf8')
console.log(`已生成 ${path.relative(repo, outFile)}：${merged.size} 条（应覆盖 ${total} 条）`)
if (weird.length) console.log('提示：\n' + weird.join('\n'))
const emptyChinese = [...merged.entries()].filter(([, v]) => !/[\u3400-\u9fff]/.test(v))
if (emptyChinese.length) console.log(`注意：${emptyChinese.length} 条译文不含中文（可能是纯符号/专名）：` + JSON.stringify(emptyChinese.slice(0, 20)))
