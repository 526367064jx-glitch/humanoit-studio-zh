// 点击右栏 8×5 发型矩阵一格：应穿上对应的真实发丝发型（而非程序化模板）。
const path = require('path'), fs = require('fs');
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'));
const BASE = process.env.BASE || 'http://127.0.0.1:5848';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push('PE ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 300)) });
  await page.goto(BASE + '/studio.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 });
  await sleep(1200);
  const id = process.env.CELL || 'mx-shoulder-wave';
  const real = await page.evaluate((id) => document.querySelector(`#lib-hair-matrix .cell[data-id="${id}"]`)?.dataset.realId, id);
  console.log('cell', id, 'real', real);
  const t0 = Date.now();
  await page.locator(`#lib-hair-matrix .cell[data-id="${id}"]`).click();
  let ok = false;
  for (let i = 0; i < 90; i++) { await sleep(1000); const st = await page.evaluate(() => ({ busy: window.__studio.state.applying, look: window.__studio.bridge().look(), ready: window.__studio.state.ready })); if (!st.busy && i > 1) { console.log('SETTLED after', Math.round((Date.now() - t0) / 1000) + 's', JSON.stringify(st.look).slice(0, 400)); ok = !!st.look.strandOnly; break; } }
  const misc = await page.evaluate(() => ({ sel: document.querySelector('#lib-hair-matrix .cell.selected')?.dataset.id || '', toast: document.querySelector('#toast')?.textContent || '', sel2: document.querySelector('#lib-hair-matrix .cell.selected')?.dataset.realId || '' }));
  console.log('RESULT', JSON.stringify({ ok, ...misc }));
  await page.screenshot({ path: 'desktop/.qa-shots/hairclick.png' });
  console.log('ERRORS', errs.length, errs.slice(0, 5).join(' | '));
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error('PROBE FAILED', e); process.exit(1); });
