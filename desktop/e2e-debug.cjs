// 人偶工坊工作台端到端验证（Playwright Chromium，针对桌面版本地服务端）
// 用法：node desktop/e2e-studio.cjs   （BASE 默认 http://127.0.0.1:5890）
const path = require('path')
const fs = require('fs')
const os = require('os')
const repo = path.resolve(__dirname, '..')
const {chromium} = require(path.join(repo, 'node_modules/playwright-core'))

const BASE = process.env.BASE || 'http://127.0.0.1:5890'
const OUT = process.env.OUT || path.join(os.tmpdir(), 'humanoit-e2e')
fs.mkdirSync(OUT, {recursive: true})

const results = []
function check(name, ok, detail = '') {
  results.push({name, ok: !!ok, detail})
  console.log((ok ? '  ✔ ' : '  ✘ ') + name + (detail ? ' — ' + detail : ''))
}
const sleep = ms => new Promise(r => setTimeout(r, ms))

;(async () => {
  const browser = await chromium.launch({channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']})
  const context = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true})
  const page = await context.newPage()
  const logs = []
  page.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver Message/.test(t)) logs.push(`[${m.type()}] ${t}`) })
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message))
  page.on('response', r => { if (r.status() >= 400 || r.status() === 204) logs.push(`[http ${r.status()}] ${r.url()}`) })

  const waitReady = async (timeout = 120000) => {
    await page.waitForFunction(() => window.__studio && window.__studio.state && window.__studio.state.ready === true, null, {timeout})
    await page.waitForFunction(() => !!window.__studio.bridge() && window.__studio.bridge().ready(), null, {timeout: 30000})
    await sleep(1500)
  }
  const frameDoc = async (fn, arg) => page.evaluate(({fn, arg}) => {
    const w = document.querySelector('#editor').contentWindow
    return eval('(' + fn + ')')(w, arg)
  }, {fn: fn.toString(), arg})

  console.log('打开', BASE + '/studio.html')
  await page.goto(BASE + '/studio.html', {waitUntil: 'domcontentloaded'})
  await waitReady()

  // 1. 就绪与中文
  const initial = await page.evaluate(() => ({
    title: document.title, lang: document.documentElement.lang,
    bodyId: window.__studio.state.bodyId, faceId: window.__studio.state.faceId,
    values: window.__studio.state.values,
    preview: (() => { const img = document.querySelector('#preview-img'); return {has: img.classList.contains('has'), w: img.naturalWidth, h: img.naturalHeight, len: img.src.length} })(),
    bodyCount: window.__studio.state.catalog?.body?.templates?.length, faceCount: window.__studio.state.catalog?.face?.templates?.length,
    headerText: document.querySelector('#topbar')?.innerText.replace(/\s+/g, ' ')
  }))
  check('工作台加载就绪', initial.bodyId !== undefined, JSON.stringify(initial.values))
  check('身材模板 25 个、脸型模板 25 个', initial.bodyCount === 25 && initial.faceCount === 25, `${initial.bodyCount}/${initial.faceCount}`)
  check('顶栏为中文', /人偶工坊/.test(initial.headerText) && /导出图片/.test(initial.headerText) && /录制视频/.test(initial.headerText), initial.headerText)
  check('实时预览已生成', initial.preview.has && initial.preview.w > 100, JSON.stringify(initial.preview))
  const initialPreview = await page.evaluate(() => document.querySelector('#preview-img').src)

  // 2. 套用身材模板（高大 · 丰腴）与脸型模板（长雅 · 丰满）
  const picks = await page.evaluate(() => {
    const cat = window.__studio.state.catalog
    const body = cat.body.templates.find(t => t.row === 4 && t.col === 4) || cat.body.templates[cat.body.templates.length - 1]
    const face = cat.face.templates.find(t => t.row === 4 && t.col === 4) || cat.face.templates[cat.face.templates.length - 1]
    return {body: {id: body.id, name: body.name, values: body.values}, face: {id: face.id, name: face.name, values: face.values}}
  })
  console.log('  选中模板：', picks.body.name, picks.body.id, '/', picks.face.name, picks.face.id)
  const t0 = Date.now()
  await page.evaluate((id) => document.querySelector('.matrix .cell[data-id="' + id + '"]').click(), picks.body.id)
  for (let i = 0; i < 12; i++) {
    await sleep(1000)
    const st = await page.evaluate(() => ({bodyId: window.__studio.state.bodyId, h: window.__studio.state.values.height, toast: document.querySelector('#toast,#studio-toast,.toast')?.textContent || ''}))
    console.log('poll', Date.now() - t0, JSON.stringify(st), '| logs:', logs.filter(l => /studio-debug|error|Error/.test(l)).map(l => l.slice(0, 80)).join(' / '))
  }
  await browser.close(); process.exit(0)
})().catch(e => { console.error('DBG FAIL', e); process.exit(2) })
