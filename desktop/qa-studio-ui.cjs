// 工作台 UI 改造巡检（Playwright Chromium，针对 dev server）
// 用法：node desktop/qa-studio-ui.cjs   （BASE 默认 http://127.0.0.1:5848）
const path = require('path')
const fs = require('fs')
const repo = path.resolve(__dirname, '..')
const {chromium} = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUT = process.env.OUT || path.join(__dirname, '.qa-shots')
fs.mkdirSync(OUT, {recursive: true})
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function inspectViewport(browser, width, height, tag) {
  const context = await browser.newContext({viewport: {width, height}})
  const page = await context.newPage()
  const logs = []
  page.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver Message/.test(t)) logs.push(`[${m.type()}] ${t}`) })
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message))
  await page.goto(BASE + '/studio.html', {waitUntil: 'domcontentloaded'})
  await page.waitForFunction(() => window.__studio && window.__studio.state && window.__studio.state.ready === true, null, {timeout: 180000})
  await page.waitForFunction(() => !!window.__studio.bridge() && window.__studio.bridge().ready(), null, {timeout: 60000})
  await sleep(1500)
  await page.screenshot({path: path.join(OUT, `studio-${tag}.png`)})

  const info = await page.evaluate(() => {
    const r = el => { if (!el) return null; const b = el.getBoundingClientRect(); return {x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), sw: el.scrollWidth, sh: el.scrollHeight, cw: el.clientWidth, ch: el.clientHeight} }
    const matrices = {}
    for (const kind of ['body', 'face', 'hair']) {
      const host = document.querySelector('#lib-' + kind + '-matrix')
      const cells = [...host.querySelectorAll('.cell')]
      matrices[kind] = {
        rect: r(host), cells: cells.length,
        cols: getComputedStyle(host).gridTemplateColumns.split(' ').length - 1,
        rows: getComputedStyle(host).gridTemplateRows.split(' ').length - 1,
        clipped: cells.filter(c => { const n = c.querySelector('.cell-name'); return n && (n.scrollWidth > n.clientWidth + 1 || c.scrollHeight > c.clientHeight + 1) }).length,
        cell: cells[0] ? r(cells[0]) : null,
        fontSize: cells[0] ? getComputedStyle(cells[0].querySelector('.cell-name')).fontSize : null,
        corner: host.querySelector('.corner')?.innerText.replace(/\s+/g, ' '),
        rowHeads: [...host.querySelectorAll('.row-head')].map(e => e.innerText.replace(/\s+/g, ' ')),
        colHeads: [...host.querySelectorAll('.col-head')].map(e => e.innerText.replace(/\s+/g, ' ')),
        sampleNames: [cells[0], cells[Math.floor(cells.length / 2)], cells[cells.length - 1]].filter(Boolean).map(c => c.innerText.replace(/\s+/g, ' ')),
        selected: host.querySelectorAll('.cell.selected').length,
      }
    }
    const sectionRects = {}
    for (const s of document.querySelectorAll('#library-pane .lib-block')) sectionRects[s.dataset.kind] = r(s)
    const attrInfo = [...document.querySelectorAll('#attributes .attr')].map(a => ({key: a.dataset.key || a.id, rect: r(a), output: a.querySelector('output')?.textContent, btns: [...a.querySelectorAll('.step-btn')].map(b => b.textContent + (b.disabled ? '(dis)' : ''))}))
    const outerText = document.body.innerText.replace(/\s+/g, ' ')
    const outerEnglish = [...new Set((outerText.match(/[A-Za-z][A-Za-z-]{2,}/g) || []))]
    return {
      topbar: r(document.querySelector('#topbar')), attributes: r(document.querySelector('#attributes')), work: r(document.querySelector('#work')),
      editor: r(document.querySelector('#editor')), previewPane: !!document.querySelector('#preview-pane'), previewImg: !!document.querySelector('#preview-img'),
      library: r(document.querySelector('#library-pane')), sections: sectionRects, matrices, attrInfo,
      viewHint: document.querySelector('.view-hint')?.textContent, libClose: r(document.querySelector('#lib-close')),
      outerEnglish, bodyClass: document.body.className, htmlFontSize: getComputedStyle(document.documentElement).fontSize,
    }
  })
  const frame = page.frames().find(f => f !== page.mainFrame())
  const missing = frame ? await frame.evaluate(() => ({missing: [...(window.__i18nMissing || [])], lang: document.documentElement.lang, dataset: document.documentElement.className, hint: document.querySelector('.viewport-keys')?.innerText.replace(/\s+/g, ' ')})) : null
  await context.close()
  return {info, missing, logs}
}

;(async () => {
  const browser = await chromium.launch({channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
  for (const [w, h, tag] of [[1920, 1080, '1920'], [1440, 900, '1440'], [1366, 768, '1366']]) {
    const res = await inspectViewport(browser, w, h, tag)
    console.log(`\n===== ${w}x${h} =====`)
    console.log(JSON.stringify(res.info, null, 1))
    console.log('MISSING i18n:', JSON.stringify(res.missing))
    console.log('LOGS:', JSON.stringify(res.logs.slice(0, 30), null, 1))
    fs.writeFileSync(path.join(OUT, `inspect-${tag}.json`), JSON.stringify(res, null, 1))
  }
  await browser.close()
})().catch(e => { console.error(e); process.exit(2) })
