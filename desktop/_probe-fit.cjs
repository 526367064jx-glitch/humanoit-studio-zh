// 服装贴合/随身材变化实态探针：量测体型变化前后人体与各服装层的包围盒、顶点数与活动状态。
const path = require('path')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUTFIT = (process.env.OUTFIT || 'casual-jk-light').split(',')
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
  await sleep(1500)
  // 空闲渲染计数 + 渲染器信息
  const idle = await page.evaluate(async () => {
    const w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx, r = ctx.stage.renderer
    let n = 0, orig = r.render.bind(r); r.render = (...a) => { n++; return orig(...a) }
    await new Promise(res => setTimeout(res, 4000))
    r.render = orig
    return { renders4s: n, calls: r.info.render.calls, tris: r.info.render.triangles, dpr: w.devicePixelRatio, pr: r.getPixelRatio(), size: [r.domElement.width, r.domElement.height], shadowAuto: r.shadowMap.autoUpdate, shadowNeeds: r.shadowMap.needsUpdate }
  })
  console.log('IDLE', JSON.stringify(idle))
  // 穿一套含丝袜、上衣、裙子、鞋的搭配
  const wornCall = await page.evaluate(async ids => {
    const b = window.__studio.bridge()
    const cleared = await b.clearOutfit()
    const clearedSummary = { layers: cleared.layers?.length, presets: cleared.presets?.length, keys: Object.keys(cleared) }
    const r = await b.wearOutfit(ids)
    return { clearedSummary, r }
  }, OUTFIT)
  console.log('CLEARED', JSON.stringify(wornCall.clearedSummary))
  const worn = wornCall.r
  console.log('WORN', JSON.stringify({ version: worn.version, layers: (worn.layers || []).map(l => ({ id: l.id, type: l.type, name: l.name, preset: l.preset, visible: l.visible })), presets: worn.presets?.length }))
  const snap = async label => {
    const s = await page.evaluate(async label => {
      const w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx, stage = ctx.stage
      const body = stage.figure.mesh
      const V = new (w.__humanoitCtx.stage.orbit.object.position.constructor)()
      // 人体（蒙皮后）包围盒与分段宽度
      const bb = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }
      const n = body.geometry.attributes.position.count
      // 仅在少量顶点上求蒙皮位置（每 8 个取 1），足以得到截面
      const bands = {}
      for (let i = 0; i < n; i += 6) {
        body.getVertexPosition(i, V); V.applyMatrix4(body.matrixWorld)
        bb.x0 = Math.min(bb.x0, V.x); bb.x1 = Math.max(bb.x1, V.x); bb.y0 = Math.min(bb.y0, V.y); bb.y1 = Math.max(bb.y1, V.y); bb.z0 = Math.min(bb.z0, V.z); bb.z1 = Math.max(bb.z1, V.z)
        const k = Math.round(V.y * 10) / 10
        const b = bands[k] || (bands[k] = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, n: 0 })
        b.x0 = Math.min(b.x0, V.x); b.x1 = Math.max(b.x1, V.x); b.z0 = Math.min(b.z0, V.z); b.z1 = Math.max(b.z1, V.z); b.n++
      }
      const idx = ctx.clothing.instances()
      const rows = []
      for (const { item, instance } of idx) {
        const mesh = instance.group.children[0], pos = mesh?.geometry?.attributes?.position
        if (!pos) { rows.push({ id: item.id, type: item.type, name: item.name, noPos: true }); continue }
        instance.group.updateMatrixWorld(true)
        // 取 garment 顶点世界 bbox（每 4 个点）
        const gb = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, n: pos.count }
        for (let i = 0; i < pos.count; i += 4) { V.fromArray(pos.array, i * 3).applyMatrix4(mesh.matrixWorld); gb.x0 = Math.min(gb.x0, V.x); gb.x1 = Math.max(gb.x1, V.x); gb.y0 = Math.min(gb.y0, V.y); gb.y1 = Math.max(gb.y1, V.y) }
        const diag = typeof ctx.clothing.diagnostics === 'function' ? ctx.clothing.diagnostics(item.id) : null
        rows.push({ id: item.id, type: item.type, name: item.name, region: item.region, verts: pos.count, x0: +gb.x0.toFixed(3), x1: +gb.x1.toFixed(3), y0: +gb.y0.toFixed(3), y1: +gb.y1.toFixed(3), width: +(gb.x1 - gb.x0).toFixed(3), active: !!instance.active, pulling: !!instance.pulling, restStatus: ctx.clothing.restStatus(item.id), diag: diag && { strain: +(diag.strain || 0).toFixed(3), damage: diag.damage } })
      }
      return { label, bodyN: n, body: { x0: +bb.x0.toFixed(3), x1: +bb.x1.toFixed(3), y0: +bb.y0.toFixed(3), y1: +bb.y1.toFixed(3), z0: +bb.z0.toFixed(3), z1: +bb.z1.toFixed(3) }, bands, rows, tab: ctx.tab, pending: !!ctx.pending, motion: { active: ctx.motion.active, dynamic: ctx.motion.dynamic } }
    }, label)
    console.log('SNAP', label, JSON.stringify(s))
    return s
  }
  await sleep(12000)
  const a = await snap('initial')
  // 体型拉胖 +30（body.27）
  const cur = await page.evaluate(() => { const b = window.__studio.bridge(); const c = b.controls(['body.27', 'body.29', 'body.28', 'body.0']); return c })
  console.log('CURRENT controls', cur)
  await page.evaluate(async () => { const b = window.__studio.bridge(); await b.setControls([{ id: 'body.27', value: 2.2 }]) })
  await sleep(15000)
  const b = await snap('build2.2')
  // 恢复偏瘦再改身高
  await page.evaluate(async () => { const b = window.__studio.bridge(); await b.setControls([{ id: 'body.27', value: -2.0 }, { id: 'body.0', value: 200 }]) })
  await sleep(18000)
  const c = await snap('build-2.0_height200')
  console.log('LOGS', logs.slice(0, 20))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
