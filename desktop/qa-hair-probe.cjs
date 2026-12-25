// 定点诊断：点击「齐肩·卷发」发型格子，观察应用耗时/报错（node desktop/qa-hair-probe.cjs）
const path = require('path')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
  page.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) console.log('[console.' + m.type() + ']', t.slice(0, 400)) })
  page.on('pageerror', e => console.log('[pageerror]', e.message.slice(0, 500)))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true && !!window.__studio.bridge() && window.__studio.bridge().ready(), null, { timeout: 240000 })
  await sleep(1500)
  const info = await page.evaluate(() => {
    const h = window.__studio.state.hair
    return { n: h.templates.length, rows: h.rows.map(r => r.label), cols: h.cols.map(c => c.name), pick: h.templates.find(t => t.row === h.rows[4].id && t.col === h.cols[2].id) }
  })
  console.log('catalog', JSON.stringify({ n: info.n, rows: info.rows, cols: info.cols }), 'pick', JSON.stringify(info.pick).slice(0, 400))
  const t0 = Date.now()
  await page.evaluate(id => { const el = document.querySelector('.matrix[data-kind="hair"] .hair-cell[data-id="' + id + '"]'); if (!el) throw new Error('cell not found ' + id); el.click() }, info.pick.id)
  for (let i = 0; i < 50; i++) {
    await sleep(1000)
    const s = await page.evaluate(() => ({ hairId: window.__studio.state.hairId, applying: window.__studio.state.applying, toast: document.querySelector('#toast')?.textContent || '', sel: document.querySelector('.matrix[data-kind="hair"] .hair-cell.selected')?.dataset.id || null }))
    console.log('t+' + ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(s))
    if (s.hairId === info.pick.id && !s.applying) break
  }
  // 直接再调一次 bridge，测量纯应用耗时（若上面已完成则只做诊断用）
  const t1 = Date.now()
  try { const r = await page.evaluate(async id => await window.__studio.bridge().applyTemplate('hair', id), 'mx-shoulder-straight'); console.log('direct apply', JSON.stringify(r).slice(0, 300), 'took', Date.now() - t1, 'ms') } catch (e) { console.log('direct apply failed after', Date.now() - t1, 'ms:', e.message.slice(0, 300)) }
  await browser.close()
})().catch(e => { console.error('PROBE ERROR', e.message); process.exit(2) })
