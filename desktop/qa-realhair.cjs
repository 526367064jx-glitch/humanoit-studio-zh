// 探针：真实发丝发型（wearSalonHair）—— 穿上、状态、耗时、报错。
const path = require('path'), fs = require('fs');
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'));
const BASE = process.env.BASE || 'http://127.0.0.1:5848';
const ID = Number(process.env.ID || 1);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push('PE ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 300)) });
  await page.goto(BASE + '/studio.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 });
  await sleep(1500);
  const shots = 'desktop/.qa-shots'; fs.mkdirSync(shots, { recursive: true });
  await page.locator('#editor').screenshot({ path: path.join(shots, 'realhair-before-' + ID + '.png') }).catch(() => {});
  const t0 = Date.now();
  const res = await page.evaluate(async (id) => {
    const b = window.__studio.bridge();
    const t = performance.now();
    try {
      const r = await b.wearSalonHair(id, { name: '真实发丝 #' + id });
      return { ok: true, ms: Math.round(performance.now() - t), r };
    } catch (e) { return { ok: false, ms: Math.round(performance.now() - t), error: String(e && e.stack || e) }; }
  }, ID);
  console.log('WEAR', JSON.stringify(res).slice(0, 1500));
  await sleep(6000);
  const st = await page.evaluate(async () => {
    const b = window.__studio.bridge();
    const st = b.state();
    return { state: st, img: (b.previewImage(480) || '').length };
  });
  console.log('AFTER', JSON.stringify(st).slice(0, 800));
  await page.locator('#editor').screenshot({ path: path.join(shots, 'realhair-after-' + ID + '.png') }).catch(() => {});
  await page.screenshot({ path: path.join(shots, 'realhair-full-' + ID + '.png') });
  console.log('ERRORS', errs.length, errs.slice(0, 5).join(' | '));
  await browser.close();
})().catch(e => { console.error('PROBE FAILED', e); process.exit(1); });
