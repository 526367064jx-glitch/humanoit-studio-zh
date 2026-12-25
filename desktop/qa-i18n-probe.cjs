// 定点诊断：打开「样式」一级模式，观察汉化 pass 是否执行/报错（node desktop/qa-i18n-probe.cjs）
const path = require('path')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage()
  page.on('console', m => { const t = m.text(); if (/i18n|error|warn/i.test(t) && !/GPU stall|GL Driver/.test(t)) console.log('[console.' + m.type() + ']', t.slice(0, 500)) })
  page.on('pageerror', e => console.log('[pageerror]', e.message))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 })
  await sleep(1500)
  const frame = page.frames().find(f => f !== page.mainFrame())
  const modes = await frame.evaluate(() => [...document.querySelectorAll('.library-entry.mode')].map(e => e.innerText.trim()))
  console.log('modes', JSON.stringify(modes))
  const idx = modes.findIndex(t => /样式|Style/.test(t))
  console.log('样式 mode index', idx)
  const stat = () => frame.evaluate(() => {
    const win = window
    const txt = document.body.innerText || ''
    const words = [...new Set(txt.match(/[A-Za-z][A-Za-z'’-]{2,}/g) || [])]
    return { passes: win.__i18nPasses || 0, muts: win.__i18nMuts || 0, observed: win.__i18nObserved || 0, missing: [...(win.__i18nMissing || [])].length, words: words.slice(0, 60), readyState: document.readyState }
  })
  console.log('before', JSON.stringify(await stat()))
  await frame.evaluate(i => document.querySelectorAll('.library-entry.mode')[i].click(), idx)
  for (const t of [300, 650, 1500, 3000]) { await sleep(t === 300 ? 300 : t - ([300, 650, 1500, 3000][[300, 650, 1500, 3000].indexOf(t) - 1])); const s = await stat(); console.log('t+' + t, JSON.stringify({ passes: s.passes, muts: s.muts, missing: s.missing, nwords: s.words.length })) }
  const subs = await frame.evaluate(() => {
    const g = [...document.querySelectorAll('.subtabs')].find(e => { const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2 })
    return g ? [...g.children].map(c => c.innerText.trim()) : []
  })
  console.log('subs', JSON.stringify(subs))
  const s = await stat(); console.log('sample words', JSON.stringify(s.words))
  await page.screenshot({ path: path.join(__dirname, '.qa-shots', 'probe-style.png') })
  await browser.close()
})().catch(e => { console.error(e); process.exit(2) })
