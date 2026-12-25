// 人偶工坊 · 发型模板图鉴生成器
//
// 用途：把发型模板库里的每一款发型都用 3D 人偶真实渲染一遍，裁出「头肩人像」
// 缩略图，输出到：
//   public/hair-templates/<id>.jpg      —— 工作台「发型」页格子用的缩略图
//   docs/发型模板图/NN-<名称>.jpg        —— 可直接翻阅/转发的单张模板图
//   docs/发型模板图/00-发型模板总览.jpg   —— 36 款发型总览图
//   docs/发型模板图/01-卷度类型总览.jpg    —— 8 种卷度总览图
// 并顺带截一张工作台发型页的界面图到 desktop/shots/hair-library.png。
//
// 用法：先起本地服务（Vite 开发服务或桌面版内嵌服务），然后
//   node desktop/make-hair-gallery.cjs            （BASE 默认 http://127.0.0.1:5848）
// 环境变量：BASE=<url>、ONLY=<逗号分隔的模板 id>（只重渲染这几款）、SHEETS_ONLY=1（不重新渲染，只用现有缩略图重建总览图）
const path = require('path')
const fs = require('fs')
const os = require('os')
const repo = path.resolve(__dirname, '..')
const {chromium} = require(path.join(repo, 'node_modules/playwright-core'))

const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean)
const PUB = path.join(repo, 'public', 'hair-templates')
const DOCS = path.join(repo, 'docs', '发型模板图')
const SHOTS = path.join(repo, 'desktop', 'shots')
const sleep = ms => new Promise(r => setTimeout(r, ms))

// 根据发型长度与蓬松度决定取景范围：短发紧凑、长发露出更多发长、蓬松发多留一点宽度余量。
function hairCropRatio(tpl) {
  const len = Number(tpl?.changes?.length ?? 100), vol = Number(tpl?.changes?.volume ?? 0)
  let r = 0.30 + (len - 95) / 260 * 0.16
  r = Math.max(0.24, Math.min(0.46, r))
  r *= 1 + Math.max(0, Math.min(100, vol)) / 100 * 0.12
  return Math.min(0.50, r)
}
function fileToDataUrl(file) { return 'data:image/jpeg;base64,' + fs.readFileSync(file).toString('base64') }

function saveJpeg(dataUrl, file) {
  const b64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '')
  fs.writeFileSync(file, Buffer.from(b64, 'base64'))
}

// 在浏览器里把透明全身 PNG 裁剪成 4:5 头肩人像并铺上暖色影棚底。
// ratio：裁剪高度占全身可见高度的比例（由发型长度/蓬松度决定，发型越长取景越多）。
function cropPortrait(pngBase64, outW, ratio) {
  return (async () => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + pngBase64
    await img.decode()
    const W = img.naturalWidth, H = img.naturalHeight
    const c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, W, H).data
    let x0 = W, y0 = H, x1 = 0, y1 = 0, opaque = 0
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
      if (d[(y * W + x) * 4 + 3] > 24) {
        opaque++
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
      }
    }
    const transparent = opaque < (W * H) / 4 * 0.92
    let bw, bh, bx, by
    if (transparent && x1 > x0 && y1 > y0) {
      bx = x0; by = y0; bw = x1 - x0 + 1; bh = y1 - y0 + 1
    } else {
      // 兜底：不透明底 → 按全身居中的经验构图取景
      bw = Math.round(W * 0.55); bh = Math.round(H * 0.86); bx = Math.round((W - bw) / 2); by = Math.round(H * 0.05)
    }
    // 头肩构图：顶部留一点发顶余量；裁剪高度按发型长度自适应（短发是紧凑头像，长发/蓬松发露出更多发长）
    const r = Math.min(0.52, Math.max(0.22, Number(ratio) || 0.30))
    const cropH = Math.round(bh * r)
    const cropW = Math.round(cropH * 0.8)
    const top = Math.max(0, by - Math.round(bh * 0.012))
    // 水平中心：用头顶以下 18% 区域内的不透明像素重心，避免长发单侧披落把脸带偏
    let sumX = 0, cnt = 0
    if (transparent) {
      const bandEnd = Math.min(H, by + Math.round(cropH * 0.55))
      for (let y = by; y < bandEnd; y += 2) for (let x = 0; x < W; x += 2) {
        if (d[(y * W + x) * 4 + 3] > 24) { sumX += x; cnt++ }
      }
    }
    const centerX = cnt > 0 ? sumX / cnt : bx + bw / 2
    let sx = Math.round(centerX - cropW / 2)
    if (sx < 0) sx = 0; if (sx + cropW > W) sx = W - cropW
    const sy = Math.min(H - cropH, top)
    console.log('[gallery] bbox ' + JSON.stringify({W, H, transparent, bx, by, bw, bh, ratio: r, cropW, cropH, sx, sy, centerX: Math.round(centerX)}))
    const outH = Math.round(outW * 1.25)
    const o = document.createElement('canvas'); o.width = outW; o.height = outH
    const c2 = o.getContext('2d')
    // 暖色影棚底：左上柔光 → 右下暖灰
    const lin = c2.createLinearGradient(0, 0, outW, outH)
    lin.addColorStop(0, '#f3ebdf'); lin.addColorStop(0.55, '#e7dac6'); lin.addColorStop(1, '#cdb9a0')
    c2.fillStyle = lin; c2.fillRect(0, 0, outW, outH)
    const rad = c2.createRadialGradient(outW * 0.5, outH * 0.36, outW * 0.05, outW * 0.5, outH * 0.42, outW * 0.78)
    rad.addColorStop(0, 'rgba(255,251,243,.92)'); rad.addColorStop(1, 'rgba(255,251,243,0)')
    c2.fillStyle = rad; c2.fillRect(0, 0, outW, outH)
    c2.imageSmoothingEnabled = true; c2.imageSmoothingQuality = 'high'
    c2.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH)
    // 底部极淡暗角，让长发下摆自然融入背景
    const vig = c2.createLinearGradient(0, outH * 0.78, 0, outH)
    vig.addColorStop(0, 'rgba(40,26,14,0)'); vig.addColorStop(1, 'rgba(40,26,14,.10)')
    c2.fillStyle = vig; c2.fillRect(0, outH * 0.78, outW, outH * 0.22)
    return o.toDataURL('image/jpeg', 0.9)
  })()
}

