// 人偶工坊 · 本轮新增功能端到端验证（硬件渲染 Chromium）
// 覆盖：40 款命名脸型弹窗真实点击套用、43 套服装库真实点击上身、衣服真实鼠标拖拽形变与松手回弹、
//       动感人偶开启后的服装惯性摆动与停止归零、胖瘦变化后服装跟随体型重新贴合。
// 用法：BASE=http://127.0.0.1:5848 node desktop/e2e-studio-r4.cjs
const path = require('path')
const fs = require('fs')
const os = require('os')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUT = process.env.OUT || path.join(os.tmpdir(), 'humanoit-e2e-r4')
fs.mkdirSync(OUT, { recursive: true })
const results = []
function check(name, ok, detail = '') { results.push({ name, ok: !!ok, detail }); console.log((ok ? '  ✔ ' : '  ✘ ') + name + (detail ? ' — ' + detail : '')) }
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const logs = []
  page.on('console', m => { if (m.type() === 'error' && !/GPU stall|GL Driver Message/.test(m.text())) logs.push('[console] ' + m.text().slice(0, 260)) })
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message.slice(0, 260)))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  // 软件/共享 GPU 下首帧编译可达数分钟；用定时轮询避免渲染 rAF 长帧饿死默认的 raf 轮询。
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 600000, polling: 1000 })
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() } catch { return false } }, null, { timeout: 180000, polling: 1000 })
  await sleep(1000)

  // 1. 更多脸型（真实 UI）
  await page.click('#btn-face-more')
  await page.waitForFunction(() => document.querySelector('#face-dialog')?.open === true, null, { timeout: 10000 })
  const faceCards = await page.locator('#face-grid .face-card').count()
  const faceCats = await page.locator('#face-cats .cloth-chip').allTextContents()
  check('更多脸型弹窗：40 款预设分 5 组展示', faceCards === 40 && faceCats.length === 6 && faceCats[0].includes('40'), `卡片 ${faceCards} 张 · 分类 ${faceCats.join(' / ')}`)
  const beforeFace = await page.evaluate(() => { const b = window.__studio.bridge(); const ids = b.controlIds('face.'); return { ids, values: b.controls(ids) } })
  await page.click('#face-grid .face-card[data-id="tragic"]')
  await page.waitForFunction(() => /已应用脸型预设/.test(document.querySelector('#face-status')?.textContent || ''), null, { timeout: 30000 })
  const afterFace = await page.evaluate(() => { const b = window.__studio.bridge(); return b.controls(b.controlIds('face.')) })
  const faceDiffs = Object.keys(afterFace).filter(k => Math.abs((afterFace[k] ?? 0) - (beforeFace.values[k] ?? 0)) > 1e-6).length
  check('点击新脸型「破碎感」同步改动骨相与五官', faceDiffs >= 8 && afterFace['face.jawWidth'] < 0 && afterFace['face.cheekbone'] > 0, `变化控制项 ${faceDiffs} 个 · 下颌宽 ${afterFace['face.jawWidth']} · 颧骨 ${afterFace['face.cheekbone']}`)
  await page.click('#face-close')
  await sleep(300)
  await page.evaluate(() => window.__studio.bridge().undo())
  await sleep(600)
  const undoneFace = await page.evaluate(() => { const b = window.__studio.bridge(); return b.controls(b.controlIds('face.')) })
  const undoDiffs = Object.keys(undoneFace).filter(k => Math.abs((undoneFace[k] ?? 0) - (beforeFace.values[k] ?? 0)) > 1e-6).length
  check('脸型预设可一键撤销回到原值', undoDiffs === 0, `撤销后与初始差异 ${undoDiffs} 项`)

  // 2. 服装库（真实 UI）
  await page.click('#btn-cloth')
  await page.waitForFunction(() => document.querySelector('#cloth-dialog')?.open === true, null, { timeout: 10000 })
  const clothInfo = await page.evaluate(() => { const c = window.__studio.clothing(); return { outfits: c.outfits.length, cards: 0 } })
  const clothCards = await page.locator('#cloth-grid .cloth-card').count()
  check('服装库弹窗展示全部搭配', clothCards === clothInfo.outfits && clothInfo.outfits >= 43, `搭配卡片 ${clothCards}/${clothInfo.outfits} 套`)
  const newOutfitCards = await page.locator('#cloth-grid .cloth-card[data-outfit="smart-cardigan"],#cloth-grid .cloth-card[data-outfit="casual-tangerine"],#cloth-grid .cloth-card[data-outfit="work-cognac"]').count()
  check('新增搭配出现在服装库可点击卡片中', newOutfitCards === 3, `命中 ${newOutfitCards}/3：雾霾蓝针织开衫 / 亮橘连帽卫衣 / 焦糖机车皮夹克`)
  await page.click('#cloth-grid .cloth-card[data-outfit="smart-cardigan"]')
  await page.waitForFunction(() => /已穿戴/.test(document.querySelector('#cloth-status')?.textContent || ''), null, { timeout: 180000 })
  await sleep(6000)
  const worn = await page.evaluate(async () => { const o = await window.__studio.bridge().outfit(); return o.layers.map(l => l.preset || l.type) })
  check('点击新搭配「雾霾蓝针织开衫」成功上身', worn.includes('cardiganMist') && worn.includes('plaidSage') && worn.includes('tights'), `服装层：${worn.join(' + ')}`)
  await page.click('#cloth-done')
  await sleep(500)

  // 3. 真实鼠标拖拽服装 + 松手回弹
  await page.click('#btn-cloth-grab')
  await sleep(300)
  const point = await page.evaluate(() => {
    const f = document.querySelector('#editor'), w = f.contentWindow, ctx = w.__humanoitCtx, stage = ctx.stage
    const fr = f.getBoundingClientRect(), cr = stage.renderer.domElement.getBoundingClientRect()
    const V = new (stage.orbit.object.position.constructor)()
    let best = null
    for (const { item, instance } of ctx.clothing.instances()) {
      if (['skirt', 'dress', 'boot'].includes(item.type)) continue
      const mesh = instance.group.children.find(m => m?.geometry?.attributes?.position)
      if (!mesh) continue
      instance.group.updateMatrixWorld(true); stage.figure.mesh.updateMatrixWorld(true); stage.camera.updateMatrixWorld(true)
      const pos = mesh.geometry.attributes.position.array
      for (let i = 0; i < pos.length; i += 3) {
        V.fromArray(pos, i).applyMatrix4(mesh.matrixWorld)
        if (Math.abs(V.x) < .035 || V.y < .60 || V.y > .84) continue
        const q = V.clone().project(stage.camera)
        if (q.z > 1 || Math.abs(q.x) > .6 || Math.abs(q.y) > .8) continue
        if (!best || V.z > best.score) best = { score: V.z, x: fr.left + cr.left + (q.x + 1) / 2 * cr.width, y: fr.top + cr.top + (1 - q.y) / 2 * cr.height, id: item.id, type: item.type }
      }
    }
    return best
  })
  if (!point) throw new Error('未找到可拖拽的服装顶点')
  await page.evaluate(id => {
    const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx
    const row = ctx.clothing.instances().find(r => r.item.id === id) || ctx.clothing.instances()[0]
    window.__r4 = { id: row.item.id, type: row.item.type, mesh: row.instance.group.children.find(m => m?.geometry?.attributes?.position) }
    window.__r4.before = window.__r4.mesh.geometry.attributes.position.array.slice()
  }, point.id)
  const measure = () => page.evaluate(() => {
    const pos = window.__r4.mesh.geometry.attributes.position.array, b = window.__r4.before
    let max = 0, n = 0
    for (let i = 0; i < pos.length; i += 3) { const d = Math.hypot(pos[i] - b[i], pos[i + 1] - b[i + 1], pos[i + 2] - b[i + 2]); if (d > max) max = d; if (d > 1e-4) n++ }
    const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx
    const row = ctx.clothing.instances().find(r => r.item.id === window.__r4.id)
    return { max: +max.toFixed(5), n, dragging: !!ctx.clothing.debug.dragging, awake: !!ctx.clothing.debug.awake, active: !!row?.instance?.active, pulling: !!row?.instance?.pulling }
  })
  await page.mouse.move(point.x, point.y)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) { await page.mouse.move(point.x + 6 * i, point.y - 2.5 * i); await sleep(25) }
  await sleep(400)
  const during = await measure()
  check('按住服装拖拽：网格真实拉伸变形', during.max > 0.002 && during.n > 10 && during.dragging, `拖拽点 ${window_type(point.type)} @(${Math.round(point.x)},${Math.round(point.y)}) · 最大位移 ${during.max} · 形变顶点 ${during.n} · dragging=${during.dragging}`)
  await page.mouse.up()
  let recoil = []
  for (const ms of [80, 350, 900, 1600]) { await sleep(ms); recoil.push({ ms, ...(await measure()) }) }
  const final = recoil[recoil.length - 1], peak = recoil[0]
  check('松手后服装自然回弹并恢复原状', peak.max <= during.max && final.max < during.max * 0.05 && !final.dragging, `拖拽峰值 ${during.max} · 松手后采样 ${recoil.map(r => `${r.ms}ms=${r.max}`).join(' → ')}（恢复后位移 ${final.max}）`)
  await page.click('#btn-cloth-grab')
  await sleep(200)

  // 4. 动感人偶（原地骨骼轻摆 + 衣物随皮肤/布料求解跟随 + 停止归零）
  await page.evaluate(() => {
    const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx
    const row = ctx.clothing.instances().find(r => r.instance.group.visible && r.item.type !== 'jewelry' && r.instance.group.children.some(m => m?.geometry?.attributes?.position))
    const garment = row.instance.group.children.find(m => m?.geometry?.attributes?.position)
    window.__sway = {
      body: ctx.stage.figure.mesh.geometry.attributes.position.array.slice(),
      garment: garment.geometry.attributes.position.array.slice(),
      garmentMesh: garment, garmentName: row.item.name, beforePose: ctx.model.positions.slice(),
    }
  })
  await page.click('#btn-cloth-sway')
  let samples = []
  for (let i = 0; i < 16; i++) {
    await sleep(220)
    samples.push(await page.evaluate(() => {
      const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx, root = ctx.stage.figure.group, s = window.__sway
      const delta = (arr, base) => { let max = 0; for (let i = 0; i < arr.length; i += 3) { const d = Math.hypot(arr[i] - base[i], arr[i + 1] - base[i + 1], arr[i + 2] - base[i + 2]); if (d > max) max = d } return max }
      let rot = 0
      for (const { instance, item } of ctx.clothing.instances()) { if (item.type === 'jewelry') continue; rot = Math.max(rot, Math.abs(instance.group.rotation.x), Math.abs(instance.group.rotation.y), Math.abs(instance.group.rotation.z)) }
      return {
        root: Math.abs(root.rotation.x) + Math.abs(root.rotation.y) + Math.abs(root.rotation.z),
        garmentRot: rot, posed: ctx.stage.model !== ctx.model,
        bodyMove: delta(ctx.stage.figure.mesh.geometry.attributes.position.array, s.body),
        garmentMove: delta(s.garmentMesh.geometry.attributes.position.array, s.garment),
      }
    }))
  }
  const maxBody = Math.max(...samples.map(s => s.bodyMove)), maxGarment = Math.max(...samples.map(s => s.garmentMove))
  const maxRoot = Math.max(...samples.map(s => s.root)), maxGarmentRot = Math.max(...samples.map(s => s.garmentRot))
  const posed = samples.some(s => s.posed)
  check('人偶原地轻摆：身体与衣物真实随动，根节点与服装组不再反向旋转',
    maxBody > 0.001 && maxGarment > 0.0005 && posed && maxRoot < 1e-8 && maxGarmentRot < 1e-8,
    `身体最大位移 ${(maxBody * 1000).toFixed(2)}mm · ${window_type(await page.evaluate(() => window.__sway.garmentName))}最大位移 ${(maxGarment * 1000).toFixed(2)}mm · 根节点/服装组刚体旋转 ${maxRoot}/${maxGarmentRot} · 采样 ${samples.length} 次`)
  await page.click('#btn-cloth-sway')
  await sleep(1000)
  const swayOff = await page.evaluate(() => {
    const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx, root = ctx.stage.figure.group, s = window.__sway
    let rot = 0
    for (const { instance, item } of ctx.clothing.instances()) { if (item.type === 'jewelry') continue; rot = Math.max(rot, Math.abs(instance.group.rotation.x), Math.abs(instance.group.rotation.y), Math.abs(instance.group.rotation.z)) }
    const displacement = (arr, base) => { let max = 0; for (let i = 0; i < arr.length; i++) max = Math.max(max, Math.abs(arr[i] - base[i])); return max }
    return {
      root: Math.abs(root.rotation.x) + Math.abs(root.rotation.y) + Math.abs(root.rotation.z), rot,
      bodyBack: displacement(ctx.model.positions, s.beforePose),
      garmentBack: displacement(s.garmentMesh.geometry.attributes.position.array, s.garment),
      posed: ctx.stage.model !== ctx.model, state: window.__studio.state.sway,
    }
  })
  check('关闭动感人偶后恢复原姿态且衣物精准贴合', swayOff.root < 1e-8 && swayOff.rot < 1e-8 && swayOff.bodyBack < 1e-7 && swayOff.garmentBack < 1e-5 && !swayOff.posed && swayOff.state === false,
    `根节点/服装组旋转 ${swayOff.root}/${swayOff.rot} · 身体回位误差 ${(swayOff.bodyBack * 1000).toFixed(4)}mm · 衣物回位误差 ${(swayOff.garmentBack * 1000).toFixed(4)}mm · state.sway=${swayOff.state}`)

  // 5. 胖瘦变化后的贴合跟随（重新穿 longTee + tights）
  await page.evaluate(async () => { const b = window.__studio.bridge(); await b.clearOutfit(); await b.wearOutfit(['longTee', 'tights']) })
  await sleep(6000)
  const fitSnap = () => page.evaluate(() => {
    const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx, stage = ctx.stage, body = stage.figure.mesh, V = new (stage.orbit.object.position.constructor)()
    body.updateMatrixWorld(true)
    const n = body.geometry.attributes.position.count
    let ymin = 1e9, ymax = -1e9
    for (let i = 0; i < n; i += 6) { body.getVertexPosition(i, V); V.applyMatrix4(body.matrixWorld); ymin = Math.min(ymin, V.y); ymax = Math.max(ymax, V.y) }
    const H = ymax - ymin
    const out = { H, body: {}, garments: {} }
    for (const f of [0.50, 0.58, 0.68, 0.78, 0.84]) {
      let x0 = 1e9, x1 = -1e9
      for (let i = 0; i < n; i += 2) { body.getVertexPosition(i, V); V.applyMatrix4(body.matrixWorld); if (Math.abs(V.y - (ymin + f * H)) > H * .025 || Math.abs(V.x) > H * .27) continue; x0 = Math.min(x0, V.x); x1 = Math.max(x1, V.x) }
      out.body[f] = +(x1 - x0).toFixed(4)
    }
    for (const { item, instance } of ctx.clothing.instances()) {
      const mesh = instance.group.children.find(m => m?.geometry?.attributes?.position); if (!mesh) continue
      instance.group.updateMatrixWorld(true)
      const row = {}; const pos = mesh.geometry.attributes.position
      for (const f of [0.50, 0.58, 0.68, 0.78, 0.84]) {
        let x0 = 1e9, x1 = -1e9, cnt = 0
        for (let i = 0; i < pos.count; i++) { V.fromArray(pos.array, i * 3).applyMatrix4(mesh.matrixWorld); if (Math.abs(V.y - (ymin + f * H)) > H * .025 || Math.abs(V.x) > H * .3) continue; x0 = Math.min(x0, V.x); x1 = Math.max(x1, V.x); cnt++ }
        if (cnt > 8) row[f] = +(x1 - x0).toFixed(4)
      }
      out.garments[item.preset || item.type] = row
    }
    return out
  })
  const fitBefore = await fitSnap()
  await page.evaluate(async () => { await window.__studio.bridge().setControls([{ id: 'body.27', value: 2.2 }]) })
  await sleep(8000)
  const fitAfter = await fitSnap()
  const growth = {}
  for (const f of Object.keys(fitBefore.garments)) growth[f] = {}
  for (const [type, row] of Object.entries(fitAfter.garments)) {
    for (const f of Object.keys(row)) {
      if (fitBefore.garments[type]?.[f] == null) continue
      growth[type][f] = { before: fitBefore.garments[type][f], after: row[f], bodyBefore: fitBefore.body[f], bodyAfter: fitAfter.body[f] }
    }
  }
  // longTee 在躯干(0.68/0.78)随人体变宽；tights 在腿部/髋部(0.50/0.58)随人体变宽。
  const gt = growth.longTee || {}, gs = growth.tights || {}
  const bodyGrew = (fitAfter.body[0.68] - fitBefore.body[0.68] > 0.002) && (fitAfter.body[0.50] - fitBefore.body[0.50] > 0.0005)
  const teeFollow = [0.68].filter(f => gt[f] && gt[f].after - gt[f].before > 0.0008).length
  const tightsFollow = [0.50, 0.58].filter(f => gs[f] && gs[f].after - gs[f].before > 0.0005).length
  check('胖瘦 +2.2 后人体变宽，长袖与丝袜同步重新贴合变宽', bodyGrew && teeFollow >= 1 && tightsFollow >= 1, `人体宽度变化 胸 ${fitBefore.body[0.68]}→${fitAfter.body[0.68]} · 髋 ${fitBefore.body[0.50]}→${fitAfter.body[0.5]}；长袖 ${JSON.stringify(gt)}；丝袜 ${JSON.stringify(gs)}`)
  await page.screenshot({ path: path.join(OUT, 'final.png') })

  console.log('\n--- 控制台异常 ---')
  console.log(logs.length ? logs.join('\n') : '（无）')
  const failed = results.filter(r => !r.ok)
  console.log(`\n结果：${results.length - failed.length}/${results.length} 通过`)
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ results, logs, growth, fitBefore, fitAfter }, null, 1), 'utf8')
  await browser.close()
  process.exit(failed.length ? 1 : 0)
})().catch(e => { console.error('E2E r4 异常：', e); try { fs.writeFileSync(path.join(OUT, 'report-error.txt'), String(e?.stack || e)) } catch {}; process.exit(2) })
function window_type(t) { return t }
