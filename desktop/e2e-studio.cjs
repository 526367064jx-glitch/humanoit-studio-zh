// 人偶工坊工作台端到端验证（Playwright Chromium，针对本地服务端）
// 用法：BASE=http://127.0.0.1:5848 node desktop/e2e-studio.cjs
// 覆盖：三块模板矩阵同屏布局、顶部六项属性 −/+ 步进、身材/脸型/发型矩阵套用与联动、
//       撤销重做、右键拖拽旋转三维视角、左键平移、重置视角、导出 PNG、录制 WebM、
//       中英切换、iframe 汉化残留、AI 抽屉与设置入口。
const path = require('path')
const fs = require('fs')
const os = require('os')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))

const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUT = process.env.OUT || path.join(os.tmpdir(), 'humanoit-e2e')
fs.mkdirSync(OUT, { recursive: true })

const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail })
  console.log((ok ? '  ✔ ' : '  ✘ ') + name + (detail ? ' — ' + detail : ''))
}
const sleep = ms => new Promise(r => setTimeout(r, ms))

;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const page = await context.newPage()
  const logs = []
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/GPU stall|GL Driver Message/.test(t)) logs.push('[console] ' + t.slice(0, 300)) })
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message.slice(0, 300)))
  page.on('response', r => { if (r.status() >= 400 || r.status() === 204) logs.push(`[http ${r.status()}] ${r.url()}`) })

  const waitReady = async (timeout = 180000) => {
    await page.waitForFunction(() => window.__studio && window.__studio.state && window.__studio.state.ready === true, null, { timeout })
    await page.waitForFunction(() => !!window.__studio.bridge() && window.__studio.bridge().ready(), null, { timeout: 60000 })
    await sleep(1500)
  }
  const frameDoc = async (fn, arg) => page.evaluate(({ fn, arg }) => {
    const w = document.querySelector('#editor').contentWindow
    return (0, eval)('(' + fn + ')')(w, arg)
  }, { fn: fn.toString(), arg })
  const APP_IDS = { height: 'body.0', build: 'body.27', muscle: 'body.29', feminine: 'body.28', faceWidth: 'face.faceWidth', faceLength: 'face.chinLength' }
  const waitControl = async (id, expected, tol = 0.006, timeout = 40000) => {
    await page.waitForFunction(({ id, expected, tol }) => {
      const b = window.__studio.bridge(); if (!b) return false
      const c = b.controls([id]); const v = c && c[id]
      return typeof v === 'number' && Math.abs(v - expected) <= tol && window.__studio.state.applying === false
    }, { id, expected, tol }, { timeout })
  }

  console.log('打开', BASE + '/studio.html')
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await waitReady()
  // 初始全身取景（未套用任何模板前的默认机位）。套用发型模板后编辑器会自动聚焦头部特写，
  // 因此「重置视角」应该回到这里的初始全身机位，而不是套发型后的头部特写。
  const viewInit = await frameDoc(w => w.__humanoitStudio.view())

  // ---------- 1. 布局与结构 ----------
  const initial = await page.evaluate(() => {
    const R = el => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), top: Math.round(b.top), bottom: Math.round(b.bottom) } }
    const ed = document.querySelector('#editor'), lib = document.querySelector('#library-pane')
    const blocks = [...document.querySelectorAll('#library-pane .lib-block')]
    const matrices = {}
    for (const kind of ['body', 'face', 'hair']) {
      const m = document.querySelector('#lib-' + kind + '-matrix')
      const cells = [...m.querySelectorAll('.cell')]
      const names = cells.map(c => c.querySelector('.cell-name'))
      matrices[kind] = {
        rows: m.querySelectorAll('.row-head').length, cols: m.querySelectorAll('.col-head').length, cells: cells.length,
        rowHeads: [...m.querySelectorAll('.row-head')].map(e => e.innerText.replace(/\s+/g, ' ').trim()),
        colHeads: [...m.querySelectorAll('.col-head')].map(e => e.textContent.trim()),
        names: names.map(n => n.textContent.trim()),
        empty: cells.filter(c => !c.dataset.id).length,
        clipped: names.filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.textContent),
        ids: cells.map(c => c.dataset.id),
        rect: R(m)
      }
    }
    return {
      title: document.title, lang: document.documentElement.lang, values: window.__studio.state.values,
      counts: { body: window.__studio.state.catalog?.body?.templates?.length, face: window.__studio.state.catalog?.face?.templates?.length, hair: window.__studio.state.hair?.templates?.length },
      editor: R(ed), lib: R(lib), blocks: blocks.map(b => ({ kind: b.dataset.kind, ...R(b) })),
      matrices, viewport: { w: innerWidth, h: innerHeight },
      previewPane: !!document.querySelector('#preview-pane, #preview-img, #live-preview, #preview'),
      hint: document.querySelector('.view-hint')?.textContent.trim() || '',
      attrs: [...document.querySelectorAll('#attr-sliders .attr')].map(a => ({
        label: a.querySelector('label')?.textContent.trim(),
        out: a.querySelector('output')?.textContent.trim(),
        top: Math.round(a.getBoundingClientRect().top),
        buttons: [...a.querySelectorAll('.step-btn')].map(b => ({ text: b.textContent, aria: b.getAttribute('aria-label'), title: b.title, disabled: b.disabled })),
        input: { id: a.querySelector('input')?.id, min: a.querySelector('input')?.min, max: a.querySelector('input')?.max, step: a.querySelector('input')?.step }
      })),
      topbar: document.querySelector('#topbar')?.innerText.replace(/\s+/g, ' ')
    }
  })
  check('工作台加载就绪且界面为中文', initial.lang === 'zh-CN' && /人偶工坊/.test(initial.title) && /导出图片/.test(initial.topbar || '') && /AI 助手/.test(initial.topbar || ''), `${initial.title} · ${initial.topbar?.slice(0, 90)}`)
  check('身材 25 / 脸型 25 / 发型 40 三张矩阵同时渲染', initial.counts.body === 25 && initial.counts.face === 25 && initial.counts.hair === 40 && initial.matrices.body.cells === 25 && initial.matrices.face.cells === 25 && initial.matrices.hair.cells === 40,
    `模板 ${initial.counts.body}/${initial.counts.face}/${initial.counts.hair} · 格子 ${initial.matrices.body.cells}/${initial.matrices.face.cells}/${initial.matrices.hair.cells}`)
  const M = initial.matrices
  check('矩阵行列头正确（身材 5×5 / 脸型 5×5 / 发型 8 长度×5 卷度）',
    M.body.rows === 5 && M.body.cols === 5 && M.face.rows === 5 && M.face.cols === 5 && M.hair.rows === 8 && M.hair.cols === 5 &&
    M.hair.rowHeads.join('|') === '超短|短发|齐耳|齐颌|齐肩|过肩|及胸|及腰' && M.hair.colHeads.join('|') === '直发|微卷发|卷发|小卷发|爆卷' &&
    M.body.colHeads.join('|') === '清瘦|苗条|匀称|丰润|丰腴' && M.face.colHeads.join('|') === '窄瘦|清瘦|标准|圆润|丰满',
    `发型行【${M.hair.rowHeads.join('、')}】列【${M.hair.colHeads.join('、')}】· 身材列【${M.body.colHeads.join('、')}】· 脸型行【${M.face.rowHeads.map(s => s.replace(/\s*\d+\s*$/, '')).join('、')}】`)
  const hairNamesOk = M.hair.names.every((n, i) => n === `${M.hair.rowHeads[i / 5 | 0].replace(/\s*\d+\s*$/, '')}·${M.hair.colHeads[i % 5]}`)
  check('矩阵格子文案与行列坐标一致且无裁切/无空缺', hairNamesOk && M.hair.empty === 0 && M.body.empty === 0 && M.face.empty === 0 && M.hair.clipped.length === 0 && M.body.clipped.length === 0 && M.face.clipped.length === 0 && new Set(M.hair.ids).size === 40,
    `发型样例【${M.hair.names.slice(0, 7).join('、')}…${M.hair.names.slice(-2).join('、')}】· 裁切 ${M.hair.clipped.length}/${M.body.clipped.length}/${M.face.clipped.length}`)
  const hb = initial.blocks.map(b => b.h)
  const heightsEqual = Math.max(...hb) - Math.min(...hb) <= 3
  const allVisible = initial.blocks.every(b => b.top >= 0 && b.bottom <= initial.viewport.h + 0.5)
  check('三块模板库各占 1/3 高度、同屏完整可见', initial.blocks.length === 3 && heightsEqual && allVisible, `块高 ${hb.join(' / ')}px · 底边 ${initial.blocks.map(b => b.bottom).join('/')} ≤ 视口 ${initial.viewport.h}`)
  check('已移除左侧实时预览面板，编辑器占满左侧', initial.previewPane === false && initial.editor.x + initial.editor.w <= initial.lib.x && initial.editor.w > 800 && initial.editor.h > 500, `编辑器 ${initial.editor.w}×${initial.editor.h} @x=${initial.editor.x} · 模板库 x=${initial.lib.x} w=${initial.lib.w}`)
  check('视角提示含右键旋转说明', /右键拖动旋转三维视角/.test(initial.hint), initial.hint)
  const labels = initial.attrs.map(a => a.label)
  const attrRows = new Set(initial.attrs.map(a => a.top)).size
  const attrOk = initial.attrs.length === 6 && labels.join('|') === '身高|胖瘦|肌肉量|女性化|脸宽|脸长' && attrRows === 1 &&
    initial.attrs.every(a => a.buttons.length === 2 && a.buttons[0].text === '−' && a.buttons[1].text === '+' && /减小/.test(a.buttons[0].aria || '') && /增大/.test(a.buttons[1].aria || '') && /减小|增大/.test(a.buttons[0].title) && /减小|增大/.test(a.buttons[1].title))
  check('顶部 6 个属性各带 −/+ 步进按钮且单行排布', attrOk, `${labels.join('、')} · 行数 ${attrRows} · 首项 ${JSON.stringify(initial.attrs[0]?.buttons)}`)

  // ---------- 2. 顶部 −/+ 步进（六个属性） ----------
  const stepFails = []
  for (let i = 0; i < 6; i++) {
    const key = ['height', 'build', 'muscle', 'feminine', 'faceWidth', 'faceLength'][i]
    const step = Number(initial.attrs[i].input.step)
    const before = await page.evaluate(k => window.__studio.state.values[k], key)
    const outBefore = await page.evaluate(i => document.querySelectorAll('#attr-sliders .attr')[i].querySelector('output').textContent, i)
    await page.evaluate(i => document.querySelectorAll('#attr-sliders .attr')[i].querySelectorAll('.step-btn')[1].click(), i)
    const upExp = Math.round((before + step) * 1e4) / 1e4
    let upOk = true
    try { await waitControl(APP_IDS[key], upExp) } catch { upOk = false }
    const afterUp = await page.evaluate(({ key, i }) => ({ value: window.__studio.state.values[key], out: document.querySelectorAll('#attr-sliders .attr')[i].querySelector('output').textContent }), { key, i })
    await page.evaluate(i => document.querySelectorAll('#attr-sliders .attr')[i].querySelectorAll('.step-btn')[0].click(), i)
    let downOk = true
    try { await waitControl(APP_IDS[key], before) } catch { downOk = false }
    const afterDown = await page.evaluate(({ key, i }) => ({ value: window.__studio.state.values[key], out: document.querySelectorAll('#attr-sliders .attr')[i].querySelector('output').textContent }), { key, i })
    const ok = upOk && downOk && Math.abs(afterUp.value - upExp) <= 0.006 && afterUp.out !== outBefore && Math.abs(afterDown.value - before) <= 0.006 && afterDown.out === outBefore
    if (!ok) stepFails.push(`${key}: ${before}→+→${afterUp.value}（期望 ${upExp}，显示 ${outBefore}→${afterUp.out}）→−→${afterDown.value}（期望 ${before}，显示 ${afterDown.out}）`)
  }
  check('6 个属性的 − / + 步进按钮均生效、步长正确、− 可复原', stepFails.length === 0, stepFails.length ? stepFails.join('; ') : '身高 ±0.5 cm、胖瘦/肌肉量/女性化 ±0.01、脸宽/脸长 ±1，逐个点按并与编辑器实际值比对')

  // ---------- 3. 身材 / 脸型 / 发型 模板矩阵点击套用 ----------
  const picks = await page.evaluate(() => {
    const cat = window.__studio.state.catalog
    const hair = window.__studio.state.hair
    const body = cat.body.templates.find(t => t.row === 4 && t.col === 4) || cat.body.templates[cat.body.templates.length - 1]
    const face = cat.face.templates.find(t => t.row === 4 && t.col === 4) || cat.face.templates[cat.face.templates.length - 1]
    const ht = hair.templates.find(t => t.row === hair.rows[4].id && t.col === hair.cols[2].id)
    return {
      body: { id: body.id, name: body.name, values: body.values }, face: { id: face.id, name: face.name, values: face.values },
      hair: { id: ht.id, name: ht.name, row: hair.rows[4].label, col: hair.cols[2].name }
    }
  })
  console.log('  选中模板：', picks.body.name, picks.body.id, '/', picks.face.name, picks.face.id, '/', picks.hair.name, picks.hair.id)
  const shot0 = await page.evaluate(() => window.__studio.bridge().previewImage(420))
  await page.evaluate(id => document.querySelector('.matrix[data-kind="body"] .cell[data-id="' + id + '"]').click(), picks.body.id)
  await page.waitForFunction(id => window.__studio.state.bodyId === id && window.__studio.state.applying === false, picks.body.id, { timeout: 40000 })
  await sleep(900)
  let v = await page.evaluate(() => window.__studio.state.values)
  const bodyUi = await page.evaluate(() => ({ toast: document.querySelector('#toast')?.textContent, selected: document.querySelector('.matrix[data-kind="body"] .cell.selected')?.dataset.id, out: document.querySelector('#out-height')?.textContent }))
  const shot1 = await page.evaluate(() => window.__studio.bridge().previewImage(420))
  check('点击身材矩阵模板立即套用', Math.abs(v.height - picks.body.values['body.0']) < 0.01 && Math.abs(v.build - picks.body.values['body.27']) < 0.01 && bodyUi.selected === picks.body.id && (bodyUi.toast || '').includes('已应用身材模板') && (bodyUi.toast || '').includes(picks.body.name),
    `身高 ${v.height} 胖瘦 ${v.build}（模板 ${picks.body.values['body.0']} / ${picks.body.values['body.27']}）· 选中=${bodyUi.selected} · 提示=${bodyUi.toast} · 顶栏身高=${bodyUi.out}`)
  check('套用身材模板后编辑器画面更新', shot1 !== shot0 && shot1.length > 5000, `previewImage ${shot0.length}→${shot1.length} 字符`)

  await page.evaluate(id => document.querySelector('.matrix[data-kind="face"] .cell[data-id="' + id + '"]').click(), picks.face.id)
  await page.waitForFunction(id => window.__studio.state.faceId === id && window.__studio.state.applying === false, picks.face.id, { timeout: 40000 })
  await sleep(700)
  v = await page.evaluate(() => window.__studio.state.values)
  const faceUi = await page.evaluate(() => ({ toast: document.querySelector('#toast')?.textContent, selected: document.querySelector('.matrix[data-kind="face"] .cell.selected')?.dataset.id }))
  const fat = Number(picks.body.values['body.27']) || 0
  const clamp100 = n => Math.max(-100, Math.min(100, n))
  const expFaceWidth = clamp100(picks.face.values['face.faceWidth'] + Math.round(fat * 18))
  const expFaceLength = picks.face.values['face.chinLength']
  check('点击脸型矩阵模板立即套用（含体脂面部联动）', Math.abs(v.faceWidth - expFaceWidth) < 0.01 && Math.abs(v.faceLength - expFaceLength) < 0.01 && faceUi.selected === picks.face.id && (faceUi.toast || '').includes('已应用脸型模板') && (faceUi.toast || '').includes(picks.face.name),
    `脸宽 ${v.faceWidth}（模板 ${picks.face.values['face.faceWidth']} + 体脂 ${fat} 联动 → ${expFaceWidth}）· 脸长 ${v.faceLength}（期望 ${expFaceLength}）· 提示=${faceUi.toast}`)

  const shot2 = await page.evaluate(() => window.__studio.bridge().previewImage(420))
  await page.evaluate(id => document.querySelector('.matrix[data-kind="hair"] .hair-cell[data-id="' + id + '"]').click(), picks.hair.id)
  await page.waitForFunction(id => window.__studio.state.hairId === id && window.__studio.state.applying === false, picks.hair.id, { timeout: 60000 })
  await sleep(1000)
  const hairUi = await page.evaluate(() => ({ hairId: window.__studio.state.hairId, toast: document.querySelector('#toast')?.textContent, selected: document.querySelector('.matrix[data-kind="hair"] .hair-cell.selected')?.dataset.id, title: document.querySelector('.matrix[data-kind="hair"] .hair-cell.selected')?.title }))
  const shot3 = await page.evaluate(() => window.__studio.bridge().previewImage(420))
  check('点击发型矩阵模板立即套用（齐肩·卷发）', hairUi.hairId === picks.hair.id && hairUi.selected === picks.hair.id && ((hairUi.toast || '').includes('已应用发型模板') || (hairUi.toast || '').includes('已换上真实发丝发型')) && (hairUi.toast || '').includes(picks.hair.name),
    `${picks.hair.name}（${picks.hair.id}）· 提示=${hairUi.toast} · 提示文本=${String(hairUi.title).slice(0, 60)}`)
  check('套用发型模板后编辑器画面更新', shot3 !== shot2 && shot3.length > 5000, `previewImage ${shot2.length}→${shot3.length} 字符`)
  await page.screenshot({ path: path.join(OUT, 'studio-main.png'), timeout: 120000 })

  // ---------- 4. 滑块微调 → 解除模板绑定 → 撤销 / 重做 ----------
  await page.evaluate(() => {
    const el = document.querySelector('#attr-height'); el.value = '171'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await waitControl('body.0', 171)
  await sleep(400)
  const afterSlider = await page.evaluate(() => ({ bodyId: window.__studio.state.bodyId, out: document.querySelector('#out-height')?.textContent }))
  check('拖动身高滑块生效并解除身材模板绑定', afterSlider.bodyId === null && afterSlider.out === '171.0 cm', `顶栏显示 ${afterSlider.out} · bodyId=${afterSlider.bodyId}`)
  await page.click('#btn-undo')
  await waitControl('body.0', picks.body.values['body.0'])
  await sleep(500)
  const undone = await page.evaluate(() => ({ height: window.__studio.state.values.height, bodyId: window.__studio.state.bodyId }))
  check('撤销恢复身高（并重新识别回身材模板）', Math.abs(undone.height - picks.body.values['body.0']) < 0.01, `身高 ${undone.height} · 识别模板=${undone.bodyId}`)
  await page.click('#btn-redo')
  await waitControl('body.0', 171)
  await sleep(300)
  v = await page.evaluate(() => window.__studio.state.values)
  check('重做回到微调值', Math.abs(v.height - 171) < 0.01, `身高 ${v.height}`)
  await page.click('#btn-undo')
  await waitControl('body.0', picks.body.values['body.0'])
  await sleep(500)

  // ---------- 5. 编辑器内右键拖拽旋转三维视角 / 左键平移 / 重置视角 ----------
  const edBox = await page.evaluate(() => { const b = document.querySelector('#editor').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })
  const cx = Math.round(edBox.x + edBox.w * 0.5), cy = Math.round(edBox.y + edBox.h * 0.52)
  const view0 = await frameDoc(w => w.__humanoitStudio.view())
  check('编辑器视角桥接可用（view 返回方位角/俯仰角/距离）', !!(view0 && typeof view0.azimuth === 'number' && view0.buttons), JSON.stringify({ az: view0?.azimuth?.toFixed(3), polar: view0?.polar?.toFixed(3), dist: view0?.distance?.toFixed(3), buttons: view0?.buttons }))
  await page.mouse.move(cx, cy)
  await page.mouse.down({ button: 'right' })
  for (let s = 1; s <= 14; s++) { await page.mouse.move(cx + Math.round(s * 9), cy + Math.round(s * 1), { steps: 1 }); await sleep(25) }
  await page.mouse.up({ button: 'right' })
  await sleep(400)
  const view1 = await frameDoc(w => w.__humanoitStudio.view())
  const dAz = Math.abs(view1.azimuth - view0.azimuth), dPol = Math.abs(view1.polar - view0.polar), dDist = Math.abs(view1.distance - view0.distance)
  const rotOk = (dAz > 0.05 || dPol > 0.03) && view1.distance > 0 && dDist / view0.distance < 0.02 && view1.buttons && view1.buttons.RIGHT === 0
  check('在编辑器内按住右键拖拽可旋转三维视角（距离不变，右键状态复位）', rotOk, `方位角 ${(view0.azimuth * 180 / Math.PI).toFixed(1)}°→${(view1.azimuth * 180 / Math.PI).toFixed(1)}°（Δ${(dAz * 180 / Math.PI).toFixed(1)}°）· 俯仰 ${(view0.polar * 180 / Math.PI).toFixed(1)}°→${(view1.polar * 180 / Math.PI).toFixed(1)}° · 距离 ${view0.distance.toFixed(3)}→${view1.distance.toFixed(3)} · buttons.RIGHT=${view1.buttons?.RIGHT}`)
  const ctxPrevented = await frameDoc(w => { const c = w.document.querySelector('canvas'); const ev = new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: w }); (c || w.document.body).dispatchEvent(ev); return ev.defaultPrevented })
  check('右键菜单已被阻止（不弹出浏览器菜单）', ctxPrevented === true, `contextmenu.defaultPrevented=${ctxPrevented}`)

  // 左键拖拽平移
  const cameraShift = (a, b) => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y, a.position.z - b.position.z)
  await page.mouse.move(cx, cy)
  await page.mouse.down({ button: 'left' })
  for (let s = 1; s <= 12; s++) { await page.mouse.move(cx - Math.round(s * 6), cy + Math.round(s * 2), { steps: 1 }); await sleep(25) }
  await page.mouse.up({ button: 'left' })
  await sleep(400)
  const view2 = await frameDoc(w => w.__humanoitStudio.view())
  const shift = cameraShift(view1, view2)
  // THREE.MOUSE.PAN === 2：左键绑定为平移，右键绑定为旋转（0）。
  const panOk = shift > 0.01 && Math.abs(view2.azimuth - view1.azimuth) < 1e-3 && Math.abs(view2.polar - view1.polar) < 1e-3 && Math.abs(view2.distance - view1.distance) < 1e-3 && view2.buttons && view2.buttons.LEFT === 2 && view2.buttons.RIGHT === 0
  check('在编辑器内左键拖拽为平移（相机平移、方位/俯仰/距离不变）', panOk, `相机位移 ${shift.toFixed(3)} · Δ方位 ${(Math.abs(view2.azimuth - view1.azimuth) * 180 / Math.PI).toFixed(3)}° · 距离 ${view1.distance.toFixed(3)}→${view2.distance.toFixed(3)} · buttons.LEFT=${view2.buttons?.LEFT}`)

  await page.click('#btn-reset-view')
  await sleep(900)
  const view3 = await frameDoc(w => w.__humanoitStudio.view())
  check('重置视角回到初始全身取景（套发型后自动聚焦头部，重置回默认全身）', Math.abs(view3.azimuth - viewInit.azimuth) < 0.02 && Math.abs(view3.polar - viewInit.polar) < 0.02 && Math.abs(view3.distance - viewInit.distance) < 0.03, `方位角 ${(view3.azimuth * 180 / Math.PI).toFixed(1)}°（初始 ${(viewInit.azimuth * 180 / Math.PI).toFixed(1)}°）· 俯仰 ${(view3.polar * 180 / Math.PI).toFixed(1)}°（初始 ${(viewInit.polar * 180 / Math.PI).toFixed(1)}°）· 距离 ${view3.distance.toFixed(3)}（初始 ${viewInit.distance.toFixed(3)}）`)
  await page.screenshot({ path: path.join(OUT, 'studio-orbit.png'), timeout: 120000 })

  // ---------- 6. 导出 PNG ----------
  await page.click('#btn-export')
  await page.waitForFunction(() => document.querySelector('#export-dialog').open === true, null, { timeout: 5000 })
  await page.selectOption('#export-size', '1024')
  // 软件渲染（SwiftShader）下导出 1024px 全屏渲染可能需要数十秒，主线程在渲染期间不响应输入确认，故放宽点击与下载超时。
  const dlPromise = page.waitForEvent('download', { timeout: 300000 })
  await page.click('#export-go', { timeout: 240000 })
  const dl = await dlPromise
  const pngPath = path.join(OUT, 'export.png')
  await dl.saveAs(pngPath)
  await sleep(1200)
  const png = fs.readFileSync(pngPath)
  const sigOk = png.slice(0, 8).toString('hex') === '89504e470d0a1a0a'
  const pw = png.readUInt32BE(16), ph = png.readUInt32BE(20)
  const exportStatus = await page.evaluate(() => document.querySelector('#export-status')?.textContent)
  check('导出 PNG 成功', sigOk && Math.max(pw, ph) === 1024 && png.length > 50000, `${dl.suggestedFilename()} · ${pw}×${ph} · ${(png.length / 1024).toFixed(0)} KB · 状态「${exportStatus}」`)
  check('导出文件名含中文模板名', /人偶工坊-.*\.png$/.test(dl.suggestedFilename()), dl.suggestedFilename())
  await page.evaluate(() => document.querySelector('#export-dialog').close())

  // ---------- 7. 录制视频 ----------
  await page.click('#btn-record')
  await page.waitForFunction(() => document.querySelector('#record-dialog').open === true, null, { timeout: 5000 })
  await page.evaluate(() => {
    const d = document.querySelector('#record-duration'); const od = document.createElement('option'); od.value = '1'; od.textContent = '1'; d.append(od)
    const f = document.querySelector('#record-fps'); const of = document.createElement('option'); of.value = '8'; of.textContent = '8'; f.append(of)
  })
  await page.selectOption('#record-duration', '1')
  await page.selectOption('#record-fps', '8')
  const dlPromise2 = page.waitForEvent('download', { timeout: 300000 })
  await page.click('#record-go', { timeout: 240000 })
  const dl2 = await dlPromise2
  const webmPath = path.join(OUT, 'record.webm')
  await dl2.saveAs(webmPath)
  await sleep(800)
  const webm = fs.readFileSync(webmPath)
  const ebml = webm.slice(0, 4).toString('hex') === '1a45dfa3'
  const recStatus = await page.evaluate(() => document.querySelector('#record-status')?.textContent)
  check('录制 WebM 视频成功', ebml && webm.length > 10000, `${dl2.suggestedFilename()} · ${(webm.length / 1024).toFixed(0)} KB · 状态「${recStatus}」`)
  await page.evaluate(() => document.querySelector('#record-dialog').close())

  // ---------- 8. 语言切换 中文 → English → 中文 ----------
  await page.click('#btn-settings')
  await page.waitForFunction(() => document.querySelector('#settings-dialog').open === true, null, { timeout: 5000 })
  await page.selectOption('#set-language', 'en')
  await page.waitForFunction(() => window.__studio.state.lang === 'en' && window.__studio.state.ready === true && document.querySelector('#btn-export')?.textContent.includes('Export'), null, { timeout: 120000 })
  await sleep(800)
  const enInfo = await page.evaluate(() => ({ top: document.querySelector('#btn-export').textContent.trim(), attr: document.querySelector('#attributes')?.innerText.replace(/\s+/g, ' ').slice(0, 120) }))
  check('切换 English 生效', /Export/.test(enInfo.top), enInfo.attr)
  await page.screenshot({ path: path.join(OUT, 'studio-en.png'), timeout: 120000 })
  await page.selectOption('#set-language', 'zh')
  await page.waitForFunction(() => window.__studio.state.lang === 'zh' && window.__studio.state.ready === true && document.querySelector('#btn-export').textContent.includes('导出图片'), null, { timeout: 120000 })
  await sleep(1000)
  const zhAgain = await page.evaluate(() => document.querySelector('#btn-export').textContent.trim())
  check('切回中文生效', /导出图片/.test(zhAgain), zhAgain)
  await page.evaluate(() => document.querySelector('#settings-dialog').close())

  // ---------- 9. 汉化残留审计（iframe 内可见文本） ----------
  const english = await frameDoc(w => {
    const txt = (w.document.body.innerText || '').replace(/\s+/g, ' ')
    const words = {}
    for (const m of txt.matchAll(/[A-Za-z][A-Za-z-]{2,}/g)) words[m[0]] = (words[m[0]] || 0) + 1
    const missing = [...(w.__i18nMissing || [])]
    return { total: txt.length, top: Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 30), sample: txt.slice(0, 300), missing: missing.length }
  })
  console.log('  iframe 残留英文 top：', JSON.stringify(english.top))
  const allowed = /^(Humanoit|MetaHuman|Epic|ARKit|GLB|USDZ|FBX|OBJ|VRM|PNG|JPEG|WebP|AI|API|PBR|HDR|RGB|sRGB|UV|IK|FK|cm|mm|kg|fps)$/i
  const residue = english.top.filter(([wd]) => !allowed.test(wd))
  check('编辑器界面汉化审计（默认 Body 面板）', residue.length <= 6, `残留英文 ${residue.length} 种 ${JSON.stringify(residue)} · missing 记录 ${english.missing}`)

  // ---------- 10. AI 面板与设置入口 ----------
  await page.click('#btn-ai')
  await sleep(1200)
  const aiState = await frameDoc(w => {
    const drawer = w.document.querySelector('.ai-drawer')
    const settingsBtn = w.document.querySelector('.ai-open-settings')
    return { open: !!drawer && drawer.classList.contains('open'), drawerVisible: !!drawer && drawer.getBoundingClientRect().height > 50, hasSettingsBtn: !!settingsBtn, drawerText: (drawer?.innerText || '').replace(/\s+/g, ' ').slice(0, 160) }
  })
  check('AI 助手抽屉可打开', aiState.open || aiState.drawerVisible, aiState.drawerText)
  const settingsOpen = await frameDoc(w => {
    const btn = w.document.querySelector('.ai-open-settings')
    if (!btn) return { ok: false }
    btn.click()
    return new Promise(resolve => setTimeout(() => {
      const win = w.document.querySelector('.ai-settings-window')
      resolve({ ok: !!win && win.getBoundingClientRect().height > 50, text: (win?.innerText || '').replace(/\s+/g, ' ').slice(0, 140) })
    }, 700))
  })
  check('从工作台进入 AI 设置窗', settingsOpen.ok, settingsOpen.text)
  await frameDoc(w => { w.document.querySelector('.ai-settings-window .ai-close, .ai-settings-window [data-close], .ai-settings-window .icon-btn')?.click() })
  await page.screenshot({ path: path.join(OUT, 'studio-ai.png'), timeout: 120000 })

  console.log('\n--- 控制台异常/HTTP>=400 ---')
  console.log(logs.length ? logs.slice(0, 40).join('\n') : '（无）')
  const failed = results.filter(r => !r.ok)
  console.log(`\n结果：${results.length - failed.length}/${results.length} 通过`)
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ results, logs }, null, 1))
  await browser.close()
  process.exit(failed.length ? 1 : 0)
})().catch(e => { console.error('E2E 脚本异常：', e); try { fs.writeFileSync(path.join(OUT, 'report-error.txt'), String(e?.stack || e)) } catch {} ; process.exit(2) })
