// 诊断：追踪衣服循环的 rAF 请求/执行/取消，定位松手后偶发停止调度。
const path = require('path')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const sleep = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', e => console.log('PAGEERR', e.message))
  await page.goto('http://127.0.0.1:5848/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 240000 })
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() } catch { return false } }, null, { timeout: 90000 })
  await sleep(800)
  await page.evaluate(async () => { const b = window.__studio.bridge(); await b.clearOutfit(); await b.wearOutfit(['tights']) })
  await sleep(5000)
  await page.evaluate(() => {
    const w = document.querySelector('#editor').contentWindow
    const r = w.requestAnimationFrame, c = w.cancelAnimationFrame
    window.__rafLog = { requests: [], runs: [], cancels: [], start: performance.now() }
    w.requestAnimationFrame = fn => {
      const id = r.call(w, t => { window.__rafLog.runs.push([id, +(t).toFixed(1), +(performance.now() - window.__rafLog.start).toFixed(1)]); fn(t) })
      window.__rafLog.requests.push([id, +(performance.now() - window.__rafLog.start).toFixed(1)])
      return id
    }
    w.cancelAnimationFrame = id => { window.__rafLog.cancels.push([id, +(performance.now() - window.__rafLog.start).toFixed(1)]); return c.call(w, id) }
  })
  const snap = label => page.evaluate(label => {
    const ctx = document.querySelector('#editor').contentWindow.__humanoitCtx, log = window.__rafLog
    const d = ctx.clothing.debug
    return { label, now: +(performance.now() - log.start).toFixed(1), debug: d, requests: log.requests.slice(-4), runs: log.runs.slice(-4), cancels: log.cancels.slice(-6), counts: { requests: log.requests.length, runs: log.runs.length, cancels: log.cancels.length } }
  }, label).then(x => console.log(JSON.stringify(x)))
  await snap('idle')
  await sleep(500)
  await snap('idle+500')
  const point = await page.evaluate(() => {
    const f = document.querySelector('#editor'), w = f.contentWindow, ctx = w.__humanoitCtx, stage = ctx.stage, fr = f.getBoundingClientRect(), cr = stage.renderer.domElement.getBoundingClientRect(), V = new (stage.orbit.object.position.constructor)()
    let best = null
    for (const { item, instance } of ctx.clothing.instances()) {
      const mesh = instance.group.children.find(m => m?.geometry?.attributes?.position); if (!mesh) continue
      instance.group.updateMatrixWorld(true); stage.figure.mesh.updateMatrixWorld(true); stage.camera.updateMatrixWorld(true)
      const pos = mesh.geometry.attributes.position.array
      for (let i = 0; i < pos.length; i += 3) {
        V.fromArray(pos, i).applyMatrix4(mesh.matrixWorld)
        if (Math.abs(V.x) < .035 || V.y < .58 || V.y > .82) continue
        const q = V.clone().project(stage.camera); if (q.z > 1 || Math.abs(q.x) > .75 || Math.abs(q.y) > .85) continue
        if (!best || V.z > best.score) best = { score: V.z, x: fr.left + cr.left + (q.x + 1) / 2 * cr.width, y: fr.top + cr.top + (1 - q.y) / 2 * cr.height }
      }
    }
    return best
  })
  console.log('POINT', JSON.stringify(point))
  await page.click('#btn-cloth-grab')
  await sleep(100)
  await page.mouse.move(point.x, point.y)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) { await page.mouse.move(point.x + 5 * i, point.y - 2 * i); await sleep(25) }
  await sleep(250)
  await snap('during')
  await page.mouse.up()
  await sleep(50); await snap('after50')
  await sleep(500); await snap('after550')
  await sleep(1000); await snap('after1550')
  await page.evaluate(() => { const row = document.querySelector('#editor').contentWindow.__humanoitCtx.clothing; window.__wakeTest = !!row })
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
