// 图像程序化质检：读取生成的 JPEG，输出分区明暗统计（无需人工看图）
const path = require('path')
const fs = require('fs')
const repo = path.resolve(__dirname, '..')
const {chromium} = require(path.join(repo, 'node_modules/playwright-core'))
const files = process.argv.slice(2)
;(async () => {
  const browser = await chromium.launch({channel: 'chromium', headless: true})
  const page = await browser.newPage()
  for (const f of files) {
    const b64 = fs.readFileSync(f).toString('base64')
    const r = await page.evaluate(async (b64) => {
      const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode()
      const W = img.naturalWidth, H = img.naturalHeight
      const c = document.createElement('canvas'); c.width = W; c.height = H
      const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, W, H).data
      const lum = (x, y) => { const i = (y * W + x) * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] }
      const rowFrac = (y0, y1, test) => { let n = 0, t = 0; for (let y = y0; y < y1; y += 2) for (let x = 0; x < W; x += 2) { n++; if (test(lum(x, y))) t++ } return +(t / n).toFixed(3) }
      const rows = Math.max(1, Math.round(H / 20))
      const bands = []
      for (let i = 0; i < 20; i++) bands.push(rowFrac(Math.floor(i * H / 20), Math.floor((i + 1) * H / 20), l => l < 150))
      // 每行的“深色”像素横向重心（判断头部是否居中）
      const darkBand = (y0, y1) => { let sx = 0, n = 0; for (let y = Math.floor(y0); y < y1; y += 2) for (let x = 0; x < W; x += 2) if (lum(x, y) < 150) { sx += x; n++ } return n ? +(sx / n / W).toFixed(3) : null }
      return {W, H, topBandDark: bands[0], bands, centerX: [darkBand(H * 0.02, H * 0.12), darkBand(H * 0.12, H * 0.25), darkBand(H * 0.25, H * 0.5), darkBand(H * 0.5, H * 0.8)], bottomDark: rowFrac(H * 0.9, H, l => l < 150)}
    }, b64)
    console.log(path.basename(f), JSON.stringify(r))
  }
  await browser.close()
})()
