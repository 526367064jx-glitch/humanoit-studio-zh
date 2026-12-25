const { chromium } = require('playwright-core')
const BASE = process.env.BASE
;(async () => {
  const b = await chromium.launch({ channel: 'chromium', headless: true })
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', e => errors.push('pageerror ' + e.message))
  p.on('response', r => { if (r.status() >= 400 && /cloth\//.test(r.url())) errors.push(r.status() + ' ' + r.url()) })
  await p.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => !!window.__studio && !!window.__studio.bridge()?.ready(), null, { timeout: 180000 })
  await p.click('#btn-cloth')
  await p.waitForFunction(() => document.querySelector('#cloth-dialog')?.open === true, null, { timeout: 10000 })
  await p.waitForFunction(() => document.querySelectorAll('.cloth-card').length > 0, null, { timeout: 30000 })
  const n = await p.locator('.cloth-card').count()
  await p.locator('.cloth-card').last().scrollIntoViewIfNeeded()
  await p.waitForTimeout(4000)
  const r = await p.evaluate(() => {
    const imgs = [...document.querySelectorAll('.cloth-card-img img')]
    const byCat = {}
    document.querySelectorAll('.cloth-card-cat').forEach(c => { byCat[c.textContent] = (byCat[c.textContent] || 0) + 1 })
    return { cards: document.querySelectorAll('.cloth-card').length, cardImgs: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length, failed: imgs.filter(i => i.complete && i.naturalWidth === 0).length, categories: byCat }
  })
  const face = await p.evaluate(() => { const btn = [...document.querySelectorAll('button')].find(b => /更多脸型/.test(b.textContent)); return btn ? btn.textContent.trim() : null })
  const title = await p.title()
  console.log(JSON.stringify({ base: BASE, title, cardsBeforeScroll: n, afterScroll: r, faceButton: face, errors }, null, 1))
  await b.close()
  process.exit(errors.length || r.cards !== 43 ? 1 : 0)
})().catch(e => { console.error(e); process.exit(2) })
