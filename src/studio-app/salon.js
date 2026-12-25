// 真实发型库 · USC-HairSalon 343 款（离线内嵌本机，无需联网）
//
// 数据由 desktop/salon-build.mjs 从官方免费发型包（hairstyles.zip）烘焙到 public/salon/：
//   index.json       — 343 款发型的编号、长度/卷度统计与归类（长度 6 档 × 卷度 5 档）
//   head.bin         — 配套头部模型（6918 顶点 / 13832 三角面）
//   hair/<id>.bin    — 每款 6000 根真实发丝 × 32 个采样点（8-bit 量化，约 0.56 MB）
//   thumb/<id>.jpg   — 发型缩略图（desktop/salon-thumbs.cjs 预渲染）
//
// 预览使用 three.js 实时绘制每一根发丝（LineSegments），不是贴图。
import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {HAIR_LENGTHS, CURL_TYPES} from '../data/hair-templates.js'

export const SALON_BASE = './salon/'
export const LEN_ORDER = ['xs', 'short', 'medium', 'long', 'xlong', 'xxlong']
export const CURL_ORDER = ['straight', 'wavy', 'curly', 'coily', 'afro']

/** 发色方案：根部更暗、发梢更亮，每根发丝再带 ±15% 的明暗差异。 */
export const SALON_PALETTE = [
  {key: 'black', zh: '乌黑', en: 'Black', root: '#120e0b', tip: '#3d2b20'},
  {key: 'brown', zh: '栗棕', en: 'Chestnut', root: '#2c170d', tip: '#7f4a2b'},
  {key: 'linen', zh: '亚麻', en: 'Linen', root: '#5a4026', tip: '#c09a64'},
  {key: 'wine', zh: '酒红', en: 'Wine', root: '#2c0c11', tip: '#95343b'},
  {key: 'silver', zh: '银灰', en: 'Silver', root: '#555253', tip: '#dbd6cf'},
  {key: 'platinum', zh: '铂金', en: 'Platinum', root: '#95805a', tip: '#f4e6be'}
]

const LABELS = {
  zh: {
    len: {xs: '超短发', short: '短发', medium: '及肩发', long: '中长发', xlong: '长发', xxlong: '超长发'},
    curl: {straight: '直发', wavy: '微卷发', curly: '卷发', coily: '小卷发', afro: '爆炸卷'},
    all: '全部', stats: (cm, curl, n, pts) => `中位发长 ${cm} cm · 卷度指数 ${curl} rad/m · 发丝 ${n} 根 × ${pts} 点`,
    count: (n, total) => `共 ${total} 款 · 当前 ${n} 款`, loaded: '离线数据已就绪', applyDone: '已为人偶穿上真实发丝发型：',
    saved: '发型图已保存：', failed: '发型数据加载失败：', applyNote: '', noReady: '人偶尚未就绪，请稍候…'
  },
  en: {
    len: {xs: 'Pixie', short: 'Short', medium: 'Shoulder', long: 'Mid-long', xlong: 'Long', xxlong: 'Extra long'},
    curl: {straight: 'Straight', wavy: 'Wavy', curly: 'Curly', coily: 'Coily', afro: 'Afro'},
    all: 'All', stats: (cm, curl, n, pts) => `Median length ${cm} cm · Curl index ${curl} rad/m · ${n} strands × ${pts} points`,
    count: (n, total) => `${total} styles · showing ${n}`, loaded: 'Offline data ready', applyDone: 'Real-strand hairstyle worn: ',
    saved: 'Style image saved: ', failed: 'Failed to load hair data: ', applyNote: '', noReady: 'The figure is not ready yet…'
  }
}

export function labelsFor(lang) { return LABELS[lang === 'en' ? 'en' : 'zh'] }

export function styleLabel(style, lang = 'zh') {
  const l = labelsFor(lang)
  return `${l.len[style.lenClass] || style.lenClass} · ${l.curl[style.curlClass] || style.curlClass}`
}

export function styleTitle(style, lang = 'zh') {
  return `${styleLabel(style, lang)}  #${String(style.id).padStart(3, '0')}`
}

