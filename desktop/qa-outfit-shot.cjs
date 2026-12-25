// 测时：换一套服装需要多久，取预览图需要多久（用于决定服装库预览图的生成方式）。
const path = require('path');
const fs = require('fs');
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'));
const BASE = process.env.BASE || 'http://127.0.0.1:5848';
const OUT = path.join(process.cwd(), 'desktop', '.qa-shots');
(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  let t = Date.now();
  await page.goto(BASE + '/studio.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 });
  console.log('ready in', ((Date.now() - t) / 1000).toFixed(1), 's');
  for (const ids of [['formal-dress', ['slipDress', 'pendant', 'choker']], ['tourTee', 'plaidMini', 'highTops']]) {
    t = Date.now();
    const layers = await page.evaluate(ids => window.__studio.bridge().wearOutfit(ids), ids[1]);
    console.log('wearOutfit', ids[0], 'in', ((Date.now() - t) / 1000).toFixed(1), 's layers', layers.layers.length);
    t = Date.now();
    const img = await page.evaluate(() => window.__studio.bridge().previewImage(360));
    console.log('previewImage in', ((Date.now() - t) / 1000).toFixed(1), 's len', img.length);
    fs.writeFileSync(path.join(OUT, 'outfit-' + ids[0] + '.jpg'), Buffer.from(img.split(',')[1] || '', 'base64'));
  }
  await browser.close();
})().catch(e => { console.error('PROBE FAILED', e); process.exit(1); });
