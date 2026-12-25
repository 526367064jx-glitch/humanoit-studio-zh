// 语音按钮探针：无麦克风的 headless 环境里，点击语音后引擎回调要多久、提示是什么。
// 用法：BASE=http://127.0.0.1:5848 node qa-voice-probe.cjs
const path = require('path')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('console', m => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 200)) })
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state && window.__studio.state.ready === true, null, { timeout: 180000 })
  await page.waitForFunction(() => !!window.__studio.bridge() && window.__studio.bridge().ready(), null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.setLanguage('zh'))
  await page.waitForFunction(() => window.__studio.state.ready === true, null, { timeout: 120000 })
  await new Promise(r => setTimeout(r, 1000))
  if (process.env.STALL === '1') {
    // 模拟“识别引擎既不触发 onstart 也不触发 onerror”的挂起环境
    await page.evaluate(() => { window.SpeechRecognition = undefined; window.webkitSpeechRecognition = class { start() {} stop() {} abort() {} } })
  }
  const info = await page.evaluate(() => { const b = document.querySelector('#ask-voice'); b.click(); return { exists: !!b, hidden: b.hidden, supported: !!(window.SpeechRecognition || window.webkitSpeechRecognition) } })
  console.log('click', JSON.stringify(info))
  for (let i = 0; i < 24; i++) {
    await new Promise(r => setTimeout(r, 500))
    const s = await page.evaluate(() => ({ listening: window.__studio.state.listening, toast: document.querySelector('#toast')?.textContent, cls: document.querySelector('#ask-voice')?.className, text: document.querySelector('#ask-voice')?.textContent?.trim() }))
    console.log((i + 1) * 0.5 + 's', JSON.stringify(s))
    if (s.listening || /语音|麦克风|识别|语音输入/i.test(s.toast || '')) break
  }
  await page.evaluate(() => { try { window.__studio.toggleAskVoice() } catch {} })
  await browser.close()
})().catch(e => { console.error('probe failed', e); process.exit(1) })