/** 把真实发型的长度/卷度映射到工作台 8×5 发型矩阵里最接近的一格（近似款）。 */
export function approximateTemplate(style) {
  // 实际中位发长 8–68 cm 线性映射到矩阵的 length 滑块刻度（35=超短 … 175=及腰）
  const cm = Math.max(0, style.lenMedian) * 100
  const slider = 35 + Math.min(1, Math.max(0, (cm - 8) / (68 - 8))) * (175 - 35)
  const row = HAIR_LENGTHS.reduce((best, r) => Math.abs(r.length - slider) < Math.abs(best.length - slider) ? r : best, HAIR_LENGTHS[0])
  const c = style.curlMedian
  const curlId = c < 7.4 ? 'straight' : c < 10.6 ? 'micro' : c < 13.4 ? 'wave' : c < 16.6 ? 'curly' : 'afro'
  const col = CURL_TYPES.find(x => x.id === curlId) || CURL_TYPES[0]
  return {id: `mx-${row.id}-${col.id}`, name: `${row.label}·${col.name}`, row: row.id, col: col.id, rowLabel: row.label, colLabel: col.name}
}

/** 工作台 8×5 发型矩阵每格对应的“真实发丝发型”目标：长度档 + 目标中位发长（米）。 */
const MATRIX_LEN_TARGET = {
  crop: { li: 0, len: 0.12 }, short: { li: 1, len: 0.18 }, ear: { li: 2, len: 0.24 }, jaw: { li: 2, len: 0.30 },
  shoulder: { li: 3, len: 0.40 }, past: { li: 4, len: 0.52 }, chest: { li: 4, len: 0.64 }, waist: { li: 5, len: 0.82 }
}
const MATRIX_CURL_TARGET = { straight: 0, micro: 1, wave: 2, curly: 3, afro: 4 }

/**
 * 为右栏 8×5 发型矩阵的 40 格各挑一款最接近的真实发丝发型（USC-HairSalon）。
 * 代价 = 长度档差 + 卷度档差 + 目标中位发长差；已用过的款式加一点惩罚，避免 40 格重复。
 * @returns {Record<string, number>} `${rowId}|${colId}` → 真实发型 id
 */
export function pickMatrixSalonStyles(index, rows, cols) {
  const out = {}
  if (!index?.styles?.length || !rows?.length || !cols?.length) return out
  const used = new Set()
  for (const row of rows) for (const col of cols) {
    const rt = MATRIX_LEN_TARGET[row.id] || { li: 2, len: 0.3 }
    const ct = MATRIX_CURL_TARGET[col.id] ?? 2
    let best = null, bestCost = Infinity
    for (const s of index.styles) {
      const li = LEN_ORDER.indexOf(s.lenClass), ci = CURL_ORDER.indexOf(s.curlClass)
      if (li < 0 || ci < 0) continue
      let cost = Math.abs(li - rt.li) * 1.5 + Math.abs(ci - ct) * 1.8 + Math.abs((s.lenMedian || 0) - rt.len) * 1.6
      if (used.has(s.id)) cost += 0.9
      if (cost < bestCost - 1e-9) { bestCost = cost; best = s }
    }
    if (best) { used.add(best.id); out[`${row.id}|${col.id}`] = best.id }
  }
  return out
}

// ───────────────────────── 数据加载 ─────────────────────────
let indexPromise = null
export function loadSalonIndex(base = SALON_BASE) {
  if (!indexPromise) {
    indexPromise = fetch(base + 'index.json').then(res => {
      if (!res.ok) throw new Error('index.json HTTP ' + res.status)
      return res.json()
    }).then(index => {
      if (!index || !Array.isArray(index.styles)) throw new Error('bad salon index')
      return index
    })
  }
  return indexPromise
}

