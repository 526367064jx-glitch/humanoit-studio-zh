// 抽样分析 USC 发丝文件：数量、点数分布、包围盒、长度等
import { openSalonZip, parseUscStrands } from '../desktop/salon-zip.mjs'
const zip = openSalonZip()
const names = [...zip.entries.keys()].filter(k => /^hairstyles\/strands\d+\.data$/.test(k)).sort()
console.log('strand entries', names.length)
const sample = process.argv.slice(2)
for (const nm of (sample.length ? sample : ['hairstyles/strands00001.data', 'hairstyles/strands00002.data'])) {
  const t0 = Date.now()
  const buf = zip.read(nm)
  const d = parseUscStrands(buf)
  const ms = d.strands.map(s => s.m)
  const lens = d.strands.map(s => {
    let L = 0; const p = s.pts
    for (let j = 3; j < p.length; j += 3) L += Math.hypot(p[j] - p[j - 3], p[j + 1] - p[j - 2], p[j + 2] - p[j - 1])
    return L
  }).sort((a, b) => a - b)
  const avg = lens.reduce((a, b) => a + b, 0) / lens.length
  console.log('\n##', nm, 'bytes', buf.length, 'n', d.n, 'strands', d.strands.length, 'consumed', d.consumed, 'ms', Date.now() - t0)
  console.log(' points: min', Math.min(...ms), 'max', Math.max(...ms), 'avg', (ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(1))
  console.log(' bbox', d.bbox)
  console.log(' length: p10', lens[Math.floor(lens.length * .1)].toFixed(3), 'median', lens[Math.floor(lens.length * .5)].toFixed(3), 'p90', lens[Math.floor(lens.length * .9)].toFixed(3), 'max', lens[lens.length - 1].toFixed(3))
  console.log(' first strand pts:', Array.from(d.strands[0].pts.slice(0, 9)).map(v => v.toFixed(3)).join(', '))
  console.log(' first strand tail:', Array.from(d.strands[0].pts.slice(-6)).map(v => v.toFixed(3)).join(', '))
}
// head model
const obj = zip.read('hairstyles/head_model.obj').toString('utf8')
const vs = obj.split(/\r?\n/).filter(l => l.startsWith('v ')).map(l => l.slice(2).trim().split(/\s+/).map(Number))
let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]
for (const v of vs) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], v[i]); mx[i] = Math.max(mx[i], v[i]) }
console.log('\nhead_model.obj verts', vs.length, 'faces', obj.split(/\r?\n/).filter(l => l.startsWith('f ')).length, 'min', mn, 'max', mx)
console.log(' first verts', vs.slice(0, 3))
zip.close()
