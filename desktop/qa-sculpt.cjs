// 探针：细节塑形浮动滑块面板（预览区左上角、小巧可收起、拖动实时预览、一次撤销、恢复默认、英文界面）。
const path = require('path'), fs = require('fs');
const { chromium } = require(path.join(process.cwd(), 'node_modules/playwright-core'));
const BASE = process.env.BASE || 'http://127.0.0.1:5848';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shots = path.join('desktop', '.qa-shots');
(async () => {
  fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })).newPage();
  const errs = []; page.on('pageerror', e => errs.push('PE ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 200)); });
  await page.goto(BASE + '/studio.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, { timeout: 180000 });
  await page.waitForFunction(() => { try { return window.__studio.bridge().ready() === true; } catch { return false; } }, null, { timeout: 180000 });
  await sleep(1500);
  const fails = [];
  const check = (name, ok, detail) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail !== undefined ? ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); if (!ok) fails.push(name); };
  const panelInfo = () => page.evaluate(() => {
    const q = s => document.querySelector(s);
    const rect = e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const p = q('#sculpt-panel'), w = q('#editor-wrap'), t = q('#sculpt-toggle'), n = q('.sculpt-name'), c = q('.sculpt-chip');
    return { open: p.classList.contains('open'), bodyHidden: q('#sculpt-body').hidden, expanded: t.getAttribute('aria-expanded'), panel: rect(p), wrap: rect(w),
      nameFont: n ? parseFloat(getComputedStyle(n).fontSize) : null, chipFont: c ? parseFloat(getComputedStyle(c).fontSize) : null,
      toggleFont: parseFloat(getComputedStyle(t).fontSize), status: q('#sculpt-status').textContent, rows: document.querySelectorAll('.sculpt-row').length,
      chips: [...document.querySelectorAll('.sculpt-chip')].map(e => e.textContent), group: q('.sculpt-chip.on')?.dataset.group };
  });
  const ctl = ids => page.evaluate(ids => window.__studio.bridge().controls(ids), ids);
  const undoLen = () => page.evaluate(() => document.querySelector('iframe#editor')?.contentWindow?.__humanoitCtx?.undo?.length ?? -1);

  // ---- A. 默认收起：预览区左上角一枚小胶囊 ----
  let info = await panelInfo();
  console.log('COLLAPSED', JSON.stringify(info));
  check('默认收起', !info.open && info.bodyHidden === true && info.expanded === 'false');
  check('位于预览区左上角', info.panel.x - info.wrap.x <= 14 && info.panel.y - info.wrap.y <= 14 && info.panel.x - info.wrap.x >= 4 && info.panel.y - info.wrap.y >= 4, { panel: info.panel, wrap: info.wrap });
  check('收起态小巧（高 ≤ 34，宽 ≤ 140）', info.panel.h <= 34 && info.panel.w <= 140);

  // ---- B. 点击顶栏「细节塑形」展开 ----
  await page.locator('#btn-sculpt').click();
  await page.waitForFunction(() => document.querySelector('#sculpt-panel').classList.contains('open'));
  await sleep(600);
  info = await panelInfo();
  console.log('OPEN', JSON.stringify(info));
  check('展开显示滑杆', info.open && info.bodyHidden === false && info.expanded === 'true' && info.rows >= 6);
  check('七组分类齐全', info.chips.length === 7, info.chips);
  check('面板小巧（宽 ≤ 240，高 ≤ 预览区 55%）', info.panel.w <= 240 && info.panel.h <= info.wrap.h * 0.55, { panel: info.panel, wrapH: info.wrap.h });
  check('字号缩小（行名 ≤ 11px，分类 ≤ 10.5px，标题 ≤ 12px）', info.nameFont <= 11 && info.chipFont <= 10.5 && info.toggleFont <= 12, { name: info.nameFont, chip: info.chipFont, toggle: info.toggleFont });
  await page.screenshot({ path: path.join(shots, 'sculpt-panel-open.png'), timeout: 120000 });

  // ---- C. 真实鼠标拖动：按住期间实时预览（bodyPreview 生效、值已变、尚未记撤销） ----
  await page.locator('.sculpt-chip[data-group="head"]').click();
  await sleep(300);
  const ids = ['proportion.shoulder', 'proportion.head', 'breasts.left.size', 'breasts.right.size', 'face.cheekbone'];
  const before = await ctl(ids), undo0 = await undoLen();
  console.log('BEFORE', JSON.stringify(before), 'undo', undo0);
  const range = page.locator('.sculpt-row[data-id="proportion.shoulder"] input.sculpt-range');
  const bb = await range.boundingBox();
  const y = bb.y + bb.height / 2, x0 = bb.x + bb.width * 0.55, x1 = bb.x + bb.width * 0.86;
  await page.mouse.move(x0, y);
  await page.mouse.down();
  const mids = [];
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(x0 + (x1 - x0) * i / 8, y, { steps: 3 });
    await sleep(140);
    if (i === 4 || i === 8) {
      const mid = await page.evaluate(() => {
        const ctx = document.querySelector('iframe#editor')?.contentWindow?.__humanoitCtx;
        const bp = ctx?.bodyPreview;
        let deltaMax = 0, deltaCount = 0;
        if (bp?.delta) { for (let k = 0; k < bp.delta.length; k++) { const a = Math.abs(bp.delta[k]); if (a > 1e-5) { deltaCount++; if (a > deltaMax) deltaMax = a; } } }
        return { value: window.__studio.bridge().controls(['proportion.shoulder'])['proportion.shoulder'], status: document.querySelector('#sculpt-status').textContent,
          hasPreview: !!bp, deltaCount, deltaMax: Math.round(deltaMax * 1000) / 1000, undo: ctx?.undo?.length, pending: !!ctx?.pending,
          valText: document.querySelector('.sculpt-row[data-id="proportion.shoulder"] .sculpt-val').textContent };
      });
      mids.push({ i, ...mid });
      if (i === 8) await page.screenshot({ path: path.join(shots, 'sculpt-live-dragging.png'), timeout: 120000 });
    }
  }
  console.log('MIDDRAG', JSON.stringify(mids));
  const lastMid = mids[mids.length - 1];
  check('按住未松手时数值已实时变化', lastMid.value !== before['proportion.shoulder'] && lastMid.valText !== '0%', { value: lastMid.value, label: lastMid.valText });
  check('按住期间实时预览生效（bodyPreview 已生成位移）', lastMid.hasPreview && lastMid.pending && lastMid.deltaCount > 0, { deltaCount: lastMid.deltaCount, deltaMax: lastMid.deltaMax });
  check('拖动中显示「实时预览中…」', lastMid.status.includes('实时预览'), lastMid.status);
  check('拖动中不增加撤销步数', lastMid.undo === undo0, { mid: lastMid.undo, before: undo0 });
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('#sculpt-status').textContent.includes('已应用'), null, { timeout: 60000 });
  await sleep(800);
  let after = await ctl(ids), undo1 = await undoLen();
  const post = await page.evaluate(() => { const c = document.querySelector('iframe#editor').contentWindow?.__humanoitCtx; return ({ status: document.querySelector('#sculpt-status').textContent, preview: !!c?.bodyPreview, pending: !!c?.pending, valText: document.querySelector('.sculpt-row[data-id="proportion.shoulder"] .sculpt-val').textContent, toast: document.querySelector('#toast').textContent }); });
  console.log('AFTER-DRAG', JSON.stringify(after), 'undo', undo1, JSON.stringify(post));
  check('松手后数值保留且界面一致', Math.abs(after['proportion.shoulder'] - lastMid.value) < 0.001 && post.valText === lastMid.valText, { ctl: after['proportion.shoulder'], text: post.valText });
  check('一次拖动只记一次撤销', undo1 === undo0 + 1, { undo0, undo1 });
  check('松手后结束预览并显示已应用', post.preview === false && post.pending === false && post.status.includes('已应用'));
  await page.screenshot({ path: path.join(shots, 'sculpt-live-after-drag.png'), timeout: 120000 });

  // ---- D. 成对部位左右联动（真实拖动胸部大小） ----
  await page.locator('.sculpt-chip[data-group="bust"]').click();
  await sleep(300);
  const rb = page.locator('.sculpt-row[data-id="breasts.left.size"] input.sculpt-range');
  const bb2 = await rb.boundingBox();
  const y2 = bb2.y + bb2.height / 2;
  await page.mouse.move(bb2.x + bb2.width * 0.55, y2); await page.mouse.down();
  await page.mouse.move(bb2.x + bb2.width * 0.82, y2, { steps: 10 });
  await sleep(500);
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('#sculpt-status').textContent.includes('已应用'), null, { timeout: 60000 });
  await sleep(600);
  after = await ctl(ids); const undo2 = await undoLen();
  console.log('AFTER-BUST', JSON.stringify(after), 'undo', undo2);
  check('成对部位左右同步', after['breasts.left.size'] === after['breasts.right.size'] && Math.abs(after['breasts.left.size'] - before['breasts.left.size']) > 0.5, { left: after['breasts.left.size'], right: after['breasts.right.size'] });
  check('第二次拖动后撤销步数 +1', undo2 === undo0 + 2, { undo2 });
  await page.screenshot({ path: path.join(shots, 'sculpt-bust.png'), timeout: 120000 });

  // ---- E. 面部项目（程序派发 input+change，仍实时+收尾） ----
  await page.locator('.sculpt-chip[data-group="face"]').click();
  await sleep(250);
  const faceRes = await page.evaluate(() => {
    const row = document.querySelector('.sculpt-row[data-id="face.cheekbone"]');
    if (!row) return { err: 'row missing' };
    const r = row.querySelector('input[type=range]'); r.value = '35';
    r.dispatchEvent(new Event('input', { bubbles: true }));
    r.dispatchEvent(new Event('change', { bubbles: true }));
    return { val: row.querySelector('.sculpt-val').textContent };
  });
  await page.waitForFunction(() => document.querySelector('#sculpt-status').textContent.includes('已应用'), null, { timeout: 60000 });
  await sleep(600);
  after = await ctl(ids); const undo3 = await undoLen();
  console.log('AFTER-FACE', JSON.stringify(faceRes), JSON.stringify(after), 'undo', undo3);
  check('面部滑块生效且只记一次撤销', Math.abs(after['face.cheekbone'] - 35) < 0.01 && undo3 === undo0 + 3, { cheekbone: after['face.cheekbone'], undo3 });

  // ---- F. 本组恢复 / 全部恢复 / 收起展开 / 撤销 ----
  await page.locator('.sculpt-chip[data-group="bust"]').click();
  await sleep(250);
  await page.locator('#sculpt-reset-group').click();
  await page.waitForFunction(() => document.querySelector('#sculpt-status').textContent.includes('已恢复默认值'), null, { timeout: 60000 });
  await sleep(800);
  after = await ctl(ids);
  console.log('AFTER resetGroup', JSON.stringify(after), 'status:', await page.locator('#sculpt-status').textContent());
  check('本组恢复把左右胸复原', after['breasts.left.size'] === before['breasts.left.size'] && after['breasts.right.size'] === before['breasts.right.size']);
  await page.locator('#sculpt-reset-all').click();
  await page.waitForFunction(() => document.querySelector('#sculpt-status').textContent.includes('已恢复默认值'), null, { timeout: 60000 });
  await sleep(1000);
  after = await ctl(ids); const undo4 = await undoLen();
  console.log('AFTER resetAll', JSON.stringify(after), 'undo', undo4, 'status:', await page.locator('#sculpt-status').textContent());
  check('全部恢复把肩宽与颧骨复原为 0', Math.abs(after['proportion.shoulder']) < 1e-6 && Math.abs(after['face.cheekbone']) < 1e-6, { shoulder: after['proportion.shoulder'], cheekbone: after['face.cheekbone'] });
  check('恢复默认也各记一次撤销', undo4 === undo0 + 5, { undo4 });
  await page.locator('#btn-undo').click();
  await sleep(3000);
  after = await ctl(ids);
  console.log('AFTER undo', JSON.stringify(after));
  check('撤销恢复全部默认后可重做本组状态', after['breasts.left.size'] === before['breasts.left.size']);
  // 撤销后切到头颈组：面板里的滑杆与数值应随实际模型同步（而非停留在全 0）
  await page.locator('.sculpt-chip[data-group="head"]').click();
  await sleep(400);
  const sync = await page.evaluate(() => { const row = document.querySelector('.sculpt-row[data-id="proportion.shoulder"]'); return { range: Number(row.querySelector('input.sculpt-range').value), out: row.querySelector('.sculpt-val').textContent, ctl: window.__studio.bridge().controls(['proportion.shoulder'])['proportion.shoulder'] }; });
  console.log('UNDO-SYNC', JSON.stringify(sync));
  check('撤销后塑形面板数值与模型同步', sync.range === sync.ctl && sync.ctl === 15 && sync.out === '+15%', sync);

  // ---- G. 收起按钮 / 小胶囊切换 / 字体与面板尺寸 ----
  await page.locator('#sculpt-done').click();
  await sleep(300);
  info = await panelInfo();
  check('点「收起」折叠为小胶囊', !info.open && info.bodyHidden === true && info.panel.h <= 34);
  await page.locator('#sculpt-toggle').click();
  await sleep(400);
  info = await panelInfo();
  check('点小胶囊可再次展开', info.open && info.bodyHidden === false && info.panel.w <= 240);
  await page.screenshot({ path: path.join(shots, 'sculpt-panel-expanded2.png'), timeout: 120000 });

  // ---- H. 英文界面本地化 ----
  await page.evaluate(() => window.__studio.setLanguage('en'));
  await sleep(800);
  const en = await page.evaluate(() => ({ chips: [...document.querySelectorAll('.sculpt-chip span')].slice(0, 3).map(e => e.textContent), title: document.querySelector('#sculpt-toggle .sculpt-title').textContent, foot: [...document.querySelectorAll('.sculpt-mini span')].map(e => e.textContent), status: document.querySelector('#sculpt-status').textContent, catLabel: document.querySelector('#sculpt-cats').getAttribute('aria-label') }));
  console.log('EN', JSON.stringify(en));
  check('英文界面下分类与按钮均为英文', en.chips.every(t => /^[\x20-\x7e]+$/.test(t)) && en.foot.every(t => /^[\x20-\x7e]+$/.test(t)) && en.catLabel === 'Sculpt areas', en);
  await page.screenshot({ path: path.join(shots, 'sculpt-panel-en.png'), timeout: 120000 });
  await page.evaluate(() => window.__studio.setLanguage('zh'));
  await sleep(500);

  console.log('PAGE ERRORS', errs.length, errs.slice(0, 6).join(' ; '));
  console.log('RESULT', fails.length ? 'FAILED: ' + fails.join(' | ') : 'ALL PASS');
  await browser.close();
  process.exit(fails.length || errs.length ? 1 : 0);
})().catch(e => { console.error('PROBE FAILED', e); process.exit(1); });
