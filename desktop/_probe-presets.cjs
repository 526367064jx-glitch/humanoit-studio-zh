const path = require('path'); const repo = path.resolve(__dirname, '..'); const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 240000 })
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() } catch { return false } }, null, { timeout: 90000 })
  const r = await page.evaluate(async () => { const b = window.__studio.bridge(); const o = await b.outfit(); return { keys: Object.keys(o), presets: o.presets.map(p => ({ id: p.id, name: p.name, type: p.type })), sample: Object.keys(o.presets[0]), details: typeof o.details, detail: o.details ? (Array.isArray(o.details) ? o.details.length : Object.keys(o.details)) : null, layers: o.layers.map(l => Object.keys(l)) } })
  require('fs').writeFileSync(path.join(__dirname, '.qa-shots', 'presets.json'), JSON.stringify(r, null, 1), 'utf8')
  console.log(r.presets.map(p => p.id + ':' + p.name).join(' | '))
  console.log('sampleKeys', JSON.stringify(r.sample), 'details', JSON.stringify(r.detail), 'layerKeys', JSON.stringify(r.layers))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
