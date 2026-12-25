// 探针：从内嵌编辑器读取完整控制项目录（开发服务器需运行在 BASE）。
const path = require('path'), fs = require('fs');
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'));
const BASE = process.env.BASE || 'http://127.0.0.1:5848';
(async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(BASE + '/studio.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 });
  let frame = null;
  for (let i = 0; i < 30 && !frame; i++) { frame = page.frames().find(f => f.url().includes('editor?embed')); if (!frame) await new Promise(r => setTimeout(r, 1000)); }
  if (!frame) throw new Error('editor frame not found: ' + page.frames().map(f => f.url()).join(' | '));
  const list = await frame.evaluate(async () => {
    const mod = await import('/src/automation/controls-catalog.js');
    const cat = mod.controlCatalog(window.humanoit);
    const out = [];
    for (const [id, e] of cat) out.push({ id, label: e.info.label, group: e.info.group, unit: e.info.unit, min: e.info.min, max: e.info.max, step: e.info.step, value: e.info.value });
    return out;
  });
  fs.mkdirSync('desktop/.qa-shots', { recursive: true });
  fs.writeFileSync('desktop/.qa-shots/controls-catalog.json', JSON.stringify(list, null, 1));
  const groups = {};
  for (const c of list) groups[c.group] = (groups[c.group] || 0) + 1;
  console.log('TOTAL', list.length, 'unlocked-ok', 'groups', JSON.stringify(groups));
  const re = /neck|shoulder|chest|waist|hip|thigh|arm|bust|glute|breast|torso|depth|width|slouch|posture/i;
  for (const c of list) if (/^(proportion|breasts|glutes|contour)/.test(c.id) || (c.id.startsWith('body.') && re.test(c.label))) console.log(JSON.stringify(c));
  await browser.close();
})().catch(e => { console.error('PROBE FAILED', e); process.exit(1); });