/** 解码 hair/<id>.bin：'USCH' 头 + uint8 量化坐标 → Float32Array 顶点 + Uint32 索引。 */
export function decodeHair(buffer) {
  const dv = new DataView(buffer)
  if (dv.getUint8(0) !== 0x55 || dv.getUint8(1) !== 0x53 || dv.getUint8(2) !== 0x43 || dv.getUint8(3) !== 0x48) throw new Error('bad USCH header')
  const points = dv.getUint16(6, true), count = dv.getUint32(8, true)
  const bbox = []
  for (let i = 0; i < 6; i++) bbox.push(dv.getFloat32(12 + i * 4, true))
  const q = new Uint8Array(buffer, 36, count * points * 3)
  const positions = new Float32Array(count * points * 3)
  const sx = (bbox[3] - bbox[0]) / 255, sy = (bbox[4] - bbox[1]) / 255, sz = (bbox[5] - bbox[2]) / 255
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < points; j++) {
      const o = (i * points + j) * 3
      positions[o] = bbox[0] + q[o] * sx
      positions[o + 1] = bbox[1] + q[o + 1] * sy
      positions[o + 2] = bbox[2] + q[o + 2] * sz
    }
  }
  const segments = points - 1
  const index = new Uint32Array(count * segments * 2)
  let k = 0
  for (let i = 0; i < count; i++) {
    const base = i * points
    for (let j = 0; j < segments; j++) { index[k++] = base + j; index[k++] = base + j + 1 }
  }
  return {count, points, bbox, positions, index, bytes: buffer.byteLength || dv.byteLength}
}

const hairCache = new Map()
export async function loadHair(style, base = SALON_BASE, cacheSize = 6) {
  const key = style.id
  if (hairCache.has(key)) { const hit = hairCache.get(key); hairCache.delete(key); hairCache.set(key, hit); return hit }
  // 带查询串：部分下载器扩展会把裸 .bin 请求截成 204（IDM 等），加 ?v= 可绕过且不影响我们自己服务器的静态路由
  const res = await fetch(base + style.file + '?v=1')
  if (!res.ok) throw new Error(`${style.file} HTTP ${res.status}`)
  const data = decodeHair(await res.arrayBuffer())
  hairCache.set(key, data)
  while (hairCache.size > cacheSize) hairCache.delete(hairCache.keys().next().value)
  return data
}

let headPromise = null
export function loadHead(base = SALON_BASE) {
  if (!headPromise) {
    headPromise = fetch(base + 'head.bin?v=1').then(res => {
      if (!res.ok) throw new Error('head.bin HTTP ' + res.status)
      return res.arrayBuffer()
    }).then(buf => {
      const dv = new DataView(buf)
      const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3))
      if (magic !== 'USH1') throw new Error('bad USH1 header')
      const nV = dv.getUint32(4, true), nT = dv.getUint32(8, true)
      let off = 12
      const positions = new Float32Array(buf, off, nV * 3); off += nV * 12
      const normals = new Float32Array(buf, off, nV * 3); off += nV * 12
      const indices = new Uint16Array(buf, off, nT * 3)
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      g.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
      g.setIndex(new THREE.BufferAttribute(indices, 1))
      g.computeBoundingSphere()
      return g
    }).catch(err => { headPromise = null; throw err })
  }
  return headPromise
}

