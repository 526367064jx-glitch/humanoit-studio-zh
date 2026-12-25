// 探针：抓出是谁在 previewImage() 期间/之前调用了相机聚焦（dev 5848）。
const path = require('path')
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
  const errs = []; page.on('pageerror', e => errs.push(String(e)))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state && window.__studio.state.ready === true && window.__studio.bridge()?.ready(), null, { timeout: 180000 })
  await sleep(1500)
  const frameDoc = async (fn, arg) => page.evaluate(({ fn, arg }) => (0, eval)('(' + fn + ')')(document.querySelector('#editor').contentWindow, arg), { fn: fn.toString(), arg })
  const view = () => frameDoc(w => w.__humanoitStudio.view())
  const fmt = v => ({ az: +(v.azimuth * 180 / Math.PI).toFixed(2), polar: +(v.polar * 180 / Math.PI).toFixed(2), dist: +v.distance.toFixed(3) })
  const installed = await frameDoc(w => {
    const ctx = w.__humanoitCtx
    if (!ctx) return 'no-ctx'
    const orbit = ctx.stage.orbit
    const S = w.__cspy = { log: [], t0: performance.now() }
    Error.stackTraceLimit = 40
    const rec = s => { S.log.push(Math.round(performance.now() - S.t0) + 'ms ' + s); if (S.log.length > 600) S.log.splice(0, 200) }
    S.mark = label => rec('=== ' + label)
    const st = (n = 8) => {
      const raw = (new Error().stack || '').split('\n').slice(2, n + 2).map(s => s.trim().replace(/^at (async )?/, ''))
      return raw.map(s => s.replace(/^.*\/assets\//, '').replace(/^.*\/src\//, 'src/').replace(/\?v=[0-9a-f]+/, '').replace(/https?:\/\/127\.0\.0\.1:\d+/, '').replace(/\/node_modules\/\.vite-humanoit-\d+\/deps\/[^:]+:/, 'deps:')).join(' <- ')
    }
    for (const name of ['focus', 'detail', 'orient', 'rotate', 'pan', 'zoom', 'restore']) {
      const orig = ctx.view[name].bind(ctx.view)
      ctx.view[name] = function (...a) {
        rec('view.' + name + '(' + a.map(x => typeof x === 'number' ? x : Array.isArray(x) ? '[array ' + x.length + ']' : typeof x === 'object' ? '[obj]' : String(x)).join(',') + ') :: ' + st(14))
        return orig(...a)
      }
    }
    for (const name of ['update', 'reset']) {
      const orig = orbit[name].bind(orbit)
      orbit[name] = function (...a) {
        const before = name === 'update' ? orbit.getDistance() : null
        const r = orig(...a)
        if (S.on) rec('orbit.' + name + (before != null ? ' d ' + before.toFixed(3) + ' -> ' + orbit.getDistance().toFixed(3) : '') + ' :: ' + st(6))
        return r
      }
    }
    for (const [label, vec] of [['cam.pos', ctx.stage.camera.position], ['orbit.target', orbit.target]]) {
      for (const k of ['x', 'y', 'z']) {
        let val = vec[k]
        Object.defineProperty(vec, k, {
          configurable: true,
          get() { return val },
          set(n) { if (S.on && Math.abs(n - val) > 1e-6) rec(label + '.' + k + ' ' + Number(val).toFixed(3) + ' -> ' + Number(n).toFixed(3) + ' :: ' + st(5)); val = n }
        })
      }
    }
    const raf = w.requestAnimationFrame.bind(w)
    w.requestAnimationFrame = function (fn) { if (typeof fn === 'function' && fn.name === 'tick') rec('rAF(tick) scheduled :: ' + st(6)); return raf(fn) }
    S.on = true
    return 'ok'
  })
  console.log('spy', installed)
  if (installed !== 'ok') { await browser.close(); process.exit(1) }

  const picks = await page.evaluate(() => {
    const cat = window.__studio.state.catalog, hair = window.__studio.state.hair
    const body = cat.body.templates.find(t => t.row === 4 && t.col === 4), face = cat.face.templates.find(t => t.row === 4 && t.col === 4)
    const ht = hair.templates.find(t => t.row === hair.rows[4].id && t.col === hair.cols[2].id)
    return { body: body.id, face: face.id, hair: ht.id }
  })
  console.log('V start', JSON.stringify(fmt(await view())))
  await page.evaluate(id => document.querySelector('.matrix[data-kind="body"] .cell[data-id="' + id + '"]').click(), picks.body)
  await page.waitForFunction(id => window.__studio.state.bodyId === id && window.__studio.state.applying === false, picks.body, { timeout: 40000 }); await sleep(600)
  console.log('V after body', JSON.stringify(fmt(await view())))
  await page.evaluate(id => document.querySelector('.matrix[data-kind="face"] .cell[data-id="' + id + '"]').click(), picks.face)
  await page.waitForFunction(id => window.__studio.state.faceId === id && window.__studio.state.applying === false, picks.face, { timeout: 40000 }); await sleep(600)
  console.log('V after face', JSON.stringify(fmt(await view())))
  await frameDoc(w => { w.__cspy.log.length = 0; w.__cspy.mark('click hair') })
  await page.evaluate(id => document.querySelector('.matrix[data-kind="hair"] .hair-cell[data-id="' + id + '"]').click(), picks.hair)
  await page.waitForFunction(id => window.__studio.state.hairId === id && window.__studio.state.applying === false, picks.hair, { timeout: 60000 }); await sleep(1000)
  console.log('V after hair', JSON.stringify(fmt(await view())))
  await frameDoc(w => w.__cspy.mark('before previewImage'))
  const t0 = Date.now()
  const bufLen = await page.evaluate(() => window.__studio.bridge().previewImage(420).length)
  console.log('previewImage ms', Date.now() - t0, 'buf', bufLen, 'V', JSON.stringify(fmt(await view())))
  await frameDoc(w => w.__cspy.mark('after previewImage'))
  const log = await frameDoc(w => w.__cspy.log.slice())
  console.log('log entries', log.length)
  log.forEach((s, i) => { if (!/cam\.pos|orbit\.target/.test(s) || /===/.test(s)) console.log('[' + i + '] ' + s.slice(0, 620)) })
  console.log('---- vector-detail lines (first 12) ----')
  log.filter(s => /cam\.pos|orbit\.target/.test(s)).slice(0, 12).forEach((s, i) => console.log('  v' + i + ' ' + s.slice(0, 260)))
  console.log('errors', JSON.stringify(errs))
  await browser.close()
})()
