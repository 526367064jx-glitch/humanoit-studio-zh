// 把人偶工坊官方免费发型库（USC-HairSalon 343 款发丝数据，desktop/.cache/hairstyles.zip）
// 离线烘焙成软件内置的「真实发型库」：public/salon/index.json + hair/<id>.bin + head.bin。
//
// 用法：
//   node desktop/salon-build.mjs --probe 20        只抽样统计，不写文件
//   node desktop/salon-build.mjs                   全量烘焙（已存在的 .bin 自动跳过，--force 重做）
//
// 存储格式（小端）：
//   hair/<id>.bin : 'USCH' u16 version=1 u16 P u32 count f32 bbox[6] (minX,minY,minZ,maxX,maxY,maxZ)
//                   + count*P*3 个 uint8（按 bbox 归一化量化，0=min 255=max）
//   head.bin      : 'USH1' u32 nVerts u32 nTris f32 positions[nV*3] f32 normals[nV*3] u16 indices[nT*3]
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {openSalonZip, parseUscStrands, SALON_ZIP_DEFAULT} from './salon-zip.mjs'

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const OUT = path.join(ROOT, 'public', 'salon')
const P = 32            // 每根发丝的采样点数
const KEEP = 6000       // 每款参与实时预览的发丝数（原数据通常 10000 根）
const args = process.argv.slice(2)
const PROBE = args.includes('--probe') ? Number(args[args.indexOf('--probe') + 1] || 0) : 0
const FORCE = args.includes('--force')

function quantile(sorted, q) {
  if (!sorted.length) return 0
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * q)))
  return sorted[i]
}

function analyze(parsed) {
  const lengths = []
  const curls = []
  let sumLen = 0, sumCurl = 0, used = 0
  for (const s of parsed.strands) {
    const m = s.m, p = s.pts
    if (m < 2) continue
    let len = 0
    const dirs = []
    for (let i = 1; i < m; i++) {
      const dx = p[i * 3] - p[(i - 1) * 3], dy = p[i * 3 + 1] - p[(i - 1) * 3 + 1], dz = p[i * 3 + 2] - p[(i - 1) * 3 + 2]
      const d = Math.hypot(dx, dy, dz)
      if (d < 1e-9) continue
      len += d
      dirs.push([dx / d, dy / d, dz / d])
    }
    if (len < 1e-4 || dirs.length < 2) continue
    let turn = 0
    for (let i = 1; i < dirs.length; i++) {
      const a = dirs[i - 1], b = dirs[i]
      const c = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))
      turn += Math.acos(c)
    }
    const curl = turn / len
    lengths.push(len); curls.push(curl)
    sumLen += len; sumCurl += curl; used++
  }
  lengths.sort((a, b) => a - b); curls.sort((a, b) => a - b)
  return {
    used,
    lenMean: sumLen / used, lenP10: quantile(lengths, .1), lenMedian: quantile(lengths, .5), lenP90: quantile(lengths, .9), lenMax: lengths[lengths.length - 1],
    curlMean: sumCurl / used, curlP10: quantile(curls, .1), curlMedian: quantile(curls, .5), curlP90: quantile(curls, .9),
    turns: sumCurl / used / (2 * Math.PI) * (sumLen / used),
  }
}

function resample(src, m, out, n) {
  const last = m - 1
  for (let j = 0; j < n; j++) {
    const t = last * j / (n - 1)
    const i0 = Math.min(last - 1, Math.floor(t)), f = t - i0, i1 = i0 + 1
    out[j * 3] = src[i0 * 3] + (src[i1 * 3] - src[i0 * 3]) * f
    out[j * 3 + 1] = src[i0 * 3 + 1] + (src[i1 * 3 + 1] - src[i0 * 3 + 1]) * f
    out[j * 3 + 2] = src[i0 * 3 + 2] + (src[i1 * 3 + 2] - src[i0 * 3 + 2]) * f
  }
}