// ───────────────────────── 三维发丝预览 ─────────────────────────
export class SalonView {
  constructor(canvas, {interactive = true, pixelRatio, background = null} = {}) {
    this.canvas = canvas
    this.interactive = interactive
    this.paletteKey = 'black'
    this.hairData = null
    this.hairMesh = null
    this.baseTarget = new THREE.Vector3(0, 1.6, 0)
    this.baseDistance = 1.8
    this.azimuth = 0.42
    this.elevation = 0.035
    this.destroyed = false

    const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'})
    renderer.setPixelRatio(pixelRatio ?? (interactive ? Math.min(window.devicePixelRatio || 1, 2) : 1))
    if (background != null) { renderer.setClearColor(background, 1); this.background = background } else renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    this.renderer = renderer

    const scene = new THREE.Scene()
    this.scene = scene
    const camera = new THREE.PerspectiveCamera(26, 1, 0.03, 20)
    this.camera = camera

    scene.add(new THREE.HemisphereLight(0xfff2e2, 0x2a1e15, 1.35))
    const key = new THREE.DirectionalLight(0xfff4e6, 2.5); key.position.set(1.4, 2.2, 2.6); scene.add(key)
    const fill = new THREE.DirectionalLight(0xffd9b8, 0.75); fill.position.set(-2.2, 1.4, 1.4); scene.add(fill)
    const rim = new THREE.DirectionalLight(0xbfd6ff, 1.05); rim.position.set(-0.6, 2.0, -2.4); scene.add(rim)

    this.material = new THREE.LineBasicMaterial({vertexColors: true, transparent: true, opacity: 0.86, depthWrite: false})
    this.scene.add(new THREE.Group())

    if (interactive) {
      const controls = new OrbitControls(camera, canvas)
      controls.enableDamping = false
      controls.enablePan = false
      controls.rotateSpeed = 0.8
      controls.zoomSpeed = 0.85
      controls.minDistance = 0.35
      controls.maxDistance = 6
      controls.target.copy(this.baseTarget)
      controls.addEventListener('change', () => this.render())
      this.controls = controls
      canvas.addEventListener('dblclick', () => this.resetView())
    }

    // 头部模型
    loadHead().then(geo => {
      if (this.destroyed) { geo.dispose(); return }
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: 0xe8c7b0, roughness: 0.55, metalness: 0.0}))
      mesh.frustumCulled = false
      scene.add(mesh)
      this.headMesh = mesh
      this.render()
    }).catch(err => { this.headError = String(err?.message || err) })
  }

  resize(force = false) {
    const canvas = this.canvas
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return false
    const dpr = this.renderer.getPixelRatio()
    const pw = Math.floor(w * dpr), ph = Math.floor(h * dpr)
    if (force || canvas.width !== pw || canvas.height !== ph) this.renderer.setSize(w, h, false)
    const aspect = pw / ph
    if (this.camera.aspect !== aspect) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix() }
    return true
  }

  frameHair(hair) {
    const b = hair.bbox
    const cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, cz = (b[2] + b[5]) / 2
    const w = b[3] - b[0], h = b[4] - b[1], d = b[5] - b[2]
    const vfov = THREE.MathUtils.degToRad(this.camera.fov)
    const tan = Math.tan(vfov / 2), aspect = this.camera.aspect || 1
    const dist = Math.max(h / 2 / tan, w / 2 / (tan * aspect)) * 1.16 + d * 0.32
    this.baseTarget.set(cx * 0.55, cy, cz * 0.3)
    this.baseDistance = Math.max(0.4, dist)
    this.resetView()
  }

  resetView() {
    const tgt = this.baseTarget, d = this.baseDistance
    const ce = Math.cos(this.elevation), se = Math.sin(this.elevation)
    this.camera.position.set(
      tgt.x + Math.sin(this.azimuth) * ce * d,
      tgt.y + se * d,
      tgt.z + Math.cos(this.azimuth) * ce * d
    )
    this.camera.lookAt(tgt)
    if (this.controls) { this.controls.target.copy(tgt); this.controls.update() }
    this.render()
  }

  paintColors(colors, count, points) {
    const pal = SALON_PALETTE.find(p => p.key === this.paletteKey) || SALON_PALETTE[0]
    const root = new THREE.Color(pal.root), tip = new THREE.Color(pal.tip)
    for (let i = 0; i < count; i++) {
      const r = Math.sin(i * 12.9898 + 4.1414) * 43758.5453
      const k = 0.82 + (r - Math.floor(r)) * 0.36
      for (let j = 0; j < points; j++) {
        const t = j / (points - 1)
        const s = t * t * (3 - 2 * t)
        const o = (i * points + j) * 3
        colors[o] = Math.min(1, (root.r + (tip.r - root.r) * s) * k)
        colors[o + 1] = Math.min(1, (root.g + (tip.g - root.g) * s) * k)
        colors[o + 2] = Math.min(1, (root.b + (tip.b - root.b) * s) * k)
      }
    }
  }

  disposeHair() {
    if (!this.hairMesh) return
    this.scene.remove(this.hairMesh)
    this.hairMesh.geometry.dispose()
    this.hairMesh = null
  }

  setHair(hair, paletteKey = this.paletteKey) {
    this.hairData = hair
    this.paletteKey = paletteKey
    this.disposeHair()
    const {count, points, positions, index} = hair
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setIndex(new THREE.BufferAttribute(index, 1))
    const colors = new Float32Array(count * points * 3)
    this.paintColors(colors, count, points)
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    const mesh = new THREE.LineSegments(geo, this.material)
    mesh.frustumCulled = false
    this.scene.add(mesh)
    this.hairMesh = mesh
    this.resize()
    this.frameHair(hair)
  }

  setColor(key) {
    this.paletteKey = key
    if (!this.hairMesh || !this.hairData) return
    const colors = this.hairMesh.geometry.getAttribute('color')
    this.paintColors(colors.array, this.hairData.count, this.hairData.points)
    colors.needsUpdate = true
    this.render()
  }

  render() {
    if (this.destroyed) return
    this.renderer.render(this.scene, this.camera)
  }

  /** 以 4:5 竖幅重新渲染一次并合成带标题的成品图（PNG dataURL）。 */
  snapshotPNG(title, subtitle, footer) {
    if (!this.hairData) throw new Error('no hair selected')
    const W = 900, H = 1125
    const oldRatio = this.renderer.getPixelRatio()
    const oldW = this.canvas.width, oldH = this.canvas.height
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(W, H, false)
    this.camera.aspect = W / H
    this.camera.updateProjectionMatrix()
    this.frameHair(this.hairData)
    this.render()
    const src = this.renderer.domElement
    const c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d')
    const bg = g.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, '#241c15'); bg.addColorStop(0.55, '#17120e'); bg.addColorStop(1, '#0e0b08')
    g.fillStyle = bg; g.fillRect(0, 0, W, H)
    const rg = g.createRadialGradient(W / 2, H * 0.44, 30, W / 2, H * 0.44, 520)
    rg.addColorStop(0, 'rgba(231,180,107,0.20)'); rg.addColorStop(1, 'rgba(231,180,107,0)')
    g.fillStyle = rg; g.fillRect(0, 0, W, H)
    g.drawImage(src, 0, 0, W, H)
    const shade = g.createLinearGradient(0, H - 250, 0, H)
    shade.addColorStop(0, 'rgba(10,8,6,0)'); shade.addColorStop(1, 'rgba(10,8,6,0.92)')
    g.fillStyle = shade; g.fillRect(0, H - 250, W, 250)
    g.textBaseline = 'alphabetic'
    g.fillStyle = '#f7e8d2'; g.font = '600 36px "Microsoft YaHei UI","Microsoft YaHei","PingFang SC",sans-serif'
    g.fillText(title, 48, H - 96)
    g.fillStyle = '#e7b46b'; g.font = '500 22px "Microsoft YaHei UI","Microsoft YaHei","PingFang SC",sans-serif'
    g.fillText(subtitle, 48, H - 54)
    g.fillStyle = '#a8967e'; g.font = '18px "Microsoft YaHei UI","Microsoft YaHei","PingFang SC",sans-serif'
    g.fillText(footer, 48, H - 24)
    g.fillStyle = 'rgba(231,180,107,0.85)'; g.font = '600 20px "Microsoft YaHei UI","Microsoft YaHei",sans-serif'
    g.fillText('人偶工坊 · 真实发型库', 48, 52)
    g.fillStyle = 'rgba(168,150,126,0.9)'; g.font = '16px "Segoe UI",sans-serif'
    g.fillText('USC-HairSalon 343 · offline', 48, 78)
    const data = c.toDataURL('image/png')
    // 还原实时画布
    this.renderer.setPixelRatio(oldRatio)
    this.renderer.setSize(oldW / oldRatio, oldH / oldRatio, false)
    this.resize(true)
    this.frameHair(this.hairData)
    return data
  }

  dispose() {
    this.destroyed = true
    this.disposeHair()
    try { this.controls?.dispose() } catch {}
    this.renderer.dispose()
  }
}

