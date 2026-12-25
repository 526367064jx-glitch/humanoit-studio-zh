// 人偶工坊 · 扩展端到端验证：发型模板/卷度、身材联动、顶栏 AI 文本/图片、语音入口
// 用法：BASE=http://127.0.0.1:5848 node e2e-studio-ext.cjs
const path = require('path')
const fs = require('fs')
const os = require('os')
const http = require('http')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUT = process.env.OUT || path.join(os.tmpdir(), 'humanoit-e2e-ext')
fs.mkdirSync(OUT, { recursive: true })
const AI_CFG = path.join(process.env.LOCALAPPDATA || os.homedir(), 'Humanoit', 'ai-assistant.json')
const aiCfgBackup = fs.existsSync(AI_CFG) ? fs.readFileSync(AI_CFG) : null
async function restoreAI() {
  try {
    let orig = null
    if (aiCfgBackup) { try { const raw = JSON.parse(aiCfgBackup.toString('utf8')); orig = { provider: raw.provider, baseURL: raw.baseURL, model: raw.model, clearKey: !raw.apiKey, ...(raw.apiKey ? { apiKey: raw.apiKey } : {}), temperature: raw.temperature, systemPrompt: raw.systemPrompt || '', allowControl: raw.allowControl, allowCapture: raw.allowCapture, allowFiles: raw.allowFiles } } catch {} }
    if (!orig) orig = { provider: 'deepseek', baseURL: 'https://api.deepseek.com', model: 'deepseek-chat', clearKey: true, temperature: 0.3, systemPrompt: '', allowControl: true, allowCapture: true, allowFiles: false }
    await fetch(BASE + '/api/humanoit/ai/config', { method: 'POST', headers: { 'X-Humanoit': 'ai', 'content-type': 'application/json' }, body: JSON.stringify(orig) })
  } catch (e) { console.error('恢复 AI 配置失败：', e.message) }
}
const results = []
function check(name, ok, detail = '') { results.push({ name, ok: !!ok, detail }); console.log((ok ? '  ✔ ' : '  ✘ ') + name + (detail ? ' — ' + detail : '')) }
const sleep = ms => new Promise(r => setTimeout(r, ms))
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAFklEQVR42mP8z8DwnwEJMDKgCSAVAAAhEAIBh1X1pAAAAABJRU5ErkJggg==', 'base64')

// 本地 mock LLM（OpenAI 兼容）：首轮返回 humanoit_inspect 工具调用，拿到工具结果后返回 MOCK-FINAL 文本。
let mockLLM = null
async function startMockLLM() {
  let callSeq = 0
  mockLLM = http.createServer((req, res) => {
    let raw = ''
    req.on('data', c => { raw += c })
    req.on('end', () => {
      if (!/\/chat\/completions/.test(req.url || '')) { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end('{"error":"not found"}'); return }
      let body = {}; try { body = JSON.parse(raw || '{}') } catch {}
      const msgs = Array.isArray(body.messages) ? body.messages : []
      const last = msgs[msgs.length - 1] || {}
      const send = message => {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ id: 'mock-' + Date.now(), object: 'chat.completion', created: 0, model: 'mock-1', choices: [{ index: 0, message, finish_reason: message.tool_calls ? 'tool_calls' : 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }))
      }
      if (last.role === 'tool') {
        let inspect = {}; try { inspect = JSON.parse(String(last.content || '{}')) } catch {}
        send({ role: 'assistant', content: 'MOCK-FINAL：已调用 humanoit_inspect 检查当前角色；access=' + (inspect.access ?? 'unknown') + '，可以继续调整体型、脸型与穿搭。' })
      } else {
        callSeq += 1
        send({ role: 'assistant', content: '', tool_calls: [{ id: 'call_mock_' + callSeq, type: 'function', function: { name: 'humanoit_inspect', arguments: '{}' } }] })
      }
    })
  })
  await new Promise((resolve, reject) => { mockLLM.once('error', reject); mockLLM.listen(18999, '127.0.0.1', resolve) })
}
async function stopMockLLM() { try { await new Promise(r => mockLLM ? mockLLM.close(r) : r()) } catch {} }

