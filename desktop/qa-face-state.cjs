// QA：更多脸型（24 款命名预设）+ 左下角导入说明/导入素材/人物状态导出与导入
const path = require('path')
const fs = require('fs')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const fails = []
const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + extra : '')); if (!cond) fails.push(name) }

;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 300000 })

  // ① 左下角导入区
  const corner = await page.evaluate(() => ({
    visible: !!document.querySelector('#corner-panel')?.offsetParent,
    text: [...document.querySelectorAll('#corner-panel .corner-buttons button')].map(b => b.textContent.trim()),
    helpHidden: document.querySelector('#corner-help').hidden,
    rect: (() => { const r = document.querySelector('#corner-panel').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight } })()
  }))
  ok('corner panel visible', corner.visible)
  ok('corner buttons text', JSON.stringify(corner.text) === JSON.stringify(['导入说明', '导入素材', '导出状态', '导入状态']), JSON.stringify(corner.text))
  ok('corner help initially hidden', corner.helpHidden === true)
  ok('corner panel at bottom-left', corner.rect.x <= 30 && corner.rect.y + corner.rect.h >= corner.rect.vh - 60 && corner.rect.x + corner.rect.w < corner.rect.vw / 2, JSON.stringify(corner.rect))
  await page.click('#corner-help-btn')
  const help = await page.evaluate(() => ({ hidden: document.querySelector('#corner-help').hidden, text: document.querySelector('#corner-help').innerText }))
  ok('help opens with formats', help.hidden === false && /\.humanoit/.test(help.text) && /\.glb/.test(help.text) && /\.hair/.test(help.text), help.text.slice(0, 40).replace(/\n/g, ' | '))
  await page.click('#corner-help-x')
  ok('help closes', await page.evaluate(() => document.querySelector('#corner-help').hidden) === true)

  // ② 更多脸型对话框
  await page.click('#btn-face-more')
  await page.waitForSelector('#face-dialog[open]')
  const dlg = await page.evaluate(() => ({
    cards: [...document.querySelectorAll('#face-grid .face-card')].map(c => c.dataset.id),
    cats: [...document.querySelectorAll('#face-cats .cloth-chip')].map(c => c.textContent.trim()),
    title: document.querySelector('#face-dialog h2').textContent.trim()
  }))
  ok('face dialog has 24 cards', dlg.cards.length === 24, dlg.cards.length + ': ' + dlg.cards.slice(0, 6).join(','))
  ok('face dialog has 4 tabs', dlg.cats.length === 4, dlg.cats.join(' | '))
  ok('face dialog title', /更多脸型/.test(dlg.title), dlg.title)
  // 分类筛选：时尚轮廓 8 款
  await page.evaluate(() => [...document.querySelectorAll('#face-cats .cloth-chip')].find(c => c.dataset.cat === 'trend').click())
  const trendCount = await page.evaluate(() => document.querySelectorAll('#face-grid .face-card').length)
  ok('group filter trend = 8', trendCount === 8, String(trendCount))
  await page.evaluate(() => [...document.querySelectorAll('#face-cats .cloth-chip')].find(c => c.dataset.cat === 'all').click())

  // 应用「狐系脸」：检查 face.* 控制值
  await page.click('#face-grid .face-card[data-id="fox"]')
  await page.waitForFunction(() => /已应用脸型预设/.test(document.querySelector('#face-status').textContent), null, { timeout: 60000 })
  const afterFox = await page.evaluate(() => {
    const b = window.__studio.bridge(); const info = b.controlInfo(b.controlIds('face.')); const o = {}; for (const id in info) o[id] = info[id].value
    return { values: o, active: document.querySelector('#face-grid .face-card.active')?.dataset.id, toast: document.querySelector('#toast').textContent }
  })
  ok('fox preset applied', afterFox.values['face.cheekbone'] === 12 && afterFox.values['face.eyeTilt'] === 22 && afterFox.values['face.jawWidth'] === -18 && afterFox.values['face.faceWidth'] === -12, JSON.stringify({ c: afterFox.values['face.cheekbone'], t: afterFox.values['face.eyeTilt'], j: afterFox.values['face.jawWidth'] }))
  ok('unspecified face controls reset to 0', afterFox.values['face.earSize'] === 0 && afterFox.values['face.skullDepth'] === 0, `${afterFox.values['face.earSize']}/${afterFox.values['face.skullDepth']}`)
  ok('fox card active', afterFox.active === 'fox')
  // 应用第二款「娃娃系」：验证前一款的 eyeTilt=22 被清零（预设互不残留）
  await page.click('#face-grid .face-card[data-id="doll"]')
  await page.waitForFunction(() => document.querySelector('#face-grid .face-card.active')?.dataset.id === 'doll', null, { timeout: 60000 })
  const afterDoll = await page.evaluate(() => { const b = window.__studio.bridge(); const info = b.controlInfo(b.controlIds('face.')); const o = {}; for (const id in info) o[id] = info[id].value; return o })
  ok('doll preset applied & previous values cleared', afterDoll['face.eyeSize'] === 26 && afterDoll['face.chinLength'] === -26 && afterDoll['face.eyeTilt'] === -4 && afterDoll['face.jawWidth'] === -14, `eyeSize=${afterDoll['face.eyeSize']} eyeTilt=${afterDoll['face.eyeTilt']}`)
  await page.click('#face-done')
  ok('face dialog closes', await page.evaluate(() => !document.querySelector('#face-dialog').open))

  // ③ 人物状态导出（先导出当前娃娃系状态）
  const before = await page.evaluate(() => { const b = window.__studio.bridge(); const info = b.controlInfo(b.controlIds('face.')); const o = {}; for (const id in info) o[id] = info[id].value; o.body0 = b.controlInfo(['body.0'])['body.0'].value; return o })
  const exported = await page.evaluate(() => window.__studio.exportState())
  ok('exportState ok', exported.ok === true && exported.bytes > 1000, JSON.stringify({ ok: exported.ok, bytes: exported.bytes, filename: exported.filename }))
  const buf = Buffer.from(await page.evaluate(() => window.__studio.bridge().exportState().then(r => r.base64)), 'base64')
  ok('exported file is zip', buf.length > 1000 && buf[0] === 0x50 && buf[1] === 0x4b, 'len=' + buf.length)
  fs.writeFileSync(path.join(repo, 'desktop', '.qa-shots', 'qa-state.humanoit'), buf)
  const b64 = buf.toString('base64')

  // ④ 改乱状态 → 导入刚才导出的文件 → 应恢复
  await page.evaluate(() => window.__studio.bridge().setControls([{ id: 'face.cheekbone', value: 55 }, { id: 'face.chinLength', value: 44 }, { id: 'body.0', value: 150 }]))
  await page.waitForFunction(() => window.__studio.bridge().controlInfo(['face.cheekbone'])['face.cheekbone'].value === 55, null, { timeout: 30000 })
  const messed = await page.evaluate(() => { const i = window.__studio.bridge().controlInfo(['face.cheekbone', 'face.chinLength', 'body.0']); return { c: i['face.cheekbone'].value, l: i['face.chinLength'].value, h: i['body.0'].value } })
  ok('state messed before import', messed.c === 55 && messed.l === 44, JSON.stringify(messed))
  const imported = await page.evaluate(async (b64) => {
    const bin = atob(b64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const file = new File([bytes], 'qa-state.humanoit', { type: 'application/zip' })
    const ok = await window.__studio.importState(file)
    return { ok }
  }, b64)
  ok('importState returns true', imported.ok === true, JSON.stringify(imported))
  await page.waitForFunction(() => window.__studio.state.applying === false, null, { timeout: 60000 })
  await page.waitForTimeout(1500)
  const restored = await page.evaluate(() => { const b = window.__studio.bridge(); const info = b.controlInfo(b.controlIds('face.')); const o = {}; for (const id in info) o[id] = info[id].value; o.body0 = b.controlInfo(['body.0'])['body.0'].value; return o })
  const diff = Object.keys(before).filter(k => Math.abs(before[k] - restored[k]) > 0.01)
  ok('face values restored exactly', diff.length === 0, diff.slice(0, 5).map(k => `${k}:${before[k]}→${restored[k]}`).join(', '))
  ok('height restored', Math.abs(restored.body0 - before.body0) < 0.5, `${before.body0} → ${restored.body0}`)

  // ⑤ 导入素材按钮会打开文件选择框（编辑器原生 importAny）
  const fcPromise = page.waitForEvent('filechooser', { timeout: 15000 }).catch(() => null)
  await page.click('#corner-import')
  const fc = await fcPromise
  ok('import button opens file chooser', !!fc)
  if (fc) { await fc.setFiles([]).catch(() => {}) }

  // ⑥ 英文模式下的静态文案
  await page.evaluate(() => window.__studio.setLanguage('en'))
  await page.waitForFunction(() => window.__studio.state.ready === true && window.__studio.state.lang === 'en', null, { timeout: 300000 })
  const en = await page.evaluate(() => ({ btns: [...document.querySelectorAll('#corner-panel .corner-buttons button')].map(b => b.textContent.trim()), faceBtn: document.querySelector('#btn-face-more').textContent.trim() }))
  ok('corner buttons localized (en)', JSON.stringify(en.btns) === JSON.stringify(['Import help', 'Import file', 'Export state', 'Import state']), JSON.stringify(en.btns))
  ok('face more button localized (en)', /More face shapes/.test(en.faceBtn), en.faceBtn)
  await page.click('#btn-face-more'); await page.waitForSelector('#face-dialog[open]')
  const enDlg = await page.evaluate(() => ({ title: document.querySelector('#face-dialog h2').textContent.trim(), first: document.querySelector('#face-grid .face-card')?.innerText.replace(/\n/g, ' | ') }))
  ok('face dialog localized (en)', /More face shapes/.test(enDlg.title) && /Oval/.test(enDlg.first), enDlg.title + ' / ' + enDlg.first.slice(0, 50))
  await page.click('#face-done')

  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' || '))
  console.log(fails.length ? `RESULT FAIL (${fails.length}): ${fails.join(', ')}` : 'RESULT ALL PASS')
  await browser.close()
  process.exit(fails.length ? 1 : 0)
})().catch(e => { console.error('PROBE ERROR', e); process.exit(2) })