// ───────────────────────── 发型库界面控制器 ─────────────────────────
/**
 * @param {{t:(k:string)=>string, getLang:()=>string, toast:(m:string,k?:string)=>void,
 *          onApply:(tpl:object)=>Promise<object|void>, onSave:(base64:string,name:string)=>string}} opts
 */
export function initSalon(opts) {
  const {t, getLang, toast, onApply, onApplyReal, onSave} = opts
  const $ = sel => document.querySelector(sel)
  const dialog = $('#salon-dialog')
  const canvas = $('#salon-canvas')
  const grid = $('#salon-grid')
  const lenChips = $('#salon-len-chips')
  const curlChips = $('#salon-curl-chips')
  const countEl = $('#salon-count')
  const nameEl = $('#salon-name')
  const statsEl = $('#salon-stats')
  const loadingEl = $('#salon-loading')
  const errorEl = $('#salon-error')
  const colorsEl = $('#salon-colors')
  const applyBtn = $('#salon-apply')
  const snapshotBtn = $('#salon-snapshot')

  const state = {
    open: false, index: null, view: null, selectedId: null, color: localStorage.getItem('humanoit.salon.color') || 'black',
    filters: {len: 'all', curl: 'all'}, cards: new Map(), pending: 0, error: null, applied: null
  }
  const L = () => labelsFor(getLang())

  function showError(msg) {
    state.error = msg || null
    if (!errorEl) return
    errorEl.hidden = !msg
    errorEl.textContent = msg || ''
  }

  function ensureView() {
    if (state.view) return state.view
    state.view = new SalonView(canvas, {interactive: true})
    const ro = new ResizeObserver(() => {
      if (!state.open) return
      if (state.view.resize()) state.view.render()
    })
    ro.observe(canvas.parentElement)
    state.view._ro = ro
    return state.view
  }

  function paintColorsUI() {
    if (!colorsEl) return
    colorsEl.innerHTML = ''
    const lang = getLang()
    for (const pal of SALON_PALETTE) {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'salon-color' + (pal.key === state.color ? ' on' : '')
      b.dataset.color = pal.key; b.title = lang === 'en' ? pal.en : pal.zh
      b.setAttribute('aria-label', lang === 'en' ? pal.en : pal.zh)
      b.setAttribute('aria-pressed', pal.key === state.color ? 'true' : 'false')
      b.style.setProperty('--sw', pal.tip)
      b.addEventListener('click', () => setColor(pal.key))
      colorsEl.append(b)
    }
  }

  function setColor(key) {
    state.color = key
    localStorage.setItem('humanoit.salon.color', key)
    for (const el of colorsEl.querySelectorAll('.salon-color')) {
      const on = el.dataset.color === key
      el.classList.toggle('on', on); el.setAttribute('aria-pressed', on ? 'true' : 'false')
    }
    state.view?.setColor(key)
  }

  function filtered() {
    if (!state.index) return []
    return state.index.styles.filter(s =>
      (state.filters.len === 'all' || s.lenClass === state.filters.len) &&
      (state.filters.curl === 'all' || s.curlClass === state.filters.curl))
  }

  function buildChips(host, kind, order, labelOf, counts) {
    host.innerHTML = ''
    const all = [{value: 'all', label: L().all, count: state.index.styles.length}]
      .concat(order.map(v => ({value: v, label: labelOf[v], count: counts[v] || 0})))
    for (const item of all) {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'salon-chip' + (state.filters[kind] === item.value ? ' on' : '')
      b.dataset[kind] = item.value
      b.textContent = `${item.label} ${item.count}`
      b.setAttribute('aria-pressed', state.filters[kind] === item.value ? 'true' : 'false')
      b.addEventListener('click', () => {
        state.filters[kind] = item.value
        for (const el of host.querySelectorAll('.salon-chip')) {
          const on = el.dataset[kind] === item.value
          el.classList.toggle('on', on); el.setAttribute('aria-pressed', on ? 'true' : 'false')
        }
        renderGrid()
      })
      host.append(b)
    }
  }

  function buildFilters() {
    if (!state.index) return
    const lenCounts = {}, curlCounts = {}
    for (const s of state.index.styles) { lenCounts[s.lenClass] = (lenCounts[s.lenClass] || 0) + 1; curlCounts[s.curlClass] = (curlCounts[s.curlClass] || 0) + 1 }
    buildChips(lenChips, 'len', LEN_ORDER, L().len, lenCounts)
    buildChips(curlChips, 'curl', CURL_ORDER, L().curl, curlCounts)
    // 修正：dataset 属性名是 len/curl，与 state.filters 对应
  }

  function renderGrid() {
    if (!state.index) return
    const list = filtered()
    const frag = document.createDocumentFragment()
    state.cards = new Map()
    for (const s of list) {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'salon-card' + (s.id === state.selectedId ? ' selected' : '')
      b.dataset.id = String(s.id); b.setAttribute('role', 'option')
      b.setAttribute('aria-selected', s.id === state.selectedId ? 'true' : 'false')
      b.title = `${styleLabel(s, getLang())}  #${String(s.id).padStart(3, '0')}`
      const id3 = String(s.id).padStart(3, '0')
      b.innerHTML = `<span class="salon-card-img"><img loading="lazy" decoding="async" src="./salon/thumb/${s.id}.jpg" alt=""></span><span class="salon-card-name">${styleLabel(s, getLang())}</span><span class="salon-card-id">#${id3}</span>`
      b.addEventListener('click', () => { select(s.id) })
      b.addEventListener('dblclick', () => { select(s.id).then(() => applyCurrent()) })
      state.cards.set(s.id, b)
      frag.append(b)
    }
    grid.replaceChildren(frag)
    grid.scrollTop = 0
    countEl.textContent = L().count(list.length, state.index.styles.length)
  }

  function markSelected() {
    for (const [id, el] of state.cards) {
      const on = id === state.selectedId
      el.classList.toggle('selected', on); el.setAttribute('aria-selected', on ? 'true' : 'false')
    }
  }

  function updateInfo(style) {
    if (!style) { nameEl.textContent = '—'; statsEl.textContent = ''; return }
    const cm = (style.lenMedian * 100).toFixed(1)
    nameEl.textContent = styleTitle(style, getLang())
    statsEl.textContent = L().stats(cm, style.curlMedian.toFixed(1), style.strands, style.points)
    dialog.dataset.styleId = String(style.id)
  }

  async function select(id) {
    if (!state.index) return
    const style = state.index.styles.find(s => s.id === Number(id))
    if (!style) return null
    state.selectedId = style.id
    localStorage.setItem('humanoit.salon.last', String(style.id))
    markSelected()
    updateInfo(style)
    showError(null)
    if (loadingEl) loadingEl.hidden = false
    dialog.dataset.loading = '1'
    const token = ++state.pending
    try {
      const hair = await loadHair(style, SALON_BASE)
      if (token !== state.pending) return style
      ensureView()
      state.view.resize()
      state.view.setHair(hair, state.color)
      state.view.render()
      loadingEl && (loadingEl.hidden = true)
      dialog.dataset.loading = '0'
      return style
    } catch (err) {
      if (token === state.pending) {
        dialog.dataset.loading = '0'
        loadingEl && (loadingEl.hidden = true)
        showError(L().failed + String(err?.message || err))
        loadingEl && (loadingEl.textContent = t('salonLoading'))
      }
      throw err
    }
  }

  async function open(id) {
    try {
      if (!state.index) {
        state.index = await loadSalonIndex(SALON_BASE)
        buildFilters()
        paintColorsUI()
      }
      if (!dialog.open) dialog.showModal()
      state.open = true
      ensureView()
      state.view.resize()
      renderGrid()
      const want = id != null ? Number(id) : Number(localStorage.getItem('humanoit.salon.last')) || state.index.styles[0].id
      await select(want < 0 ? state.index.styles[0].id : want)
      return true
    } catch (err) {
      showError(String(err?.message || err))
      toast(String(err?.message || err), 'error')
      return false
    }
  }

  function close() {
    if (dialog.open) dialog.close()
  }

  dialog.addEventListener('close', () => { state.open = false })
  $('#salon-close')?.addEventListener('click', close)
  dialog.addEventListener('click', e => { if (e.target === dialog) close() })
  dialog.addEventListener('cancel', e => { e.preventDefault(); close() })

  async function applyCurrent() {
    if (!state.index || state.selectedId == null) return null
    const style = state.index.styles.find(s => s.id === state.selectedId)
    if (!style) return null
    const tpl = approximateTemplate(style)
    try {
      applyBtn.disabled = true
      if (typeof onApplyReal === 'function') {
        // 把选中的真实发丝发型直接穿到人偶身上（编辑器原生发丝渲染）。
        await onApplyReal(style, tpl, state.color)
        state.applied = {styleId: style.id, real: true}
        toast(`${L().applyDone}${styleTitle(style, getLang())}`)
      } else {
        await onApply(tpl)
        state.applied = {styleId: style.id, template: tpl}
        toast(`${L().applyDone}${tpl.name}${L().applyNote}`)
      }
      close()
      return tpl
    } catch (err) {
      toast(String(err?.message || err), 'error')
      return null
    } finally { applyBtn.disabled = false }
  }

  async function snapshot() {
    const style = state.index?.styles.find(s => s.id === state.selectedId)
    if (!style || !state.view) return null
    try {
      snapshotBtn.disabled = true
      const d = new Date(), p = n => String(n).padStart(2, '0')
      const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
      const title = styleTitle(style, 'zh')
      const subtitle = `中位发长 ${(style.lenMedian * 100).toFixed(1)} cm · 卷度指数 ${style.curlMedian.toFixed(1)} rad/m · ${style.strands} 根发丝`
      const footer = `三庭五眼 · 人偶工坊本地离线发型库 · 编号 #${String(style.id).padStart(3, '0')}`
      const dataUrl = state.view.snapshotPNG(title, subtitle, footer)
      const base64 = dataUrl.split(',')[1]
      const name = `人偶工坊-真实发型-${String(style.id).padStart(3, '0')}-${stamp}.png`
      const mode = onSave(base64, name)
      toast(`${L().saved}${name}` + (mode === 'host' ? '' : ''))
      return name
    } catch (err) {
      toast(t('salonSaveFailed') + String(err?.message || err), 'error')
      return null
    } finally { snapshotBtn.disabled = false }
  }

  applyBtn?.addEventListener('click', applyCurrent)
  snapshotBtn?.addEventListener('click', snapshot)

  function relocalize() {
    if (!state.index) return
    state.filters = {len: 'all', curl: 'all'}
    buildFilters(); paintColorsUI(); renderGrid()
    updateInfo(state.index.styles.find(s => s.id === state.selectedId))
  }

  return {
    open, close, select, applyCurrent, snapshot, relocalize, setColor,
    get state() { return state },
    setFilter(kind, value) {
      if (kind !== 'len' && kind !== 'curl') return
      state.filters[kind] = value
      const host = kind === 'len' ? lenChips : curlChips
      for (const el of host.querySelectorAll('.salon-chip')) {
        const on = el.dataset[kind] === value
        el.classList.toggle('on', on); el.setAttribute('aria-pressed', on ? 'true' : 'false')
      }
      renderGrid()
    },
    filteredIds() { return filtered().map(s => s.id) }
  }
}

/** 供缩略图批处理页面使用：把一款发型渲染到给定 canvas 并返回 JPEG dataURL。 */
export async function renderSalonThumbnail(view, style, color = 'black') {
  const hair = await loadHair(style, SALON_BASE, 3)
  view.setHair(hair, color)
  view.render()
  return view.canvas.toDataURL('image/jpeg', 0.84)
}