function packHair(parsed, keep = KEEP, points = P) {
  const strands = parsed.strands
  const n = strands.length
  const k = Math.min(keep, n)
  const sampled = new Float32Array(k * points * 3)
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
  const tmp = new Float32Array(points * 3)
  for (let i = 0; i < k; i++) {
    // 均匀抽稀，保持发丝在头皮上的空间分布
    const s = strands[k === n ? i : Math.floor((i + 0.5) * n / k)]
    resample(s.pts, s.m, tmp, points)
    sampled.set(tmp, i * points * 3)
    for (let j = 0; j < points * 3; j += 3) {
      const x = tmp[j], y = tmp[j + 1], z = tmp[j + 2]
      if (x < minX) minX = x; if (x > maxX) maxX = x
      if (y < minY) minY = y; if (y > maxY) maxY = y
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z
    }
  }
  const ex = 1e-5
  minX -= ex; minY -= ex; minZ -= ex; maxX += ex; maxY += ex; maxZ += ex
  const sx = 255 / (maxX - minX), sy = 255 / (maxY - minY), sz = 255 / (maxZ - minZ)
  const q = Buffer.alloc(k * points * 3)
  for (let i = 0; i < k; i++) {
    const base = i * points * 3
    for (let j = 0; j < points; j++) {
      const o = base + j * 3
      q[o] = Math.round((sampled[o] - minX) * sx)
      q[o + 1] = Math.round((sampled[o + 1] - minY) * sy)
      q[o + 2] = Math.round((sampled[o + 2] - minZ) * sz)
    }
  }
  const head = Buffer.alloc(36)
  head.write('USCH', 0, 'ascii')
  head.writeUInt16LE(1, 4); head.writeUInt16LE(points, 6); head.writeUInt32LE(k, 8)
  head.writeFloatLE(minX, 12); head.writeFloatLE(minY, 16); head.writeFloatLE(minZ, 20)
  head.writeFloatLE(maxX, 24); head.writeFloatLE(maxY, 28); head.writeFloatLE(maxZ, 32)
  return {buf: Buffer.concat([head, q]), bbox: [minX, minY, minZ, maxX, maxY, maxZ], count: k, points}
}

function buildHead(text) {
  const vs = [], tris = []
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('v ')) {
      const p = line.trim().split(/\s+/); vs.push(+p[1], +p[2], +p[3])
    } else if (line.startsWith('f ')) {
      const p = line.trim().split(/\s+/).slice(1).map(s => parseInt(s, 10) - 1)
      for (let i = 1; i < p.length - 1; i++) tris.push(p[0], p[i], p[i + 1])
    }
  }
  const nV = vs.length / 3
  const pos = new Float32Array(vs)
  const nor = new Float32Array(nV * 3)
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t] * 3, b = tris[t + 1] * 3, c = tris[t + 2] * 3
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    for (const k of [a, b, c]) { nor[k] += nx; nor[k + 1] += ny; nor[k + 2] += nz }
  }
  for (let i = 0; i < nV; i++) {
    const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1
    nor[i * 3] /= l; nor[i * 3 + 1] /= l; nor[i * 3 + 2] /= l
  }
  const head = Buffer.alloc(12)
  head.write('USH1', 0, 'ascii'); head.writeUInt32LE(nV, 4); head.writeUInt32LE(tris.length / 3, 8)
  const idx = Buffer.alloc(tris.length * 2)
  tris.forEach((v, i) => idx.writeUInt16LE(v, i * 2))
  return {buf: Buffer.concat([head, Buffer.from(pos.buffer), Buffer.from(nor.buffer), idx]), nV, nT: tris.length / 3}
}

const z = openSalonZip(SALON_ZIP_DEFAULT)
const names = [...z.entries.keys()].filter(n => /^hairstyles\/strands\d+\.data$/.test(n)).sort()
console.log('发型文件数:', names.length, ' zip:', SALON_ZIP_DEFAULT)

if (PROBE) {
  const step = Math.max(1, Math.floor(names.length / PROBE))
  for (let i = 0; i < names.length; i += step) {
    const id = Number(names[i].match(/strands(\d+)\.data/)[1])
    const t0 = Date.now()
    const parsed = parseUscStrands(z.read(names[i]))
    const a = analyze(parsed)
    console.log(`#${id} n=${parsed.n} len(cm) mean=${(a.lenMean * 100).toFixed(1)} med=${(a.lenMedian * 100).toFixed(1)} p90=${(a.lenP90 * 100).toFixed(1)} | curl(rad/m) mean=${a.curlMean.toFixed(2)} med=${a.curlMedian.toFixed(2)} p90=${a.curlP90.toFixed(2)} | ms=${Date.now() - t0}`)
  }
  z.close()
  process.exit(0)
}

