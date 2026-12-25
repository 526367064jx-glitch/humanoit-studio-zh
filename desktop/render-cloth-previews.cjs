// 服装库搭配预览图离线生成器
// 用工作台自己的桥接（wearOutfit + previewImage）在无头 Chromium 里把每套搭配穿到人偶身上，
// 截取 480 高的真实预览图，写到 desktop/cloth-previews/<搭配 id>.jpg，供 public/cloth/ 使用。
// 用法：BASE=http://127.0.0.1:5848 node desktop/render-cloth-previews.cjs [outfitId,outfitId...]
const path = require('path')
const fs = require('fs')
const { pathToFileURL } = require('url')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))

const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUT = process.env.OUT || path.join(repo, 'desktop', 'cloth-previews')
const ONLY = process.argv[2] ? process.argv[2].split(',') : null
fs.mkdirSync(OUT, { recursive: true })
const sleep = ms => new Promise(r => setTimeout(r, ms))

;(async () => {
  const { CLOTH_OUTFITS } = await import(pathToFileURL(path.join(repo, 'src/studio-app/clothing.js')).href)
  const list = ONLY ? CLOTH_OUTFITS.filter(o => ONLY.includes(o.id)) : CLOTH_OUTFITS
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  page.on('pageerror', e => console.log('[pageerror]', String(e.message).slice(0, 200)))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state && window.__studio.state.ready === true, null, { timeout: 300000 })
  await page.waitForFunction(() => !!window.__studio.bridge() && window.__studio.bridge().ready(), null, { timeout: 120000 })
  await sleep(1500)
  const fails = []
  for (const o of list) {
    const t = Date.now()
    try {
      await page.waitForFunction(() => { const c = window.__studio.clothing(); return c && !c.state.busy && c.state.layers != null }, null, { timeout: 60000 }).catch(() => {})
      const res = await page.evaluate(async ids => {
        const b = window.__studio.bridge()
        const r = await b.wearOutfit(ids)
        await new Promise(r => setTimeout(r, 800))
        const img = b.previewImage(480)
        return { n: (r.layers || []).length, img }
      }, o.ids)
      const b64 = String(res.img).split(',')[1]
      const file = path.join(OUT, o.id + '.jpg')
      fs.writeFileSync(file, Buffer.from(b64, 'base64'))
      console.log(`${o.id}: layers=${res.n} ${((Date.now() - t) / 1000).toFixed(1)}s ${fs.statSync(file).size}B`)
    } catch (e) {
      fails.push(o.id)
      console.log(`FAIL ${o.id}: ${String(e.message || e).slice(0, 300)}`)
    }
  }
  console.log(`done ${list.length - fails.length}/${list.length}` + (fails.length ? ` fails=${fails.join(',')}` : ''))
  await browser.close()
  process.exit(fails.length ? 1 : 0)
})().catch(e => { console.error('render-cloth-previews failed:', e); process.exit(2) })