;(async () => {
  await startMockLLM()
  // 把 AI 配置指向本地 mock（原配置由调用方在测试后恢复）
  const cfg = await fetch(BASE + '/api/humanoit/ai/config', {
    method: 'POST', headers: { 'X-Humanoit': 'ai', 'content-type': 'application/json' },
    body: JSON.stringify({ provider: 'custom', baseURL: 'http://127.0.0.1:18999/v1', model: 'mock-1', apiKey: 'sk-local', temperature: 0.3, systemPrompt: '', allowControl: true, allowCapture: true, allowFiles: false })
  }).then(r => r.json())
  console.log('AI 配置已切到本地 mock：', JSON.stringify(cfg).slice(0, 160))

  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const logs = []
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/GPU stall|GL Driver Message/.test(t)) logs.push('[console] ' + t.slice(0, 300)) })
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message.slice(0, 300)))
  page.on('response', r => { if (r.status() >= 400 || r.status() === 204) logs.push(`[http ${r.status()}] ${r.url()}`) })

  const frameEval = (fn, arg) => page.evaluate(({ src, arg }) => {
    const w = document.querySelector('#editor').contentWindow
    return (0, eval)('(' + src + ')')(w, arg)
  }, { src: fn.toString(), arg })

  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state && window.__studio.state.ready === true, null, { timeout: 180000 })
  await page.waitForFunction(() => !!window.__studio.bridge() && window.__studio.bridge().ready(), null, { timeout: 60000 })
  await sleep(1200)

  // ---------- 1. 发型矩阵 8 长度 × 5 卷度 ----------
  const hairInfo = await page.evaluate(() => {
    const m = document.querySelector('#lib-hair-matrix'); const cells = [...m.querySelectorAll('.hair-cell')]
    const st = window.__studio.state.hair
    return {
      cells: cells.length, chips: document.querySelectorAll('.curl-chip').length,
      rowHeads: [...m.querySelectorAll('.row-head')].map(e => e.innerText.replace(/\s+/g, ' ').trim()),
      colHeads: [...m.querySelectorAll('.col-head')].map(e => e.textContent.trim()),
      names: cells.map(c => c.querySelector('.cell-name').textContent.trim()),
      ids: cells.map(c => c.dataset.id),
      catalog: st ? { rows: st.rows.map(r => r.label), cols: st.cols.map(c => c.name), expectedIds: st.templates.map(t => t.id), names: st.templates.map(t => t.name) } : null,
    }
  })
  const expectedHairIds = await page.evaluate(() => window.__studio.state.hair.templates.map(t => t.id))
  const cellIdsMatch = hairInfo.ids.length === expectedHairIds.length && hairInfo.ids.every(id => expectedHairIds.includes(id)) && new Set(hairInfo.ids).size === 40
  check('发型矩阵 40 格 = 8 长度 × 5 卷度，与发型目录一一对应', hairInfo.cells === 40 && hairInfo.rowHeads.length === 8 && hairInfo.colHeads.length === 5 && hairInfo.colHeads.join('|') === '直发|微卷发|卷发|小卷发|爆卷' && hairInfo.rowHeads.join('|') === '超短|短发|齐耳|齐颌|齐肩|过肩|及胸|及腰' && cellIdsMatch && hairInfo.chips === 0,
    `${hairInfo.cells} 格 · 行【${hairInfo.rowHeads.join('、')}】· 列【${hairInfo.colHeads.join('、')}】· 旧卷度 chip=${hairInfo.chips}`)
  const namesOk = hairInfo.names.every(n => /·/.test(n)) && new Set(hairInfo.names).size === 40
  check('发型模板名均为「长度·卷度」且 40 个不重复', namesOk, hairInfo.names.slice(0, 10).join('、') + ' … ' + hairInfo.names.slice(-2).join('、'))

  const hairToId = async (r, c) => page.evaluate(({ r, c }) => { const st = window.__studio.state.hair; const t = st.templates.find(x => x.row === st.rows[r].id && x.col === st.cols[c].id); return t ? { id: t.id, name: t.name } : null }, { r, c })
  // 跨行跨列抽样套用（每行一个直发 + 齐肩行全部五种卷度），检查每次都能套用、选中态与预览都变化
  const samples = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [4, 1], [4, 2], [4, 3], [4, 4]]
  const sampleFails = []; const previewHashes = new Set(); let sampleLast = ''
  for (const [r, c] of samples) {
    const pick = await hairToId(r, c)
    if (!pick) { sampleFails.push(`r${r}c${c} 无模板`); continue }
    await page.waitForFunction(() => window.__studio.state.applying === false, null, { timeout: 60000 })
    await page.evaluate(id => document.querySelector('.matrix[data-kind="hair"] .hair-cell[data-id="' + id + '"]').click(), pick.id)
    try {
      await page.waitForFunction(id => window.__studio.state.hairId === id && window.__studio.state.applying === false, pick.id, { timeout: 120000 })
    } catch { sampleFails.push(`${pick.name} 套用超时`); continue }
    await sleep(500)
    const st = await page.evaluate(() => { const b = window.__studio.bridge(); const im = b.previewImage(360); return { hairId: window.__studio.state.hairId, toast: document.querySelector('#toast')?.textContent || '', selected: document.querySelector('.matrix[data-kind="hair"] .hair-cell.selected')?.dataset.id || '', im } })
    if (st.selected !== pick.id || !st.toast.includes(pick.name) || st.im.length < 4000) { sampleFails.push(`${pick.name}: selected=${st.selected} toast=${st.toast.slice(0, 30)} img=${st.im.length}`); continue }
    previewHashes.add(st.im); sampleLast = pick.name
  }
  check('跨行跨列抽样套用 12 个发型模板全部成功，选中态/提示正确', sampleFails.length === 0, sampleFails.length ? sampleFails.join('; ') : `${samples.map(([r, c]) => `${['超短','短发','齐耳','齐颌','齐肩','过肩','及胸','及腰'][r]}·${['直发','微卷发','卷发','小卷发','爆卷'][c]}`).join('、')}`)
  check('不同发型模板产生不同的实时渲染画面', previewHashes.size >= samples.length - 1 && sampleLast.length > 0, `12 次套用得到 ${previewHashes.size} 个不同预览画面（最后：${sampleLast}）`)
  // 最终停在「齐肩·卷发」作为后续联动测试的基准
  const hairPick = await hairToId(4, 2)
  await page.waitForFunction(() => window.__studio.state.applying === false, null, { timeout: 60000 })
  await page.evaluate(id => document.querySelector('.matrix[data-kind="hair"] .hair-cell[data-id="' + id + '"]').click(), hairPick.id)
  await page.waitForFunction(id => window.__studio.state.hairId === id && window.__studio.state.applying === false, hairPick.id, { timeout: 120000 })
  await sleep(800)
  const hairAfter = await page.evaluate(() => ({ hairId: window.__studio.state.hairId, toast: document.querySelector('#toast')?.textContent, selected: document.querySelector('.matrix[data-kind="hair"] .hair-cell.selected')?.dataset.id || '' }))
  check('点击发型矩阵模板立即套用（齐肩·卷发，直接穿真实发丝）', hairAfter.hairId === hairPick.id && hairAfter.selected === hairPick.id && /真实发丝|已应用发型模板/.test(hairAfter.toast || '') && hairAfter.toast.includes(hairPick.name), `${hairPick.name}（${hairPick.id}）· 提示=${hairAfter.toast}`)

  // ---------- 2. 身高联动头身比 ----------
  await page.evaluate(() => { const el = document.querySelector('#attr-height'); el.value = '178'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) })
  await page.waitForFunction(() => Math.abs(window.__studio.state.values.height - 178) < 0.01, null, { timeout: 60000 })
  await sleep(700)
  const heightLink = await page.evaluate(() => { const c = window.__studio.bridge().controls(['body.0', 'proportion.head']); return { body: c['body.0'], head: c['proportion.head'], bodyId: window.__studio.state.bodyId, out: document.querySelector('#out-height')?.textContent } })
  const expectHead = Math.round((166 - 178) * 0.37)
  check('身高滑块生效并联动头身比', Math.abs(heightLink.body - 178) < 0.01 && Math.abs(heightLink.head - expectHead) < 0.011, `身高 ${heightLink.body} · 头身比 ${heightLink.head}（期望 ${expectHead}）· 当前模板 ${heightLink.bodyId || '自定义'}`)

  // ---------- 3. 胖瘦联动面部四项 ----------
  const IDS = ['body.27', 'face.faceWidth', 'face.jawWidth', 'face.cheekVolume', 'face.temples']
  const beforeBuild = await page.evaluate(ids => window.__studio.bridge().controls(ids), IDS)
  await page.evaluate(() => { const el = document.querySelector('#attr-build'); el.value = '1'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) })
  await page.waitForFunction(() => Math.abs(window.__studio.state.values.build - 1) < 0.011, null, { timeout: 60000 })
  await sleep(900)
  const afterBuild = await page.evaluate(ids => window.__studio.bridge().controls(ids), IDS)
  const slopes = { 'face.faceWidth': 18, 'face.jawWidth': 12, 'face.cheekVolume': 15, 'face.temples': 9 }
  const fromF = beforeBuild['body.27'], toF = 1
  let buildOk = Math.abs(afterBuild['body.27'] - 1) < 0.011
  const diffs = {}
  for (const id of Object.keys(slopes)) {
    const exp = Math.max(-100, Math.min(100, beforeBuild[id] + Math.round(toF * slopes[id]) - Math.round(fromF * slopes[id])))
    diffs[id] = `${beforeBuild[id]}→${afterBuild[id]}（期望 ${exp}）`
    if (Math.abs(afterBuild[id] - exp) > 0.011) buildOk = false
  }
  check('胖瘦滑块生效并联动面部四项（整数）', buildOk, diffs['face.faceWidth'] + '；' + diffs['face.jawWidth'] + '；' + diffs['face.cheekVolume'] + '；' + diffs['face.temples'])
  const buildState = await page.evaluate(() => ({ build: window.__studio.state.values.build, faceW: window.__studio.state.values.faceWidth, bodyId: window.__studio.state.bodyId, toast: document.querySelector('#toast')?.textContent }))
  check('胖瘦滑块后界面数值同步且解除身材模板绑定', Math.abs(buildState.build - 1) < 0.011 && buildState.bodyId === null, JSON.stringify(buildState))

  // ---------- 4. 顶栏 AI 文本对话（mock LLM） ----------
  await page.fill('#ask-input', '请检查当前角色，然后告诉我体型数值')
  const sent1 = await page.evaluate(() => ({ disabled: document.querySelector('#ask-send').disabled, status: document.querySelector('#api-status')?.textContent }))
  await page.click('#ask-send')
  let textDone = false
  for (let i = 0; i < 60; i++) {
    await sleep(1500)
    const bodies = await frameEval(w => [...w.document.querySelectorAll('.ai-message.ai-assistant .ai-message-body')].map(e => e.textContent || '').join(' | '))
    if (/MOCK-FINAL/.test(bodies)) { textDone = true; break }
  }
  const textState = await page.evaluate(() => ({ toast: document.querySelector('#toast')?.textContent, asking: window.__studio.state.asking, input: document.querySelector('#ask-input')?.value, sendText: document.querySelector('#ask-send')?.textContent?.trim() }))
  const assistantBodies = await frameEval(w => [...w.document.querySelectorAll('.ai-message')].map(e => (e.className + ' :: ' + (e.querySelector('.ai-message-body')?.textContent || '').slice(0, 160))).slice(-6))
  check('顶栏对话框文本请求经 API 返回（mock LLM）', textDone, `状态栏=${sent1.status} · 提示=${textState.toast} · 输入框已清空=${textState.input === ''} · 发送按钮=${textState.sendText}`)
  console.log('  会话：', JSON.stringify(assistantBodies))

  // ---------- 5. 图片附加 + 发送 ----------
  await page.setInputFiles('#ask-file', path.join(repo, 'public/humanoit.png'))
  await page.waitForFunction(() => !!window.__studio.state.askImage, null, { timeout: 15000 })
  const imgState = await page.evaluate(() => ({ name: window.__studio.state.askImage?.name, thumbHidden: document.querySelector('#ask-thumb')?.hidden, thumbSrc: (document.querySelector('#ask-thumb img')?.src || '').slice(0, 30), toast: document.querySelector('#toast')?.textContent }))
  check('图片附加成功并显示缩略图', imgState.name === 'humanoit.png' && imgState.thumbHidden === false && imgState.thumbSrc.startsWith('data:image'), JSON.stringify(imgState))
  await page.fill('#ask-input', '按这张图片估算体型和脸型')
  await page.click('#ask-send')
  let imageDone = false
  for (let i = 0; i < 60; i++) {
    await sleep(1500)
    const bodies = await frameEval(w => [...w.document.querySelectorAll('.ai-message.ai-assistant .ai-message-body')].map(e => e.textContent || '').join(' | '))
    if (/MOCK-FINAL/.test(bodies)) { imageDone = true; break }
  }
  const imgAfter = await frameEval(w => ({ images: w.document.querySelectorAll('.ai-message-image').length, userTexts: [...w.document.querySelectorAll('.ai-message.ai-user .ai-message-text')].map(e => e.textContent).slice(-2), toolRows: [...w.document.querySelectorAll('.ai-tool-row')].map(e => e.textContent.slice(0, 80)).slice(-4) }))
  const imgCleared = await page.evaluate(() => ({ askImage: window.__studio.state.askImage, thumbHidden: document.querySelector('#ask-thumb')?.hidden }))
  check('图片随对话发送并在会话中显示', imageDone && imgAfter.images >= 1 && imgCleared.askImage === null && imgCleared.thumbHidden === true, `会话图片 ${imgAfter.images} 张 · 最新用户文本 ${JSON.stringify(imgAfter.userTexts)} · 发送后缩略图清空=${imgCleared.thumbHidden}`)
  const lastAssistant = await frameEval(w => [...w.document.querySelectorAll('.ai-message.ai-assistant .ai-message-body')].map(e => e.textContent).slice(-1)[0] || ''); check('AI 调用编辑器工具（humanoit_inspect）', imgAfter.toolRows.length > 0 || (/MOCK-FINAL/.test(lastAssistant) && /access/.test(lastAssistant)), JSON.stringify(imgAfter.toolRows) + ' last=' + lastAssistant.slice(0, 90))

  // ---------- 6. 语音入口（无麦克风/无服务时应有中文提示） ----------
  for (let i = 0; i < 30; i++) { const asking = await page.evaluate(() => window.__studio.state.asking); if (!asking) break; await sleep(500) }
  await sleep(1500) // 等上一轮 AI 的结束提示落定，避免旧 toast 干扰语音提示判定
  const voiceClick = await page.evaluate(() => { const b = document.querySelector('#ask-voice'); if (b.hidden) return { hidden: true }; b.click(); return { hidden: false, supported: !!(window.SpeechRecognition || window.webkitSpeechRecognition) } })
  // 语音识别是异步引擎：onstart / onerror 可能要在引擎探测麦克风之后才回调，最多轮询 10 秒。
  let voiceState = null
  for (let i = 0; i < 20; i++) {
    await sleep(500)
    voiceState = await page.evaluate(() => ({ listening: window.__studio.state.listening, toast: document.querySelector('#toast')?.textContent, btnText: document.querySelector('#ask-voice')?.textContent?.trim(), cls: document.querySelector('#ask-voice')?.className }))
    if (voiceState.listening || /语音|麦克风|识别|语音输入|Voice|microphone/i.test(voiceState.toast || '')) break
  }
  check('语音入口可点击且状态自洽（无麦克风时中文提示）', voiceClick.hidden === true || voiceState.listening === true || /语音|麦克风|识别|语音输入|Voice|microphone/i.test(voiceState.toast || ''), JSON.stringify({ voiceClick, voiceState }))
  if (voiceState.listening) await page.evaluate(() => { try { document.querySelector('#ask-voice').click() } catch {} })

  // ---------- 7. 真实发型库（离线 343 款 USC-HairSalon 真实发丝） ----------
  await page.click('#btn-salon')
  await page.waitForSelector('#salon-dialog[open]', { timeout: 15000 })
  await page.waitForFunction(() => { const ui = window.__studio.salon(); return ui && ui.state.index && ui.state.selectedId != null && document.querySelector('#salon-dialog')?.dataset.loading === '0' }, null, { timeout: 120000 })
  await sleep(700)
  const salonA = await page.evaluate(() => {
    const q = s => document.querySelector(s)
    const cv = q('#salon-canvas'); const r = cv.getBoundingClientRect()
    const d = q('#salon-dialog').getBoundingClientRect(); const grid = q('#salon-grid').getBoundingClientRect()
    return {
      total: window.__studio.salon().state.index.styles.length,
      cards: document.querySelectorAll('#salon-grid .salon-card').length,
      thumbsOk: [...document.querySelectorAll('#salon-grid .salon-card-img img')].slice(0, 12).every(i => i.complete && i.naturalWidth > 0),
      name: q('#salon-name').textContent, stats: q('#salon-stats').textContent,
      colors: [...document.querySelectorAll('#salon-colors .salon-color')].length,
      lenChips: [...document.querySelectorAll('#salon-len-chips .salon-chip')].map(x => x.textContent),
      curlChips: [...document.querySelectorAll('#salon-curl-chips .salon-chip')].map(x => x.textContent),
      canvas: { w: Math.round(r.width), h: Math.round(r.height) }, dialog: { w: Math.round(d.width), h: Math.round(d.height) }, grid: { h: Math.round(grid.height) },
      docLang: document.documentElement.lang,
    }
  })
  check('真实发型库：343 款离线真实发丝，双区同屏、缩略图与 6 发色齐全',
    salonA.total === 343 && salonA.cards === 343 && salonA.thumbsOk && salonA.colors === 6 && salonA.lenChips.length === 7 && salonA.curlChips.length === 6 && salonA.canvas.w >= 400 && salonA.canvas.h >= 500 && salonA.grid.h >= 250,
    `卡片=${salonA.cards} 舞台=${salonA.canvas.w}×${salonA.canvas.h} 网格高=${salonA.grid.h} 发色=${salonA.colors}；${salonA.lenChips.join(' / ')}；${salonA.curlChips.join(' / ')}`)
  // 画布确有发丝绘制（读取 WebGL 画布像素）
  const drawn = await page.evaluate(async () => {
    const cv = document.querySelector('#salon-canvas'); const img = new Image(); img.src = cv.toDataURL('image/png'); await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data; let opaque = 0, dark = 0; const n = d.length / 4
    for (let i = 0; i < d.length; i += 16) { if (d[i + 3] > 20) { opaque++; const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; if (l < 90) dark++ } }
    return { opaque: opaque / (n / 4), dark: dark / (n / 4) }
  })
  check('真实发丝在预览舞台渲染（非空白）', drawn.opaque > 0.05 && drawn.dark > 0.01, `不透明覆盖=${(drawn.opaque * 100).toFixed(1)}% 深色发丝=${(drawn.dark * 100).toFixed(1)}%`)
  // 筛选：超短发 → 3 款
  await page.locator('#salon-len-chips .salon-chip').nth(1).click(); await sleep(350)
  const filterA = await page.evaluate(() => ({ cards: document.querySelectorAll('#salon-grid .salon-card').length, ids: window.__studio.salon().filteredIds(), count: document.querySelector('#salon-count').textContent }))
  check('长度筛选可用（超短发 3 款，索引与卡片一致）', filterA.ids.length === 3 && filterA.cards === 3, `${filterA.count} · ids=${filterA.ids.join(',')}`)
  // 选中 356 超短发·爆炸卷，检查详情与发色切换
  await page.locator('#salon-grid .salon-card[data-id="356"]').click()
  await page.waitForFunction(() => document.querySelector('#salon-dialog')?.dataset.loading === '0' && document.querySelector('#salon-dialog')?.dataset.styleId === '356', null, { timeout: 40000 })
  await sleep(400)
  const selA = await page.evaluate(() => ({ name: document.querySelector('#salon-name').textContent, stats: document.querySelector('#salon-stats').textContent, selected: window.__studio.salon().state.selectedId }))
  await page.locator('#salon-colors .salon-color').nth(4).click(); await sleep(500)
  const selB = await page.evaluate(() => ({ color: window.__studio.salon().state.color, on: document.querySelector('#salon-colors .salon-color.on')?.dataset.color }))
  check('选中发型显示真实统计并支持发色切换', selA.selected === 356 && /cm/.test(selA.stats) && /6000/.test(selA.stats) && selB.color === 'silver' && selB.on === 'silver', `${selA.name} ｜ ${selA.stats} ｜ 发色=${selB.color}`)
  // 鼠标拖动旋转视角
  const viewA = await page.evaluate(() => document.querySelector('#salon-canvas').toDataURL('image/png'))
  const box = await page.locator('#salon-canvas').boundingBox()
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45)
  await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.3, { steps: 12 }); await page.mouse.up(); await sleep(600)
  const viewB = await page.evaluate(() => document.querySelector('#salon-canvas').toDataURL('image/png'))
  check('发型库预览支持鼠标拖动旋转三维视角', viewA !== viewB && viewB.length > 20000, `旋转前 ${(viewA.length / 1024).toFixed(0)}KB → 旋转后 ${(viewB.length / 1024).toFixed(0)}KB`)
  // 保存发型效果图（PNG）
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#salon-snapshot')])
  const snapPath = await dl.path(); const snapBuf = fs.readFileSync(snapPath)
  check('保存发型效果图（PNG 下载）', /^人偶工坊-真实发型-356-\d{8}-\d{6}\.png$/.test(dl.suggestedFilename()) && snapBuf.length > 200000 && snapBuf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', `${dl.suggestedFilename()} ${(snapBuf.length / 1024).toFixed(0)}KB`)
  // 把选中的真实发丝发型直接穿到人偶身上并关闭弹窗（软件渲染下约 30 秒）
  const tSalonApply = Date.now()
  await page.click('#salon-apply')
  await page.waitForFunction(() => {
    const d = document.querySelector('#salon-dialog'), s = window.__studio.state
    return d && d.open === false && s.applying === false && s.ready === true
  }, null, { timeout: 420000 })
  await sleep(300)
  const appA = await page.evaluate(() => ({ open: document.querySelector('#salon-dialog').open, hairId: window.__studio.state.hairId, toast: document.querySelector('#toast')?.textContent, applied: window.__studio.salon().state.applied, look: window.__studio.bridge().look(), realUsed: window.__studio.state.hairRealUsed }))
  check('真实发丝发型可直接穿到人偶身上（闭环：真实发丝、发色、选中近似模板）',
    appA.open === false && typeof appA.hairId === 'string' && appA.hairId.startsWith('mx-') && /真实发丝/.test(appA.toast || '') && appA.look.strandOnly === true && appA.look.title.includes('#356') && appA.look.hairColor.toLowerCase() === '#555253' && appA.applied && appA.applied.real === true && appA.applied.styleId === 356 && appA.realUsed === 356,
    `耗时 ${((Date.now() - tSalonApply) / 1000).toFixed(1)}s；${JSON.stringify(appA)}`)

  // ───────────── 服装库：8 大类 32 套内置真实服装搭配 ─────────────
  const clothHash = () => page.evaluate(() => {
    const d = window.__studio.bridge().previewImage(360); let h = 0
    for (let i = 0; i < d.length; i += 97) h = (h * 31 + d.charCodeAt(i)) >>> 0
    return { len: d.length, h }
  })
  const clothInfo = () => page.evaluate(() => {
    const c = window.__studio.clothing(), q = s => document.querySelector(s)
    return {
      open: q('#cloth-dialog').open, cat: c.state.cat, active: c.state.activeId, layers: c.state.layers, busy: c.state.busy,
      status: q('#cloth-status').textContent, current: q('#cloth-current').textContent,
      chips: [...document.querySelectorAll('#cloth-cats .cloth-chip')].map(x => x.textContent),
      cards: [...document.querySelectorAll('#cloth-grid .cloth-card')].map(x => ({ id: x.dataset.outfit, title: x.querySelector('.cloth-card-title').textContent, disabled: x.disabled })),
      imgs: [...document.querySelectorAll('#cloth-grid .cloth-card-img img')].map(x => x.getAttribute('src')),
      loaded: [...document.querySelectorAll('#cloth-grid .cloth-card-img img')].filter(x => x.complete && x.naturalWidth > 0).length,
    }
  })
  const imgBefore = await clothHash()
  await page.locator('#btn-cloth').click()
  await page.waitForFunction(() => { const c = window.__studio.clothing(); return c && c.state.open === true && c.state.layers != null }, null, { timeout: 90000 })
  await sleep(400)
  const clothA = await clothInfo()
  check('服装库入口与弹窗：8 大类 + 全部 共 9 个筛选，32 套搭配齐全，能够识别当前默认搭配',
    clothA.open && clothA.chips.length === 9 && clothA.chips[0].startsWith('全部 32') && clothA.cards.length === 32 && clothA.layers === 2 && clothA.active === 'beach-sand' && /2 层/.test(clothA.current),
    `${clothA.chips.join(' | ')}；当前=${clothA.current}，选中=${clothA.active}`)
  // 真实上身预览图：32 张卡片各带一张 /cloth/<id>.jpg，HTTP 可取、JPEG 非空、首屏图片已解码
  await page.waitForFunction(() => [...document.querySelectorAll('#cloth-grid .cloth-card-img img')].some(x => x.complete && x.naturalWidth > 0), null, { timeout: 30000 })
  const clothImgs = await clothInfo()
  const previewRes = await Promise.all(clothImgs.cards.map(c => fetch(BASE + '/cloth/' + c.id + '.jpg').then(async r => ({ id: c.id, ok: r.ok, type: r.headers.get('content-type') || '', size: (await r.arrayBuffer()).byteLength })).catch(() => ({ id: c.id, ok: false, type: '', size: 0 }))))
  const previewOk = previewRes.filter(r => r.ok && /image\/jpeg/.test(r.type) && r.size > 8000)
  check('服装库 32 张真实上身预览图可加载（每卡一图、HTTP 200、image/jpeg、首屏已解码）',
    clothImgs.imgs.length === 32 && new Set(clothImgs.imgs).size === 32 && clothImgs.imgs.every((s, i) => s === `./cloth/${clothImgs.cards[i].id}.jpg`) && previewOk.length === 32 && clothImgs.loaded > 0,
    `卡片=${clothImgs.cards.length}，带图=${clothImgs.imgs.length}，HTTP 成功=${previewOk.length}，首屏已解码=${clothImgs.loaded}，大小 ${Math.min(...previewRes.map(r => r.size))}–${Math.max(...previewRes.map(r => r.size))}B`)
  await page.locator('#cloth-cats .cloth-chip[data-cat="casual"]').click(); await sleep(300)
  const clothB = await clothInfo()
  await page.locator('#cloth-cats .cloth-chip[data-cat="formal"]').click(); await sleep(300)
  const clothC = await clothInfo()
  const casualIds = ['casual-hoodie', 'casual-tee', 'casual-mesh', 'casual-jk-light', 'casual-jk-ink', 'casual-hoodie-skirt', 'casual-shorts', 'casual-pleats']
  const formalIds = ['formal-dress', 'formal-slip', 'formal-slip-tights', 'formal-dress-tights']
  check('服装分类筛选：休闲装 8 套、正装 4 套，卡片与分类一致',
    clothB.cards.length === casualIds.length && clothB.cards.every(x => casualIds.includes(x.id)) && clothC.cards.length === formalIds.length && clothC.cards.map(x => x.id).join(',') === formalIds.join(','),
    `休闲装=${clothB.cards.map(x => x.title).join('、')}；正装=${clothC.cards.map(x => x.title).join('、')}`)
  // 点卡片真实换装：手帕裙 + 坠饰项链 + 银戒（软件渲染下约 30 秒）
  const tCloth = Date.now()
  await page.locator('#cloth-grid .cloth-card[data-outfit="formal-dress"]').click()
  await page.waitForFunction(() => { const c = window.__studio.clothing(), s = document.querySelector('#cloth-status').textContent; return !c.state.busy && (s.includes('已穿戴：手帕裙') || s.includes('失败')) }, null, { timeout: 420000 })
  const clothD = await clothInfo()
  const wornD = await page.evaluate(async () => (await window.__studio.bridge().outfit()).layers.map(l => `${l.preset || l.type}:${l.visible === false ? 'hidden' : 'visible'}`))
  const shotCloth = await clothHash()
  check('点击卡片真实换装（手帕裙 + 坠饰项链 + 银戒）：3 层服装生效、选中态与状态文字正确、预览画面随之变化',
    clothD.active === 'formal-dress' && clothD.layers === 3 && /已穿戴：手帕裙/.test(clothD.status) && wornD.length === 3 && wornD.every(x => x.endsWith(':visible')) && clothD.cards.length === formalIds.length && clothD.current.includes('3 层') && (imgBefore.h !== shotCloth.h || imgBefore.len !== shotCloth.len),
    `耗时 ${((Date.now() - tCloth) / 1000).toFixed(1)}s；layers=${wornD.join(', ')}；${clothD.status}；${clothD.current}；预览哈希 ${imgBefore.h}/${imgBefore.len} → ${shotCloth.h}/${shotCloth.len}`)
  await page.screenshot({ path: path.join(OUT, 'studio-cloth.png') })
  // 清除全部服装（变为白模）
  const tClear = Date.now()
  await page.locator('#cloth-clear').click()
  await page.waitForFunction(() => { const c = window.__studio.clothing(); return !c.state.busy && c.state.layers === 0 }, null, { timeout: 90000 })
  const clothE = await clothInfo()
  const wornE = await page.evaluate(async () => (await window.__studio.bridge().outfit()).layers.length)
  check('清除全部服装：0 层、选中态清空、提示「已清除全部服装」且提示当前为白模',
    clothE.layers === 0 && clothE.active === null && wornE === 0 && /已清除全部服装/.test(clothE.status) && /白模/.test(clothE.current) && clothE.cards.every(x => !x.disabled),
    `耗时 ${((Date.now() - tClear) / 1000).toFixed(1)}s；${clothE.status}；${clothE.current}`)
  await page.locator('#cloth-done').click(); await sleep(350)
  const clothClosed = await page.evaluate(() => document.querySelector('#cloth-dialog').open)
  check('点击「完成」关闭服装库弹窗，回到工作台', clothClosed === false, `open=${clothClosed}`)
  // 英文界面：入口与弹窗随之切换
  await page.evaluate(() => window.__studio.setLanguage('en'))
  await page.waitForFunction(() => window.__studio.state.ready === true, null, { timeout: 180000 }); await sleep(500)
  const enBtn = await page.locator('#btn-cloth').innerText()
  await page.locator('#btn-cloth').click(); await sleep(700)
  const clothEn = await page.evaluate(() => ({
    title: document.querySelector('#cloth-dialog h2').textContent, chip0: document.querySelector('#cloth-cats .cloth-chip').textContent,
    card0: document.querySelector('#cloth-grid .cloth-card .cloth-card-title').textContent, current: document.querySelector('#cloth-current').textContent,
  }))
  await page.locator('#cloth-close').click(); await sleep(250)
  check('切到英文界面后服装库入口、分类、卡片与状态文字全部切换为英文',
    enBtn === 'Wardrobe' && clothEn.title.startsWith('Wardrobe · 32 looks') && clothEn.chip0.startsWith('All 32') && clothEn.card0 === 'Sand workout set' && /No clothes worn|garment layer/.test(clothEn.current) && !/[\u4e00-\u9fff]/.test(clothEn.title + clothEn.chip0 + clothEn.card0 + clothEn.current),
    `${enBtn} ｜ ${clothEn.title} ｜ ${clothEn.chip0} ｜ ${clothEn.card0} ｜ ${clothEn.current}`)
  await page.evaluate(() => window.__studio.setLanguage('zh'))
  await page.waitForFunction(() => window.__studio.state.ready === true, null, { timeout: 180000 }); await sleep(400)

  await page.screenshot({ path: path.join(OUT, 'studio-ext.png') })

  console.log('\n--- 控制台异常/HTTP>=400 ---')
  console.log(logs.length ? logs.slice(0, 30).join('\n') : '（无）')
  const failed = results.filter(r => !r.ok)
  console.log(`\n结果：${results.length - failed.length}/${results.length} 通过`)
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ results, logs }, null, 1))
  await browser.close()
  await restoreAI()
  await stopMockLLM()
  process.exit(failed.length ? 1 : 0)
})().catch(async e => {
  try { await restoreAI() } catch {} try { await stopMockLLM() } catch {} console.error('扩展 E2E 异常：', e); try { fs.writeFileSync(path.join(OUT, 'report-error.txt'), String(e?.stack || e)) } catch {} ; process.exit(2) })
