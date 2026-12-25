// 贴合回归探针：分段量测人体与服装宽度/深度、顶点数、预览像素变化与耗时。
const path = require('path')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUTFIT = (process.env.OUTFIT || 'longTee,cargo,tights').split(',')
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const logs = []
  page.on('console', m => { if (m.type() === 'error') logs.push(m.text().slice(0, 240)) })
  page.on('pageerror', e => logs.push('PAGEERR ' + e.message))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 240000 })
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() } catch { return false } }, null, { timeout: 90000 })
  await sleep(1200)
  await page.evaluate(async ids => { const b = window.__studio.bridge(); await b.clearOutfit(); await b.wearOutfit(ids) }, OUTFIT)
  await sleep(9000)
  const snap = async label => {
    const s = await page.evaluate(async label => {
      const w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx, stage = ctx.stage
      const mesh = stage.figure.mesh, V = new stage.orbit.object.position.constructor()
      mesh.updateMatrixWorld(true)
      const n = mesh.geometry.attributes.position.count
      let by = 0, bx = 0
      for (let i = 0; i < n; i += 8) { mesh.getVertexPosition(i, V); V.applyMatrix4(mesh.matrixWorld); bx += V.x; by += V.y }
      bx /= Math.ceil(n / 8); by /= Math.ceil(n / 8)
      // 人体实际 bbox
      let bmin = 1e9, bmax = -1e9
      for (let i = 0; i < n; i += 8) { mesh.getVertexPosition(i, V); V.applyMatrix4(mesh.matrixWorld); bmin = Math.min(bmin, V.y); bmax = Math.max(bmax, V.y) }
      const H = bmax - bmin
      const bands = [0.48, 0.58, 0.68, 0.78, 0.86]
      const human = {}
      for (const f of bands) {
        const y = bmin + f * H, row = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }
        for (let i = 0; i < n; i += 3) { mesh.getVertexPosition(i, V); V.applyMatrix4(mesh.matrixWorld); if (Math.abs(V.y - y) > H * 0.025 || Math.abs(V.x) > H * 0.26) continue; row.x0 = Math.min(row.x0, V.x); row.x1 = Math.max(row.x1, V.x); row.z0 = Math.min(row.z0, V.z); row.z1 = Math.max(row.z1, V.z) }
        human[f] = { w: +(row.x1 - row.x0).toFixed(3), d: +(row.z1 - row.z0).toFixed(3) }
      }
      const rows = []
      for (const { item, instance } of ctx.clothing.instances()) {
        let mesh = instance.group.children.find(m => m?.geometry?.attributes?.position)
        if (!mesh) continue
        const pos = mesh.geometry.attributes.position, gb = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }
        instance.group.updateMatrixWorld(true)
        const band = Object.fromEntries(bands.map(f => [f, { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, n: 0 }]))
        for (let i = 0; i < pos.count; i++) {
          V.fromArray(pos.array, i * 3).applyMatrix4(mesh.matrixWorld)
          gb.x0 = Math.min(gb.x0, V.x); gb.x1 = Math.max(gb.x1, V.x); gb.y0 = Math.min(gb.y0, V.y); gb.y1 = Math.max(gb.y1, V.y); gb.z0 = Math.min(gb.z0, V.z); gb.z1 = Math.max(gb.z1, V.z)
          for (const f of bands) { const y = bmin + f * H; if (Math.abs(V.y - y) > H * 0.025 || Math.abs(V.x) > H * 0.3) continue; const r = band[f]; r.x0 = Math.min(r.x0, V.x); r.x1 = Math.max(r.x1, V.x); r.z0 = Math.min(r.z0, V.z); r.z1 = Math.max(r.z1, V.z); r.n++ }
        }
        const bandsOut = {}; for (const f of bands) { const r = band[f]; if (r.n) bandsOut[f] = { w: +(r.x1 - r.x0).toFixed(3), d: +(r.z1 - r.z0).toFixed(3), n: r.n } }
        const d = typeof ctx.clothing.diagnostics === 'function' ? ctx.clothing.diagnostics(item.id) : null
        rows.push({ id: item.id, type: item.type, preset: item.preset, vis: item.visible, verts: pos.count, bboxW: +(gb.x1 - gb.x0).toFixed(3), bboxD: +(gb.z1 - gb.z0).toFixed(3), bands: bandsOut, diag: d ? Object.keys(d).slice(0, 12) : null })
      }
      // 第一人称内层面板快照（低分辨率）
      const url = ctx.stage.renderer.domElement.toDataURL('image/jpeg', 0.5)
      return { label, H: +H.toFixed(3), human, rows, px: url.length }
    }, label)
    console.log('OUT', JSON.stringify(s))
  }
  await snap('initial')
  for (const [label, ctl] of [['build+2.2', { id: 'body.27', value: 2.2 }], ['build-2.2', { id: 'body.27', value: -2.2 }], ['default', { id: 'body.27', value: 0 }], ['height+0.6', { id: 'body.28', value: 0.6 }]]) {
    const t0 = Date.now()
    await page.evaluate(async c => { const b = window.__studio.bridge(); await b.setControls([c]) }, ctl)
    await sleep(8000)
    await snap(label + ` (${Date.now() - t0}ms)`)
  }
  console.log('LOGS', JSON.stringify(logs))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
