// 发布版实机冒烟：连到「人偶工坊.exe」内嵌 Node 服务的真实端口，检查载荷、模板、服装缩略图与原地轻摆。
// 用法：BASE=http://127.0.0.1:<port> OUT=<目录> node desktop/_smoke-exe-final.cjs
const path = require('path')
const fs = require('fs')
const os = require('os')
const { chromium } = require(path.join(__dirname, '..', 'node_modules/playwright-core'))
const BASE = process.env.BASE
const OUT = process.env.OUT || path.join(os.tmpdir(), 'humanoit-exe-final')
fs.mkdirSync(OUT, { recursive: true })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const results = []
function check(name, ok, detail = '') { results.push({ name, ok: !!ok, detail }); console.log((ok ? '  ✔ ' : '  ✘ ') + name + (detail ? ' — ' + detail : '')) }

;(async () => {
  if (!BASE) throw new Error('缺少 BASE')
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const logs = [], http = []
  page.on('console', m => { if (m.type() === 'error' && !/GPU stall|GL Driver Message/.test(m.text())) logs.push('[console] ' + m.text().slice(0, 260)) })
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message.slice(0, 260)))
  page.on('response', r => { if (r.status() >= 400) http.push(r.status() + ' ' + r.url()) })
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 600000, polling: 1000 })
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() } catch { return false } }, null, { timeout: 180000, polling: 1000 })
  await sleep(1200)

  const info = await page.evaluate(async () => {
    const b = window.__studio.bridge(), s = window.__studio.state
    const doc = document.querySelector('#editor').contentDocument
    const w = document.querySelector('#editor').contentWindow
    const outfit = await b.outfit()
    return {
      title: document.title, lang: s.lang, bodyId: s.bodyId, faceId: s.faceId,
      body: s.catalog.body.templates.length, face: s.catalog.face.templates.length, hair: s.hair.templates.length,
      bodyRows: s.catalog.body.rows.map(r => r.label), bodyCols: s.catalog.body.cols.map(c => c.label),
      hairRows: s.hair.rows.map(r => r.label), hairCols: s.hair.cols.map(c => c.name),
      i18nMissing: w.__i18nMissing ? w.__i18nMissing.size : null,
      missingSamples: w.__i18nMissing ? [...w.__i18nMissing].slice(0, 12) : [],
      overlayEnglish: doc ? [...doc.querySelectorAll('button,h1,h2,h3,summary')].map(e => e.textContent.trim()).filter(t => /^[A-Za-z][A-Za-z ·/&-]{6,}$/.test(t)).slice(0, 10) : [],
      layers: outfit.layers.map(l => l.preset || l.type), swappable: typeof b.clothSway,
    }
  })
  check('内嵌服务打开中文工作台，三套模板库随包安装', /人偶工坊/.test(info.title) && info.lang === 'zh' && info.body === 25 && info.face === 25 && info.hair === 40,
    `${info.title} · lang=${info.lang} · 身材${info.body} 脸型${info.face} 发型${info.hair}`)
  check('模板维度：身材5×5、脸型5×5、发型8行长度×5列卷度', info.bodyRows.join('/') === '娇小/玲珑/匀称/高挑/修长' && info.bodyCols.join('/') === '清瘦/苗条/匀称/丰润/丰腴' && info.hairRows.length === 8 && info.hairCols.join('/') === '直发/微卷发/卷发/小卷发/爆卷',
    `身材列：${info.bodyCols.join('/')} · 发型行：${info.hairRows.join('/')} · 卷度列：${info.hairCols.join('/')}`)
  check('嵌入编辑器中文残留检查', (info.i18nMissing === null || info.i18nMissing === 0) && info.overlayEnglish.length === 0,
    `__i18nMissing=${info.i18nMissing}${info.i18nMissing ? ' ' + JSON.stringify(info.missingSamples) : ''} · overlayEnglish=${JSON.stringify(info.overlayEnglish)}`)

  // 挑选或穿上轻量丝袜，保证有可测的可见服装层。
  if (!info.layers.some(l => /tights|cardigan|top|tee|plaid|pants|dress|slip|skirt|shirt|sweater/i.test(l))) {
    await page.evaluate(() => window.__studio.bridge().wearOutfit(['tights']))
    await sleep(3500)
  }
  const layerInfo = await page.evaluate(() => {
    const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx
    const rows = ctx.clothing.instances().filter(r => r.instance.group.visible && r.item.type !== 'jewelry')
    const row = rows.find(r => r.item.type === 'stocking' || r.instance.group.children.some(m => m?.geometry?.attributes?.position))
    if (!row) return { layers: [] }
    const garment = row.instance.group.children.find(m => m?.geometry?.attributes?.position)
    window.__exeSmoke = {
      body: ctx.stage.figure.mesh.geometry.attributes.position.array.slice(),
      garment: garment.geometry.attributes.position.array.slice(),
      garmentMesh: garment, garmentName: row.item.name, beforePose: ctx.model.positions.slice(),
    }
    return { layers: rows.map(r => r.item.type + ':' + (r.item.name || '')), picked: row.item.name }
  })
  check('发布版已携带可穿戴衣物并完成初始贴合', layerInfo.layers.length > 0, layerInfo.layers.join(' | ') + ' · 测试层=' + layerInfo.picked)
  await page.click('#btn-cloth-sway')
  await sleep(1800)
  let samples = []
  for (let i = 0; i < 12; i++) {
    await sleep(250)
    samples.push(await page.evaluate(() => {
      const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx, root = ctx.stage.figure.group, s = window.__exeSmoke
      const delta = (arr, base) => { let max = 0; for (let i = 0; i < arr.length; i += 3) { const d = Math.hypot(arr[i] - base[i], arr[i + 1] - base[i + 1], arr[i + 2] - base[i + 2]); if (d > max) max = d } return max }
      let rot = 0
      for (const { instance, item } of ctx.clothing.instances()) { if (item.type === 'jewelry') continue; rot = Math.max(rot, Math.abs(instance.group.rotation.x), Math.abs(instance.group.rotation.y), Math.abs(instance.group.rotation.z)) }
      const r = Math.abs(root.rotation.x) + Math.abs(root.rotation.y) + Math.abs(root.rotation.z)
      return { body: delta(ctx.stage.figure.mesh.geometry.attributes.position.array, s.body), garment: delta(s.garmentMesh.geometry.attributes.position.array, s.garment), rootRot: r, garmentRot: rot, posed: ctx.stage.model !== ctx.model, on: window.__studio.state.sway }
    }))
  }
  const maxBody = Math.max(...samples.map(s => s.body)), maxGarment = Math.max(...samples.map(s => s.garment))
  const maxRoot = Math.max(...samples.map(s => s.rootRot)), maxGRot = Math.max(...samples.map(s => s.garmentRot)), anyPosed = samples.some(s => s.posed), anyOn = samples.some(s => s.on)
  check('发布版动感人偶：原地轻摆带动身体和衣物，不转整人', maxBody > 0.001 && maxGarment > 0.0005 && anyPosed && anyOn && maxRoot < 1e-8 && maxGRot < 1e-8,
    `身体最大位移 ${(maxBody * 1000).toFixed(2)}mm · ${layerInfo.picked}最大位移 ${(maxGarment * 1000).toFixed(2)}mm · 根节点/服装组旋转 ${maxRoot}/${maxGRot} · posed=${anyPosed} on=${anyOn}`)
  await page.click('#btn-cloth-sway')
  await sleep(1200)
  const off = await page.evaluate(() => {
    const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx, root = ctx.stage.figure.group, s = window.__exeSmoke
    const disp = (arr, base) => { let max = 0; for (let i = 0; i < arr.length; i++) max = Math.max(max, Math.abs(arr[i] - base[i])); return max }
    let rot = 0
    for (const { instance, item } of ctx.clothing.instances()) { if (item.type === 'jewelry') continue; rot = Math.max(rot, Math.abs(instance.group.rotation.x), Math.abs(instance.group.rotation.y), Math.abs(instance.group.rotation.z)) }
    return {
      rootRot: Math.abs(root.rotation.x) + Math.abs(root.rotation.y) + Math.abs(root.rotation.z), garmentRot: rot,
      bodyBack: disp(ctx.model.positions, s.beforePose), garmentBack: disp(s.garmentMesh.geometry.attributes.position.array, s.garment),
      posed: ctx.stage.model !== ctx.model, state: window.__studio.state.sway,
    }
  })
  check('关闭后恢复原姿势，衣物精准回到贴合状态', off.rootRot < 1e-8 && off.garmentRot < 1e-8 && off.bodyBack < 1e-7 && off.garmentBack < 1e-5 && !off.posed && off.state === false,
    `根节点/服装组旋转 ${off.rootRot}/${off.garmentRot} · 身体回位误差 ${(off.bodyBack * 1000).toFixed(4)}mm · 衣物回位误差 ${(off.garmentBack * 1000).toFixed(4)}mm · state.sway=${off.state}`)

  await page.click('#btn-cloth')
  await page.waitForFunction(() => document.querySelector('#cloth-dialog')?.open === true, null, { timeout: 10000 })
  await page.waitForFunction(() => document.querySelectorAll('.cloth-card').length > 0, null, { timeout: 30000 })
  await page.locator('.cloth-card').last().scrollIntoViewIfNeeded()
  await sleep(3500)
  const wardrobe = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.cloth-card')], imgs = [...document.querySelectorAll('.cloth-card-img img')]
    return { cards: cards.length, imgs: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length, failed: imgs.filter(i => i.complete && i.naturalWidth === 0).length }
  })
  check('发布版服装库：43套搭配与缩略图均已打包可显示', wardrobe.cards === 43 && wardrobe.loaded > 0 && wardrobe.failed === 0, JSON.stringify(wardrobe))
  await page.screenshot({ path: path.join(OUT, 'exe-final.png') })
  console.log('\n--- 控制台异常 ---\n' + (logs.length ? logs.join('\n') : '（无）'))
  console.log('--- HTTP 异常 ---\n' + (http.length ? [...new Set(http)].join('\n') : '（无）'))
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ base: BASE, info, layerInfo, samples, off, wardrobe, logs, http: [...new Set(http)], results }, null, 1), 'utf8')
  await browser.close()
  const failed = results.filter(r => !r.ok)
  console.log(`\n发布版冒烟：${results.length - failed.length}/${results.length} 通过`)
  process.exit(failed.length ? 1 : 0)
})().catch(e => { console.error('发布版冒烟异常：', e?.stack || e); process.exit(2) })
