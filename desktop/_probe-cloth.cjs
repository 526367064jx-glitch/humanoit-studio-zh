// 试衣动效探针：直接拖衣形变/回弹 + 整身摆动时服装惯性/归零。
const path = require('path')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUTFIT = (process.env.OUTFIT || 'longTee,tights').split(',')
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: process.env.HARDWARE ? ['--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const logs = []
  page.on('console', m => { if (m.type() === 'error' || m.text().includes('failed')) logs.push(m.text().slice(0, 260)) })
  page.on('pageerror', e => logs.push('PAGEERR ' + e.message))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 240000 })
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() } catch { return false } }, null, { timeout: 90000 })
  await sleep(1000)
  await page.evaluate(async ids => { const b = window.__studio.bridge(); await b.clearOutfit(); await b.wearOutfit(ids) }, OUTFIT)
  await sleep(12000)

  // 在目标服装上找一个朝向相机、避开正中间手臂遮挡的顶点，并换算成页面坐标。
  const pointInfo = await page.evaluate(fraction => {
    const f = document.querySelector('#editor'), w = f.contentWindow, ctx = w.__humanoitCtx, stage = ctx.stage
    const fr = f.getBoundingClientRect(), cr = stage.renderer.domElement.getBoundingClientRect()
    const cam = stage.camera, Vec3 = stage.orbit.object.position.constructor
    const V = new Vec3()
    const rows = []
    for (const { item, instance } of ctx.clothing.instances()) {
      const mesh = instance.group.children.find(m => m?.geometry?.attributes?.position)
      if (!mesh) continue
      instance.group.updateMatrixWorld(true); stage.figure.mesh.updateMatrixWorld(true); cam.updateMatrixWorld(true)
      const pos = mesh.geometry.attributes.position
      let best = null
      for (let i = 0; i < pos.count; i++) {
        V.fromArray(pos.array, i * 3).applyMatrix4(mesh.matrixWorld)
        if (Math.abs(V.x) < 0.035 || V.y < fraction - 0.12 || V.y > fraction + 0.12) continue
        const q = V.clone().project(cam)
        if (q.z > 1 || Math.abs(q.x) > .75 || Math.abs(q.y) > .85) continue
        const sx = fr.left + cr.left + (q.x + 1) / 2 * cr.width
        const sy = fr.top + cr.top + (1 - q.y) / 2 * cr.height
        const score = V.z // 相机在 +Z：z 越大越靠前
        if (!best || score > best.score) best = { score, x: sx, y: sy, yWorld: V.y, xWorld: V.x }
      }
      if (best) rows.push({ id: item.id, type: item.type, selected: item.id === ctx.s.wardrobe?.selected, ...best, iframe: { left: fr.left, top: fr.top }, canvas: { left: cr.left, top: cr.top, w: cr.width, h: cr.height } })
    }
    return rows
  }, Number(process.env.YFRAC || 0.70))
  console.log('POINTS', JSON.stringify(pointInfo))
  const target = pointInfo.find(p => p.type === (process.env.TARGET || 'longTee')) || pointInfo[0]
  if (!target) throw new Error('no garment screen point')
  const px = target.x, py = target.y
  console.log('TARGET', target.type, target.id, Math.round(px), Math.round(py))

  // 进入直接拖拽模式。
  await page.click('#btn-cloth-grab')
  const grabState = await page.evaluate(() => ({ state: window.__studio.state.grab, mode: document.querySelector('#editor').contentWindow.__humanoitCtx.clothing.grabMode }))
  console.log('GRAB_ON', JSON.stringify(grabState))

  // 保存顶点并执行真实鼠标拖拽。
  await page.evaluate(id => {
    const w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx
    const row = ctx.clothing.instances().find(r => r.item.id === id)
    const mesh = row.instance.group.children.find(m => m?.geometry?.attributes?.position)
    window.__probeMesh = mesh; window.__probeBefore = mesh.geometry.attributes.position.array.slice()
  }, target.id)
  await page.mouse.move(px, py)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) { await page.mouse.move(px + 6 * i, py - 2.5 * i); await sleep(25) }
  await sleep(450)
  const during = await page.evaluate(id => {
    const w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx
    const row = ctx.clothing.instances().find(r => r.item.id === id)
    const g = row.instance, pos = window.__probeMesh.geometry.attributes.position.array, b = window.__probeBefore
    let max = 0, sum = 0, n = 0
    for (let i = 0; i < pos.length; i += 3) { const d = Math.hypot(pos[i] - b[i], pos[i + 1] - b[i + 1], pos[i + 2] - b[i + 2]); if (d > max) max = d; if (d > 1e-4) { sum += d; n++ } }
    return { id, selected: ctx.s.wardrobe.selected === id, mode: ctx.clothing.grabMode, dragging: !!row.instance.pulling, max, mean: n ? sum / n : 0, changed: n, count: pos.length / 3 }
  }, target.id)
  console.log('DURING', JSON.stringify(during))
  await page.mouse.up()
  await sleep(250)
  const release = await page.evaluate(id => {
    const w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx
    const pos = window.__probeMesh.geometry.attributes.position.array, b = window.__probeBefore
    let max = 0, sum = 0, n = 0
    for (let i = 0; i < pos.length; i += 3) { const d = Math.hypot(pos[i] - b[i], pos[i + 1] - b[i + 1], pos[i + 2] - b[i + 2]); if (d > max) max = d; if (d > 1e-4) { sum += d; n++ } }
    return { max, mean: n ? sum / n : 0, changed: n }
  }, target.id)
  console.log('RELEASE', JSON.stringify(release))
  for (let i = 0; i < 5; i++) {
    await sleep(650)
    const recoil = await page.evaluate(() => {
      const w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx
      const pos = window.__probeMesh.geometry.attributes.position.array, b = window.__probeBefore
      let max = 0, sum = 0, n = 0
      for (let i = 0; i < pos.length; i += 3) { const d = Math.hypot(pos[i] - b[i], pos[i + 1] - b[i + 1], pos[i + 2] - b[i + 2]); if (d > max) max = d; if (d > 1e-4) { sum += d; n++ } }
      return { max, mean: n ? sum / n : 0, changed: n }
    })
    console.log('RECOIL', i + 1, JSON.stringify(recoil))
  }
  await page.click('#btn-cloth-grab')
  const grabOff = await page.evaluate(() => ({ state: window.__studio.state.grab, mode: document.querySelector('#editor').contentWindow.__humanoitCtx.clothing.mode }))
  console.log('GRAB_OFF', JSON.stringify(grabOff))

  // 摆动开启，连续采样根节点角度与服装组局部滞后角。
  await page.click('#btn-cloth-sway')
  const samples = []
  for (let i = 0; i < 8; i++) {
    await sleep(1100)
    samples.push(await page.evaluate(() => {
      const w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx, root = ctx.stage.figure.group
      let lagY = 0, lagZ = 0
      for (const { instance, item } of ctx.clothing.instances()) { if (item.type === 'jewelry') continue; lagY = Math.max(lagY, Math.abs(instance.group.rotation.y)); lagZ = Math.max(lagZ, Math.abs(instance.group.rotation.z)) }
      return { rootY: +root.rotation.y.toFixed(4), rootZ: +root.rotation.z.toFixed(4), lagY: +lagY.toFixed(4), lagZ: +lagZ.toFixed(4), sway: window.__studio.state.sway }
    }))
  }
  console.log('SWAY', JSON.stringify(samples))
  const maxS = samples.reduce((a, s) => ({ rootY: Math.max(a.rootY, Math.abs(s.rootY)), rootZ: Math.max(a.rootZ, Math.abs(s.rootZ)), lagY: Math.max(a.lagY, s.lagY), lagZ: Math.max(a.lagZ, s.lagZ) }), { rootY: 0, rootZ: 0, lagY: 0, lagZ: 0 })
  console.log('SWAY_MAX', JSON.stringify(maxS))
  const canvasHash1 = await page.evaluate(async () => { const w = document.querySelector('#editor').contentWindow, c = w.__humanoitCtx.stage.renderer.domElement; const d = c.toDataURL('image/jpeg', .4); let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d.charCodeAt(i)) | 0; return h })
  await sleep(750)
  const canvasHash2 = await page.evaluate(async () => { const w = document.querySelector('#editor').contentWindow, c = w.__humanoitCtx.stage.renderer.domElement; const d = c.toDataURL('image/jpeg', .4); let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d.charCodeAt(i)) | 0; return h })
  console.log('SWAY_PIXELS', JSON.stringify({ canvasHash1, canvasHash2, changed: canvasHash1 !== canvasHash2 }))

  await page.click('#btn-cloth-sway')
  await sleep(200)
  const stopped = await page.evaluate(() => {
    const w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx, root = ctx.stage.figure.group
    let lagY = 0, lagZ = 0
    for (const { instance, item } of ctx.clothing.instances()) { if (item.type === 'jewelry') continue; lagY = Math.max(lagY, Math.abs(instance.group.rotation.y)); lagZ = Math.max(lagZ, Math.abs(instance.group.rotation.z)) }
    return { rootY: root.rotation.y, rootZ: root.rotation.z, lagY, lagZ, state: window.__studio.state.sway, btnOn: document.querySelector('#btn-cloth-sway').classList.contains('on') }
  })
  console.log('SWAY_OFF', JSON.stringify(stopped))
  console.log('LOGS', JSON.stringify(logs))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
