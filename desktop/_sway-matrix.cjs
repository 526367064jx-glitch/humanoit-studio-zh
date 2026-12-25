// 诊断矩阵：多套真实服装在「动感人偶」下逐层检查服装修形后的内穿深度。
// 用法：node desktop/_sway-matrix.cjs
const path = require('path'), fs = require('fs'), os = require('os')
const repo = path.resolve(__dirname, '..')
const {chromium} = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUT = process.env.OUT || path.join(os.tmpdir(), 'humanoit-sway-matrix')
const SCENARIOS = [
  {name: '缎面蕾丝吊带裙', ids: ['satinSlip']},
  {name: '雪纺方巾长裙 + 厚底靴', ids: ['tights', 'longTee', 'highTops', 'plaidDress']},
  {name: '翻领针织 + 百褶裙 + 连裤袜', ids: ['sweater', 'pleats', 'tights']},
  {name: '工装裤 + 机车夹克 + 长袖', ids: ['tights', 'longTee', 'cargo', 'motoJacket']},
]
fs.mkdirSync(OUT, {recursive: true})
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({channel: 'chromium', headless: true, args: ['--ignore-gpu-blocklist']})
  const page = await browser.newPage({viewport: {width: 1440, height: 900}})
  const errors = []
  page.on('pageerror', e => errors.push(e.message.slice(0, 300)))
  page.on('console', m => { if (m.type() === 'error' && !/GPU stall|GL Driver/.test(m.text())) errors.push(m.text().slice(0, 300)) })
  await page.goto(BASE + '/studio.html', {waitUntil: 'domcontentloaded'})
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, {timeout: 240000})
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() } catch { return false } }, null, {timeout: 90000})
  await sleep(2000)
  const initial = await page.evaluate(async () => {
    const f = document.querySelector('#editor'), ctx = f.contentWindow.__humanoitCtx
    return {
      presets: ctx.clothing ? 'ok' : 'missing',
      groups: ctx.stage.figure.group.children.map(c => ({name: c.name, visible: c.visible, children: c.children?.length || 0})),
    }
  })
  console.log('初始 figure groups:', JSON.stringify(initial.groups))
  await page.evaluate(async () => {
    const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx
    const cc = await import('/src/clothing/cloth-contact.js')
    window.__probe = {
      measure() {
        const rig = ctx.runtime.root, frame = ctx.stage.model, body = ctx.stage.figure.group
        const trees = cc.bodyColliders(rig, frame)
        if (!trees.length) return {error: 'no body collider'}
        const tree = trees[0].tree, V = new (ctx.stage.orbit.object.position.constructor)()
        body.updateMatrixWorld(true)
        const rows = []
        for (const {item, instance} of ctx.clothing.instances()) {
          if (!instance.group.visible) continue
          instance.group.updateMatrixWorld(true)
          let verts = 0, inside = 0, total = 0, max = 0, near = 0
          for (const mesh of instance.group.children) {
            const pos = mesh?.geometry?.attributes?.position; if (!pos) continue
            const step = Math.max(1, Math.floor(pos.count / 900))
            for (let i = 0; i < pos.count; i += step) {
              V.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); body.worldToLocal(V)
              const x = V.x, y = V.y, z = V.z
              if (!tree.closest(x, y, z, 1)) continue
              const dot = tree.dx * tree.nx + tree.dy * tree.ny + tree.dz * tree.nz
              verts++
              if (dot < 0) near++
              if (tree.encloses(x, y, z)) {
                inside++; const depth = -dot * 1000; total += depth; if (depth > max) max = depth
              }
            }
          }
          rows.push({type: item.type, name: item.name, verts, inside, near, max: +max.toFixed(2), mean: inside ? +(total / inside).toFixed(2) : 0})
        }
        return {rows, model: frame === ctx.model, rootRot: [body.rotation.x, body.rotation.y, body.rotation.z].map(n => +n.toFixed(5))}
      }
    }
  })
  const report = async tag => {
    const r = await page.evaluate(() => window.__probe.measure())
    console.log(`[${tag}] modelBase=${r.model} rootRot=${JSON.stringify(r.rootRot)}`)
    for (const x of r.rows) console.log(`  ${x.name} (${x.type}): inside=${x.inside}/${x.verts} near=${x.near} max=${x.max}mm mean=${x.mean}mm`)
    return r
  }
  const out = {initial, scenarios: []}
  for (const sc of SCENARIOS) {
    console.log('\n========== ' + sc.name + ' ' + JSON.stringify(sc.ids) + ' ==========')
    const before = await page.evaluate(() => window.__studio.state.sway)
    if (before) { await page.click('#btn-cloth-sway'); await sleep(500) }
    const worn = await page.evaluate(async ids => {
      try {
        const b = window.__studio.bridge(); await b.wearOutfit(ids)
        return {ok: true, layers: (await b.outfit()).layers.map(l => [l.preset || l.type, l.type, l.name])}
      } catch (e) { return {ok: false, error: String(e)} }
    }, sc.ids)
    console.log('worn:', JSON.stringify(worn))
    if (!worn.ok) { out.scenarios.push({name: sc.name, ids: sc.ids, worn, error: 'wear failed'}); continue }
    await sleep(1800)
    const entry = {name: sc.name, ids: sc.ids, worn, phases: []}
    const rest = await report('rest'); entry.phases.push({tag: 'rest', ...rest})
    await page.click('#btn-cloth-sway')
    for (const target of [1.2, 2.6, 3.25, 4.7, 6.3]) {
      await page.waitForFunction(t => window.__studio.bridge().clothSwayTime() >= t, target, {timeout: 120000, polling: 200})
      const t = await page.evaluate(() => +window.__studio.bridge().clothSwayTime().toFixed(3))
      const r = await report('sway t=' + t); entry.phases.push({tag: 'sway@' + t, ...r})
    }
    await page.click('#btn-cloth-sway')
    await sleep(1200)
    const off = await report('off'); entry.phases.push({tag: 'off', ...off})
    out.scenarios.push(entry)
  }
  out.errors = errors
  fs.writeFileSync(path.join(OUT, 'matrix.json'), JSON.stringify(out, null, 2))
  console.log('\nerrors:', errors.length, errors.slice(0, 12))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
