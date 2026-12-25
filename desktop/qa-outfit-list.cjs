// 列出编辑器 outfit 命令返回的全部内置服装/搭配，用于扩充服装库。
const path = require('path');
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'));
const BASE = process.env.BASE || 'http://127.0.0.1:5848';
(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(BASE + '/studio.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 });
  const o = await page.evaluate(async () => await window.__studio.bridge().outfit());
  console.log('keys', Object.keys(o));
  console.log('version', o.version, 'layers', JSON.stringify(o.layers).slice(0, 800));
  console.log('presets', o.presets?.length);
  for (const p of o.presets || []) console.log(JSON.stringify(p));
  await browser.close();
})().catch(e => { console.error('PROBE FAILED', e); process.exit(1); });
