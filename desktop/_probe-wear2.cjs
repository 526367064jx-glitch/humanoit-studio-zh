const path = require('path'); const repo = path.resolve(__dirname, '..'); const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'; const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.type(), m.text().slice(0, 400)) })
  page.on('pageerror', e => console.log('PAGEERR', e.message))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 240000 })
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() } catch { return false } }, null, { timeout: 90000 })
  await sleep(1500)
  const res = await page.evaluate(async () => {
    const b = window.__studio.bridge(), w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx
    const out = []
    const sum = o => (o.layers || []).map(l => ({ p: l.preset, t: l.type, v: l.visible }))
    let o = await b.outfit(); out.push({ op: 'start', layers: sum(o), presets: o.presets?.length, version: o.version })
    o = await b.clearOutfit(); out.push({ op: 'cleared', layers: sum(o), presets: o.presets?.length, version: o.version, wardrobe: ctx.s.wardrobe?.items?.length })
    try { o = await b.wearPreset('checkShirt'); out.push({ op: 'wearPreset checkShirt', layers: sum(o), version: o.version, wardrobe: ctx.s.wardrobe?.items?.length }) } catch (e) { out.push({ op: 'wearPreset ERR', e: String(e) }) }
    await new Promise(r => setTimeout(r, 4000))
    o = await b.outfit(); out.push({ op: 'outfit after 4s', layers: sum(o), wardrobe: ctx.s.wardrobe?.items?.length })
    try { o = await b.wearPreset('plaidMini'); out.push({ op: 'wearPreset plaidMini', layers: sum(o) }) } catch (e) { out.push({ op: 'wearPreset ERR', e: String(e) }) }
    try { o = await b.wearOutfit(['checkShirt', 'plaidMini', 'tights', 'highTops']); out.push({ op: 'wearOutfit', layers: sum(o) }) } catch (e) { out.push({ op: 'wearOutfit ERR', e: String(e && e.stack || e) }) }
    await new Promise(r => setTimeout(r, 5000))
    o = await b.outfit(); out.push({ op: 'outfit after 5s', layers: sum(o), wardrobe: ctx.s.wardrobe?.items?.length })
    return out
  })
  for (const x of res) console.log(JSON.stringify(x))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
