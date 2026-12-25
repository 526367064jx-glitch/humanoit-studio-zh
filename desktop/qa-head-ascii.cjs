// 头部区域 ASCII 放大检查：穿真实发丝前后。ID=0 只看初始状态。
const path = require('path'), fs = require('fs');
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'));
const BASE = process.env.BASE || 'http://127.0.0.1:5848';
const ID = Number(process.env.ID || 0);
const CROP = (process.env.CROP || '0,0,1,0.42').split(',').map(Number); // x0,y0,x1,y1 比例
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function art(page, dataUrl) {
  return page.evaluate(async ({ dataUrl, CROP }) => {
    const img = new Image(); img.src = dataUrl; await img.decode();
    const sx = Math.round(CROP[0] * img.width), sy = Math.round(CROP[1] * img.height);
    const sw = Math.round((CROP[2] - CROP[0]) * img.width), sh = Math.round((CROP[3] - CROP[1]) * img.height);
    const W = 88, H = Math.round(W * sh / sw * 0.5), c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data; const chars = ' .:-=+*#%@';
    // 统计背景亮度（取四角），以相对亮度做阈值，避免整幅全黑。
    let min = 255, max = 0, lum = []; for (let i = 0; i < d.length; i += 4) { const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; lum.push(l); if (l < min) min = l; if (l > max) max = l; }
    let out = []; for (let y = 0; y < H; y++) { let row = ''; for (let x = 0; x < W; x++) { const l = lum[y * W + x]; const t = (l - min) / Math.max(1, max - min); row += chars[Math.max(0, Math.min(9, Math.round(t * 9)))]; } out.push(row); }
    return { art: out.join('\n'), W, H, min, max };
  }, { dataUrl, CROP });
}
(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push('PE ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 300)) });
  await page.goto(BASE + '/studio.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 });
  await sleep(1500);
  // 先切到头部特写：工作台无此接口，改由 iframe 内的编辑器视角控制（这里只做预览像素检查）。
  const snap = async (tag) => {
    const img = await page.evaluate(() => window.__studio.bridge().previewImage(900));
    fs.writeFileSync(path.join('desktop/.qa-shots', 'head-' + tag + '.jpg'), Buffer.from(img.split(',')[1] || '', 'base64'));
    const a = await art(page, img); console.log('=== ' + tag + ' === min/max ' + a.min.toFixed(0) + '/' + a.max.toFixed(0) + '\n' + a.art);
    return img;
  };
  await snap('base');
  if (ID) {
    for (const id of String(ID).split(',').map(Number)) {
      const res = await page.evaluate(async (id) => { const b = window.__studio.bridge(); const t = performance.now(); try { return { ok: true, ms: Math.round(performance.now() - t), r: await b.wearSalonHair(id, { name: '真实发丝 #' + id }) } } catch (e) { return { ok: false, error: String(e?.stack || e) } } }, id);
      console.log('WEAR ' + id, JSON.stringify(res).slice(0, 900)); await sleep(4000);
      const img = await snap('after-' + id);
      const look = await page.evaluate(() => window.__studio.bridge().look()); console.log('LOOK', JSON.stringify(look));
    }
  }
  console.log('ERRORS', errs.length, errs.slice(0, 6).join(' | '));
  await browser.close();
})().catch(e => { console.error('PROBE FAILED', e); process.exit(1); });
