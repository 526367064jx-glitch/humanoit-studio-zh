// 检查右栏 8×5 发型矩阵的真实发型映射与点击穿戴。
const path = require('path');
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'));
const BASE = process.env.BASE || 'http://127.0.0.1:5848';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push('PE ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 300)) });
  await page.goto(BASE + '/studio.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 });
  await sleep(1500);
  const cells = await page.evaluate(() => [...document.querySelectorAll('#lib-hair-matrix .cell')].map(c => ({ id: c.dataset.id, real: c.dataset.realId, name: c.querySelector('.cell-name')?.textContent, title: c.title })));
  console.log('cells', cells.length, 'withReal', cells.filter(c => c.real).length, 'uniqueReal', new Set(cells.map(c => c.real)).size);
  for (const c of cells) console.log(c.id, '→ real', c.real, '|', c.name, '|', (c.title || '').slice(0, 60));
  console.log('ERRORS', errs.length, errs.slice(0, 4).join(' | '));
  await browser.close();
})().catch(e => { console.error('PROBE FAILED', e); process.exit(1); });
