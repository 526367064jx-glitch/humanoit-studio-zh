// 工作台现状探针：可见 UI、服装/脸型入口、渲染器信息、空闲帧统计。
const path = require('path')
const fs = require('fs')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUT = path.join(repo, 'desktop/.qa-shots')
;(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const logs = []
  page.on('console', m => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)) })
  page.on('pageerror', e => logs.push('PAGEERR ' + e.message))
  await page.goto(BASE + '/studio.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 240000 })
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() } catch { return false } }, null, { timeout: 90000 })
  await page.waitForTimeout(2000)
  const info = await page.evaluate(() => {
    const ifr = document.querySelector('#editor'), d = ifr.contentDocument, w = ifr.contentWindow
    const R = el => { const b = el.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] }
    const vis = el => { const s = d.defaultView.getComputedStyle(el); const b = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0 }
    const visible = sel => [...d.querySelectorAll(sel)].filter(vis).slice(0, 30).map(e => ({ tag: e.tagName, id: e.id, cls: e.className && e.className.baseVal === undefined ? e.className : '', text: (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60), r: R(e) }))
    const ctx = w.__humanoitCtx
    const r = ctx?.stage?.renderer
    return {
      outer: { topbar: R(document.querySelector('#topbar')), lib: R(document.querySelector('#library-pane')), ed: R(ifr) },
      activeTab: ctx?.tab, engine: ctx?.s?.engine, loading: ctx?.loading,
      gallery: visible('#editor-wrap ~ *, .gallery, .workspace, .viewport, .stage, .clothing-tools'),
      iframeVisibleTop: visible('.topbar, .gallery, .inspector, #viewport, .viewport, main, #app').slice(0, 15),
      clothingTools: visible('.clothing-tools button'),
      galleryChildren: d.querySelector('.gallery') ? [...d.querySelector('.gallery').children].filter(vis).map(e => ({ cls: e.className, r: R(e) })) : null,
      renderer: r ? { pixelRatio: r.getPixelRatio(), size: [r.domElement.width, r.domElement.height], shadow: r.shadowMap.enabled, info: JSON.parse(JSON.stringify(r.info.render)), memory: r.info.memory, autoReset: r.info.autoReset } : null,
      dpr: devicePixelRatio,
      foot: d.querySelector('.view-hint')?.innerText || '',
      ctxKeys: ctx ? Object.keys(ctx).slice(0, 80) : [],
      status: window.__studio.state
    }
  })
  console.log(JSON.stringify(info, null, 1))
  await page.screenshot({ path: path.join(OUT, 'r7-before.png') })
  // 空闲 4 秒内的渲染次数
  const frames = await page.evaluate(async () => {
    const w = document.querySelector('#editor').contentWindow, ctx = w.__humanoitCtx, r = ctx.stage.renderer
    let n = 0, orig = r.render.bind(r)
    r.render = (...a) => { n++; return orig(...a) }
    const p = ctx.stage.render
    let pn = 0; ctx.stage.onRender.add(() => pn++)
    await new Promise(res => setTimeout(res, 4000))
    return { renders: n, onRenderCalls: pn }
  })
  console.log('IDLE 4s', frames, 'logs', logs.slice(0, 10))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