// 生成总览图：输入 [{name, summary, dataUrl}]，深色展墙 + 金色标题。
function renderSheet(items, opts) {
  return (async () => {
    const {title, subtitle, cols, cellW, gap = 18, sheetW = 1680, indexBase = 1} = opts
    const rows = Math.ceil(items.length / cols)
    const imgH = Math.round(cellW * 1.25)
    const pad = 40, headH = 128, labelH = 56
    const sheetH = headH + rows * (imgH + labelH + gap) + pad - gap
    const cv = document.createElement('canvas'); cv.width = sheetW; cv.height = sheetH
    const g = cv.getContext('2d')
    const bg = g.createLinearGradient(0, 0, sheetW, sheetH)
    bg.addColorStop(0, '#1a140e'); bg.addColorStop(0.5, '#15100b'); bg.addColorStop(1, '#100c08')
    g.fillStyle = bg; g.fillRect(0, 0, sheetW, sheetH)
    // 顶部细金线
    const gl = g.createLinearGradient(pad, 0, sheetW - pad, 0)
    gl.addColorStop(0, 'rgba(231,180,107,0)'); gl.addColorStop(0.5, 'rgba(231,180,107,.75)'); gl.addColorStop(1, 'rgba(231,180,107,0)')
    g.fillStyle = gl; g.fillRect(pad, 36, sheetW - pad * 2, 1.5)
    g.textBaseline = 'alphabetic'
    g.fillStyle = '#f4ddb6'; g.font = '600 38px "Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif'
    g.fillText(title, pad, 92)
    g.fillStyle = '#a08d74'; g.font = '400 16px "Microsoft YaHei","PingFang SC",sans-serif'
    const tw = g.measureText(title).width
    if (subtitle) g.fillText(subtitle, pad + tw + 26, 92)
    const startX = Math.round((sheetW - (cols * cellW + (cols - 1) * gap)) / 2)
    const images = await Promise.all(items.map(it => new Promise((res, rej) => {
      const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = it.dataUrl
    })))
    items.forEach((it, i) => {
      const col = i % cols, row = Math.floor(i / cols)
      const x = startX + col * (cellW + gap), y = headH + row * (imgH + labelH + gap)
      // 圆角卡片底板
      g.save()
      const r = 10
      g.beginPath()
      g.moveTo(x + r, y); g.arcTo(x + cellW, y, x + cellW, y + imgH, r); g.arcTo(x + cellW, y + imgH, x, y + imgH, r)
      g.arcTo(x, y + imgH, x, y, r); g.arcTo(x, y, x + cellW, y, r); g.closePath()
      g.clip(); g.drawImage(images[i], x, y, cellW, imgH); g.restore()
      g.strokeStyle = 'rgba(231,180,107,.35)'; g.lineWidth = 1
      g.strokeRect(x + 0.5, y + 0.5, cellW - 1, imgH - 1)
      // 序号角标
      const num = String(i + indexBase).padStart(2, '0')
      g.fillStyle = 'rgba(20,14,9,.72)'; g.beginPath()
      const bx = x + 10, by = y + 10, bw = 36, bh = 24, br = 6
      g.moveTo(bx + br, by); g.arcTo(bx + bw, by, bx + bw, by + bh, br); g.arcTo(bx + bw, by + bh, bx, by + bh, br)
      g.arcTo(bx, by + bh, bx, by, br); g.arcTo(bx, by, bx + bw, by, br); g.closePath(); g.fill()
      g.fillStyle = '#f1d9b0'; g.font = '600 13px "Microsoft YaHei",sans-serif'; g.fillText(num, bx + 8, by + 17)
      // 名称 + 摘要
      g.fillStyle = '#f3e3c8'; g.font = '600 19px "Microsoft YaHei","PingFang SC",sans-serif'
      g.fillText(it.name, x + 2, y + imgH + 26)
      g.fillStyle = '#9c8970'; g.font = '400 12px "Microsoft YaHei","PingFang SC",sans-serif'
      g.fillText(it.summary || '', x + 2, y + imgH + 46)
    })
    return cv.toDataURL('image/jpeg', 0.9)
  })()
}

