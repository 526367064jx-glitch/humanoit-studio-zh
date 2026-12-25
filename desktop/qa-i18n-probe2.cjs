// 定点诊断：打开「服装」一级模式，观察 Peak stretch / Contact 文本节点是否被反复重写（node desktop/qa-i18n-probe.cjs clothing）
const path = require('path')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage()
  page.on('console', m => { const t = m.text(); if (/i18n|error/i.test(t) && !/GPU stall|GL Driver/.test(t)) console.log('[console.' + m.type() + ']', t.slice(0, 500)) })
  page.on('pageerror', e => console.log('[pageerror]', e.message))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 })
  await sleep(1500)
  const frame = page.frames().find(f => f !== page.mainFrame())
  const idx = await frame.evaluate(() => [...document.querySelectorAll('.library-entry.mode')].findIndex(e => /服装/.test(e.innerText)))
  console.log('服装 mode index', idx)
  await frame.evaluate(i => document.querySelectorAll('.library-entry.mode')[i].click(), idx)
  const dump = () => frame.evaluate(() => {
    const out = []
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let n
    while ((n = w.nextNode())) {
      const v = n.nodeValue || ''
      if (/Peak stretch|Contact|Damage|Reset|garment|selection/i.test(v)) out.push({ v, parent: (n.parentElement && (n.parentElement.tagName + '.' + String(n.parentElement.className).slice(0, 40))), pe: n.parentElement ? getComputedStyle(n.parentElement).pointerEvents : '' })
    }
    const vis = el => { const b = el.getBoundingClientRect(); return b.width > 2 && b.height > 2 }
    return { passes: window.__i18nPasses || 0, muts: window.__i18nMuts || 0, out, visibleSample: (document.body.innerText.match(/[^\n]*(stretch|拉伸|Contact|接触|Damage|损伤)[^\n]*/gi) || []).slice(0, 12) }
  })
  for (let i = 0; i < 8; i++) { await sleep(400); const d = await dump(); console.log('t+' + (i + 1) * 400, JSON.stringify({ passes: d.passes, muts: d.muts, out: d.out.slice(0, 6), sample: d.visibleSample }).slice(0, 900)) }
  await browser.close()
})().catch(e => { console.error(e); process.exit(2) })
