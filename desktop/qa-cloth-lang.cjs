// 回归探针：服装库选过分类并关闭 → 切英文（iframe 重载）→ 重开服装库应回到「全部」且默认搭配可见
const path = require('path'), fs = require('fs')
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
  await page.goto(BASE + '/studio.html', { waitUntil: 'load' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 })
  await page.locator('#btn-cloth').click(); await sleep(500)
  await page.locator('#cloth-cats .cloth-chip[data-cat="formal"]').click(); await sleep(250)
  const before = await page.evaluate(() => ({ cat: window.__studio.clothing().state.cat, cards: document.querySelectorAll('#cloth-grid .cloth-card').length }))
  await page.locator('#cloth-done').click(); await sleep(250)
  await page.evaluate(() => window.__studio.setLanguage('en')); await sleep(1500)
  await page.waitForFunction(() => window.__studio.state.ready === true, null, { timeout: 180000 })
  await sleep(500)
  await page.locator('#btn-cloth').click(); await sleep(500)
  await page.waitForFunction(() => window.__studio.clothing().state.layers !== null, null, { timeout: 30000 }).catch(() => {})
  const after = await page.evaluate(() => {
    const q = s => document.querySelector(s)
    return {
      cat: window.__studio.clothing().state.cat, active: window.__studio.clothing().state.activeId,
      title: q('#cloth-title')?.textContent || '', sub: q('.cloth-sub, #cloth-sub')?.textContent || '',
      chip0: q('#cloth-cats .cloth-chip')?.textContent || '',
      card0: q('#cloth-grid .cloth-card .cloth-card-title')?.textContent || '',
      cards: document.querySelectorAll('#cloth-grid .cloth-card').length,
      current: q('#cloth-current')?.textContent || '',
      enNav: q('[data-i18n="clothBtn"]')?.textContent || q('#btn-cloth')?.textContent || ''
    }
  })
  console.log('before', JSON.stringify(before))
  console.log('after ', JSON.stringify(after))
  const ok = after.cat === 'all' && after.cards === 17 && after.card0 === 'Sand workout set' && after.chip0.startsWith('All 17') && /garment layer/.test(after.current)
  console.log(ok ? 'LANG REGRESSION OK' : 'LANG REGRESSION FAIL')
  await browser.close()
  process.exit(ok ? 0 : 2)
})().catch(e => { console.error('PROBE FAILED', e); process.exit(1) })