fs.mkdirSync(path.join(OUT, 'hair'), {recursive: true})
const headInfo = buildHead(z.read('hairstyles/head_model.obj').toString('utf8'))
fs.writeFileSync(path.join(OUT, 'head.bin'), headInfo.buf)
console.log(`head.bin: ${headInfo.nV} 顶点 / ${headInfo.nT} 三角面 / ${headInfo.buf.length} 字节`)

const CACHE = path.join(ROOT, 'desktop', '.salon-cache')
fs.mkdirSync(CACHE, {recursive: true})
const styles = []
const tAll = Date.now()
for (let i = 0; i < names.length; i++) {
  const id = Number(names[i].match(/strands(\d+)\.data/)[1])
  const file = `hair/${id}.bin`
  const dest = path.join(OUT, file)
  const metricsFile = path.join(CACHE, id + '.json')
  if (!FORCE && fs.existsSync(dest) && fs.existsSync(metricsFile)) {
    const saved = JSON.parse(fs.readFileSync(metricsFile, 'utf8'))
    styles.push(saved)
    continue
  }
  const parsed = parseUscStrands(z.read(names[i]))
  const a = analyze(parsed)
  const packed = packHair(parsed)
  fs.writeFileSync(dest, packed.buf)
  const row = {
    id, file, strands: packed.count, points: packed.points, sourceStrands: parsed.n,
    lenMean: +a.lenMean.toFixed(4), lenP10: +a.lenP10.toFixed(4), lenMedian: +a.lenMedian.toFixed(4), lenP90: +a.lenP90.toFixed(4), lenMax: +a.lenMax.toFixed(4),
    curlMean: +a.curlMean.toFixed(3), curlMedian: +a.curlMedian.toFixed(3), curlP90: +a.curlP90.toFixed(3),
    bbox: packed.bbox.map(v => +v.toFixed(4)),
  }
  fs.writeFileSync(metricsFile, JSON.stringify(row))
  styles.push(row)
  if ((i + 1) % 10 === 0 || i === names.length - 1) {
    console.log(`[${i + 1}/${names.length}] #${id} len med ${(a.lenMedian * 100).toFixed(0)}cm curl ${a.curlMean.toFixed(1)} | ${((Date.now() - tAll) / 1000).toFixed(0)}s`)
  }
}

// —— 归类：长度 6 档 × 卷度 5 档 ——
// 卷度用逐发曲率的中位数（curlMedian，rad/m），对少数碎发产生的极端均值不敏感。
const curlOf = c => c < 7.4 ? 'straight' : c < 10.6 ? 'wavy' : c < 13.4 ? 'curly' : c < 16.6 ? 'coily' : 'afro'
const lenOf = l => l < 0.10 ? 'xs' : l < 0.20 ? 'short' : l < 0.30 ? 'medium' : l < 0.42 ? 'long' : l < 0.60 ? 'xlong' : 'xxlong'
const buckets = {}
for (const s of styles) {
  s.curlClass = curlOf(s.curlMedian)
  s.lenClass = lenOf(s.lenMedian)
  s.uid = 'usc-' + String(s.id).padStart(5, '0')
  buckets[s.lenClass + '/' + s.curlClass] = (buckets[s.lenClass + '/' + s.curlClass] || 0) + 1
}
styles.sort((a, b) => a.id - b.id)
const index = {
  format: 1,
  source: 'USC-HairSalon (hairstyles.zip) · 免费发型库 343 款',
  count: styles.length,
  points: P, strandsPerStyle: KEEP,
  head: {verts: headInfo.nV, triangles: headInfo.nT},
  classes: {
    len: {xs: '超短发', short: '短发', medium: '及肩发', long: '中长发', xlong: '长发', xxlong: '超长发'},
    curl: {straight: '直发', wavy: '微卷发', curly: '卷发', coily: '小卷发', afro: '爆炸卷'},
  },
  styles,
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index))
let bytes = 0
for (const f of fs.readdirSync(path.join(OUT, 'hair'))) if (f.endsWith('.bin')) bytes += fs.statSync(path.join(OUT, 'hair', f)).size
console.log(`完成：${styles.length} 款，hair/*.bin 合计 ${(bytes / 1048576).toFixed(1)} MB；卷度分布：`)
const cc = {}
for (const s of styles) cc[s.curlClass] = (cc[s.curlClass] || 0) + 1
console.log(cc)
console.log('长度分布:', styles.reduce((m, s) => (m[s.lenClass] = (m[s.lenClass] || 0) + 1, m), {}))
console.log('交叉分布:', buckets)
z.close()
