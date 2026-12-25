const path = require('path'); const repo = path.resolve(__dirname, '..'); const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'; const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 2)) })
  page.on('pageerror', e => console.log('PAGEERR', e.message))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 240000 })
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() } catch { return false } }, null, { timeout: 90000 })
  await sleep(1500)
  const before = await page.evaluate(async () => {
    const b = window.__studio.bridge(), o = await b.outfit()
    return { keys: Object.keys(o), presets: (o.presets || []).slice(0, 12).map(p => ({ id: p.id, type: p.type, name: p.name })), presetCount: o.presets?.length, layers: o.layers }
  })
  console.log('BEFORE', JSON.stringify(before))
  const res = await page.evaluate(async () => {
    const b = window.__studio.bridge(), id = 'sandTop'
    const step = []
    try {
      let o = await b.wearPreset(id); step.push({ op: 'wearPreset', version: o.version, layers: o.layers })
      await new Promise(r => setTimeout(r, 8000))
      o = await b.outfit(); step.push({ op: 'outfit', layers: o.layers })
    } catch (e) { step.push({ error: String(e && e.stack || e) }) }
    const info = b.controlInfo(['body.27', 'body.29', 'body.28', 'body.0'])
    return { step, info, tab: window.__studio.bridge().state() }
  })
  console.log('RES', JSON.stringify(res).slice(0, 4000))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
