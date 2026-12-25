// 勘察：导出编辑器当前全部 face.* 控制项（id、当前值、范围、中文标签），供编写面部命名预设使用。
const path = require('path')
const fs = require('fs')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 300000 })
  const out = await page.evaluate(() => {
    const b = window.__studio.bridge()
    const ids = b.controlIds('face.')
    const info = b.controlInfo(ids)
    return { ids, info }
  })
  fs.writeFileSync(path.join(repo, 'desktop', '.qa-shots', 'face-controls.json'), JSON.stringify(out, null, 1))
  console.log('count=' + out.ids.length)
  for (const id of out.ids) {
    const i = out.info[id]
    console.log(`${id} | ${i ? `${i.label} | ${i.value} [${i.min}..${i.max} step ${i.step}] ${i.unit}` : 'no-info'}`)
  }
  await browser.close()
  process.exit(0)
})().catch(e => { console.error(e); process.exit(2) })