;(async () => {
  fs.mkdirSync(PUB, {recursive: true})
  fs.mkdirSync(DOCS, {recursive: true})
  fs.mkdirSync(SHOTS, {recursive: true})

  const browser = await chromium.launch({channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
  const context = await browser.newContext({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1})
  const page = await context.newPage()
  page.on('pageerror', e => console.log('[pageerror]', e.message))
  page.on('console', m => { const t = m.text(); if (m.type() === 'error') console.log('[console.error]', t.slice(0, 200)); else if (t.startsWith('[gallery]')) console.log(t) })

  console.log('打开', BASE + '/studio.html')
  await page.goto(BASE + '/studio.html', {waitUntil: 'domcontentloaded'})
  await page.waitForFunction(() => window.__studio && window.__studio.state && window.__studio.state.ready === true, null, {timeout: 180000})
  await page.waitForFunction(() => !!window.__studio.bridge() && window.__studio.bridge().ready(), null, {timeout: 60000})
  await sleep(1500)
  await page.click('.lib-tab[data-kind="hair"]')
  await page.waitForSelector('.hair-cell')

  const info = await page.evaluate(() => ({
    hair: window.__studio.state.hair.map(t => ({id: t.id, name: t.name, summary: t.summary, cut: t.cut, changes: t.changes || {}})),
    curls: window.__studio.state.curls.map(c => ({id: c.id, name: c.name, summary: c.summary, changes: c.changes})),
  }))
  console.log(`发型模板 ${info.hair.length} 个，卷度 ${info.curls.length} 种`)

  const sheetsOnly = !!process.env.SHEETS_ONLY
  const hairList = sheetsOnly ? [] : ONLY.length ? info.hair.filter(h => ONLY.includes(h.id)) : info.hair
  const curlList = (ONLY.length || sheetsOnly) ? [] : info.curls
  const total = hairList.length + curlList.length
  const results = {hair: [], curls: []}
  let n = 0

  const shoot = async (label, ratio = 0.30) => {
    const src = cropPortrait.toString()
    const png = await page.evaluate(async ({w, src, ratio}) => {
      const b = window.__studio.bridge()
      const t0 = performance.now()
      const res = await b.exportPng(2048, true)
      const t1 = performance.now()
      const fn = (0, eval)('(' + src + ')')
      const out = await fn(res.base64, w, ratio)
      console.log('[gallery] export ' + (t1 - t0).toFixed(0) + 'ms ' + res.bytes + 'B, crop ' + (performance.now() - t1).toFixed(0) + 'ms')
      return out
    }, {w: 480, src, ratio})
    return png
  }

  // 等待预览图刷新（每套一个模板后预览卡片会重绘）
  const waitPreviewChanged = async (prev, timeout = 120000) => {
    const start = Date.now()
    while (Date.now() - start < timeout) {
      const cur = await page.evaluate(() => document.querySelector('#preview-img')?.src || '')
      if (cur && cur !== prev) return cur
      await sleep(250)
    }
    return prev
  }

  const applyHair = async (id) => {
    const prev = await page.evaluate(() => document.querySelector('#preview-img')?.src || '')
    await page.evaluate(async (hid) => { await window.__studio.applyTemplate('hair', hid) }, id)
    await page.waitForFunction(hid => window.__studio.state.hairId === hid, id, {timeout: 180000})
    await waitPreviewChanged(prev)
    await sleep(600)
  }

  for (const tpl of hairList) {
    n++
    const t0 = Date.now()
    const ta = Date.now()
    await applyHair(tpl.id)
    const tb = Date.now()
    const jpeg = await shoot(tpl.name, hairCropRatio(tpl))
    const pubFile = path.join(PUB, tpl.id + '.jpg')
    saveJpeg(jpeg, pubFile)
    const idx = info.hair.findIndex(h => h.id === tpl.id) + 1
    const docFile = path.join(DOCS, `${String(idx).padStart(2, '0')}-${tpl.name}.jpg`)
    saveJpeg(jpeg, docFile)
    results.hair.push({id: tpl.id, name: tpl.name, summary: tpl.summary, dataUrl: jpeg})
    console.log(`[${n}/${total}] ${tpl.name} (${tpl.id}) → ${path.basename(docFile)}  取景 ${hairCropRatio(tpl).toFixed(3)}  ${((Date.now() - t0) / 1000).toFixed(1)}s (apply ${((tb - ta) / 1000).toFixed(1)}s)`)
  }

  // 卷度：统一套在「黑长直」上看卷度差异
  const curlBase = 'silk-long'
  const curlBaseInfo = info.hair.find(h => h.id === curlBase)
  for (const curl of curlList) {
    n++
    const t0 = Date.now()
    await applyHair(curlBase)
    const prev = await page.evaluate(() => document.querySelector('#preview-img')?.src || '')
    await page.evaluate(async (changes) => { await window.__studio.bridge().hairStyle(null, changes) }, curl.changes)
    await waitPreviewChanged(prev)
    await sleep(600)
    const jpeg = await shoot(curl.name, hairCropRatio(curlBaseInfo))
    saveJpeg(jpeg, path.join(PUB, 'curl-' + curl.id + '.jpg'))
    const cidx = info.curls.findIndex(c => c.id === curl.id) + 1
    saveJpeg(jpeg, path.join(DOCS, `卷度-${String(cidx).padStart(2, '0')}-${curl.name}.jpg`))
    results.curls.push({name: curl.name, summary: curl.summary, dataUrl: jpeg})
    console.log(`[${n}/${total}] 卷度 · ${curl.name}  ${((Date.now() - t0) / 1000).toFixed(1)}s`)
  }

  // 总览图
  const sheetSrc = renderSheet.toString()
  if (!ONLY.length) {
    const sheetItems = info.hair.map(t => ({name: t.name, summary: t.summary, dataUrl: fileToDataUrl(path.join(PUB, t.id + '.jpg'))}))
    const sheet = await page.evaluate(async ({items, opts, src}) => await (0, eval)('(' + src + ')')(items, opts), {
      items: sheetItems,
      opts: {title: '人偶工坊 · 发型模板图鉴', subtitle: `${sheetItems.length} 款一键发型 · 全部由 3D 人偶实时渲染`, cols: 6, cellW: 250, gap: 18, sheetW: 1680, indexBase: 1},
      src: sheetSrc,
    })
    saveJpeg(sheet, path.join(DOCS, '00-发型模板总览.jpg'))
    console.log('总览图 → docs/发型模板图/00-发型模板总览.jpg')
  }
  if (!ONLY.length) {
    const curlItems = info.curls.map(c => ({name: c.name, summary: c.summary, dataUrl: fileToDataUrl(path.join(PUB, 'curl-' + c.id + '.jpg'))}))
    const sheet = await page.evaluate(async ({items, opts, src}) => await (0, eval)('(' + src + ')')(items, opts), {
      items: curlItems,
      opts: {title: '人偶工坊 · 卷度类型总览', subtitle: '统一套用在「黑长直」上 · 8 种卷度质感', cols: 4, cellW: 372, gap: 22, sheetW: 1680, indexBase: 1},
      src: sheetSrc,
    })
    saveJpeg(sheet, path.join(DOCS, '01-卷度类型总览.jpg'))
    console.log('卷度总览图 → docs/发型模板图/01-卷度类型总览.jpg')
  }

  // 界面截图（回到发型页顶部）
  try {
    await page.evaluate(() => { document.querySelector('.lib-tab[data-kind="hair"]')?.click(); const pane = document.querySelector('#library-pane'); if (pane) pane.scrollTop = 0 })
    await sleep(800)
    await page.screenshot({path: path.join(SHOTS, 'hair-library.png')})
    console.log('界面截图 → desktop/shots/hair-library.png')
  } catch (e) { console.log('界面截图失败（忽略）', e.message) }

  await browser.close()
  console.log('完成')
})().catch(async e => { console.error(e); process.exit(1) })
