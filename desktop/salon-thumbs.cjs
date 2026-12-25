// 真实发型库缩略图离线烘焙：用 Playwright Chromium 打开 /salon-thumbs.html，把 343 款发型逐款渲染为 216×270 JPEG。
// 用法：BASE=http://127.0.0.1:5848 node desktop/salon-thumbs.cjs            （跳过已有）
//       BASE=... node desktop/salon-thumbs.cjs --force                      （全部重做）
//       BASE=... node desktop/salon-thumbs.cjs --probe 6                    （只抽样并打印像素统计）
const path = require('path')
const fs = require('fs')
const repo = path.resolve(__dirname, '..')
const { chromium } = require(path.join(repo, 'node_modules/playwright-core'))

const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUT = process.env.OUT || path.join(repo, 'public/salon/thumb')
const force = process.argv.includes('--force')
const probeArg = process.argv.indexOf('--probe')
const probeCount = probeArg >= 0 ? Number(process.argv[probeArg + 1] || 6) : 0

function stat(url) {
  return fetch(url).then(r => r.json())
}

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch({
    channel: 'chromium', headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  })
  const page = await browser.newPage({ viewport: { width: 480, height: 480 } })
  page.on('pageerror', e => console.log('[pageerror]', e.message))
  page.on('console', m => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 260)) })
  await page.goto(BASE + '/salon-thumbs.html', { waitUntil: 'load' })
  await page.waitForFunction(() => window.__salonThumbReady === true, null, { timeout: 180000 })
  const info = await page.evaluate(() => ({ count: window.__salonThumb.count, ids: window.__salonThumb.index.styles.map(s => s.id) }))
  console.log('styles:', info.count)
  let ids = info.ids
  if (probeCount > 0) {
    const step = Math.max(1, Math.floor(ids.length / probeCount))
    ids = ids.filter((_, i) => i % step === 0).slice(0, probeCount)
  }
  let done = 0, bytes = 0
  const t0 = Date.now()
  for (const id of ids) {
    const dest = path.join(OUT, id + '.jpg')
    if (!force && probeCount === 0 && fs.existsSync(dest)) { done++; continue }
    const t = Date.now()
    const dataUrl = await page.evaluate(id => window.__salonThumb.render(id), id)
    const buf = Buffer.from(dataUrl.split(',')[1], 'base64')
    const target = probeCount > 0 ? path.join(OUT, 'probe-' + id + '.jpg') : dest
    fs.writeFileSync(target, buf)
    bytes += buf.length
    done++
    if (probeCount > 0) {
      const s = await page.evaluate(async (url) => {
        const img = new Image(); img.src = url; await img.decode()
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
        const g = c.getContext('2d'); g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, c.width, c.height).data
        const bg = [0x1d, 0x17, 0x12]
        let sum = 0, obj = 0, bright = 0, hair = 0
        const n = d.length / 4
        for (let i = 0; i < d.length; i += 4) {
          const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
          sum += l
          const dist = Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2])
          if (dist > 24) obj++
          if (l > 150) bright++
          if (dist > 24 && l < 70) hair++
        }
        return { w: img.width, h: img.height, mean: +(sum / n).toFixed(1), objFrac: +(obj / n).toFixed(3), darkObjFrac: +(hair / n).toFixed(3), brightFrac: +(bright / n).toFixed(3) }
      }, dataUrl)
      console.log(`probe #${id}: ${Date.now() - t}ms ${buf.length}B`, JSON.stringify(s))
    } else if (done % 25 === 0) {
      console.log(`  ${done}/${ids.length}  ${((Date.now() - t0) / 1000).toFixed(0)}s  ${(bytes / 1048576).toFixed(1)}MB  last=${Date.now() - t}ms`)
    }
  }
  console.log(`done ${done}/${ids.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s, ${(bytes / 1048576).toFixed(1)}MB written`)
  if (probeCount > 0) {
    const s = await stat(BASE + '/salon/index.json')
    console.log('index ok:', s.count)
  }
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
