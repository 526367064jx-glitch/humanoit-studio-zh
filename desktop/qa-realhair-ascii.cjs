// 文本化外观检查：在 dev 服务器上穿真实发丝发型，输出预览 JPEG 的 ASCII 灰度图与状态。
// 用法：ID=1 node desktop/qa-realhair-ascii.cjs   （ID=0 表示只截“穿之前”）
const path = require('path'), fs = require('fs');
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'));
const BASE = process.env.BASE || 'http://127.0.0.1:5848';
const ID = Number(process.env.ID || 0);
const sleep = ms => new Promise(r => setTimeout(r, ms));
function asciiFromDataUrl(dataUrl) {
  return (async () => {
    const img = new Image(); img.src = dataUrl; await img.decode();
    const W = 84, H = 46, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data; const chars = ' .:-=+*#%@'; let out = [], dark = 0;
    for (let y = 0; y < H; y++) { let row = ''; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const l = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255; if (l < 0.45) dark++; row += chars[Math.max(0, Math.min(9, Math.round((1 - l) * 9)))]; } out.push(row); }
    return { art: out.join('\n'), darkRatio: +(dark / (W * H)).toFixed(3) };
  })();
}
(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push('PE ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 300)) });
  await page.goto(BASE + '/studio.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 });
  await sleep(1500);
  const show = async (tag) => {
    const r = await page.evaluate(async () => {
      const b = window.__studio.bridge();
      const f = document.querySelector('#editor');
      // 让 iframe 里的编辑器把镜头拉近到头部：bridge 无此接口，先看整身预览。
      return { look: b.look(), img: (b.previewImage(420) || ''), state: b.state() };
    });
    fs.writeFileSync(path.join('desktop/.qa-shots', 'ascii-' + tag + '.jpg'), Buffer.from(r.img.split(',')[1] || '', 'base64'));
    const a = await page.evaluate(asciiFromDataUrl, r.img);
    console.log('=== ' + tag + ' ===', JSON.stringify({ look: r.look, state: r.state, darkRatio: a.darkRatio }));
    console.log(a.art);
  };
  await show('before' + (ID ? '' : ''));
  if (ID) {
    const res = await page.evaluate(async (id) => {
      const b = window.__studio.bridge(); const t = performance.now();
      try { const r = await b.wearSalonHair(id, { name: '真实发丝 #' + id + ' · ' + (id === 1 ? '长直发' : '款式' + id) }); return { ok: true, ms: Math.round(performance.now() - t), r }; }
      catch (e) { return { ok: false, ms: Math.round(performance.now() - t), error: String(e && e.stack || e) }; }
    }, ID);
    console.log('WEAR', JSON.stringify(res).slice(0, 1200));
    await sleep(5000);
    await show('after' + ID);
  }
  console.log('ERRORS', errs.length, errs.slice(0, 6).join(' | '));
  await browser.close();
})().catch(e => { console.error('PROBE FAILED', e); process.exit(1); });
