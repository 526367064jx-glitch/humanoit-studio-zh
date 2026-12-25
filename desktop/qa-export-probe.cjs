// 定点诊断：导出 PNG 为什么没在 90s 内触发下载（node desktop/qa-export-probe.cjs [hair]）
const path = require('path')
const fs = require('fs')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUT = path.join(repo, 'desktop', '.qa-shots')
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const wantHair = process.argv.includes('hair')
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const page = await ctx.newPage()
  page.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver|vite/.test(t)) console.log('[console.' + m.type() + ']', t.slice(0, 300)) })
  page.on('pageerror', e => console.log('[pageerror]', e.message.slice(0, 300)))
  page.on('download', d => console.log('[download event]', d.suggestedFilename()))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true && !!window.__studio.bridge() && window.__studio.bridge().ready(), null, { timeout: 240000 })
  if (wantHair) {
    const id = await page.evaluate(() => { const h = window.__studio.state.hair; return h.templates.find(t => t.row === h.rows[4].id && t.col === h.cols[2].id).id })
    const t = Date.now(); await page.evaluate(id => document.querySelector('.matrix[data-kind="hair"] .hair-cell[data-id="' + id + '"]').click(), id)
    await page.waitForFunction(id => window.__studio.state.hairId === id && !window.__studio.state.applying, id, { timeout: 120000 })
    console.log('hair applied in', ((Date.now() - t) / 1000).toFixed(1), 's')
    await sleep(1000)
  }
  // 直接桥接测一次 512 与 1024 的耗时
  for (const size of [512, 1024]) {
    const t = Date.now()
    try { const r = await page.evaluate(s => window.__studio.bridge().exportPng(s, false).then(r => ({ type: r.type, bytes: r.bytes, len: r.base64.length })), size); console.log('bridge.exportPng(' + size + ')', JSON.stringify(r), 'took', ((Date.now() - t) / 1000).toFixed(1), 's') } catch (e) { console.log('bridge.exportPng(' + size + ') FAILED after', ((Date.now() - t) / 1000).toFixed(1), 's:', e.message.slice(0, 300)) }
  }
  // 再走 UI
  await page.click('#btn-export')
  await page.waitForFunction(() => document.querySelector('#export-dialog').open === true, null, { timeout: 5000 })
  await page.selectOption('#export-size', '1024')
  const t = Date.now()
  await page.click('#export-go')
  let got = null
  page.once('download', async d => { got = d; await d.saveAs(path.join(OUT, 'probe-export.png')).catch(() => {}) })
  for (let i = 0; i < 60; i++) {
    await sleep(1000)
    const st = await page.evaluate(() => ({ status: document.querySelector('#export-status')?.textContent, disabled: document.querySelector('#export-go').disabled, exporting: window.__studio.state.exporting }))
    if (i % 3 === 0 || got || /失败|完成|Done|Failed/.test(st.status || '')) console.log('t+' + ((Date.now() - t) / 1000).toFixed(1) + 's', JSON.stringify(st), got ? 'DOWNLOADED' : '')
    if (got || /失败|Failed|错误/.test(st.status || '')) break
    if (/完成|Done/.test(st.status || '') && st.disabled === false) { await sleep(2500); if (got) break }
  }
  console.log('download event received:', !!got, got ? got.suggestedFilename() : '')
  await browser.close()
})().catch(e => { console.error('PROBE ERROR', e.message); process.exit(2) })
