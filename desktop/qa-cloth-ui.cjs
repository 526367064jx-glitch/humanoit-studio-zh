// 服装库 UI 探针：打开弹窗→分类筛选→真实换装→清除→语言切换，全程走界面点击。
const path=require('path'),fs=require('fs');
const {chromium}=require(path.join(process.cwd(),'node_modules/playwright-core'));
const BASE=process.env.BASE||'http://127.0.0.1:5848';
const OUT=process.env.OUT||path.join(process.cwd(),'desktop/.qa-shots/cloth-ui');
fs.mkdirSync(OUT,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const browser=await chromium.launch({channel:'chromium',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx=await browser.newContext({viewport:{width:1440,height:900}});
  const page=await ctx.newPage();const errs=[];
  page.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,240))});
  page.on('pageerror',e=>errs.push('PE '+e.message));
  await page.goto(BASE+'/studio.html',{waitUntil:'load'});
  await page.waitForFunction(()=>window.__studio&&window.__studio.state.ready===true,null,{timeout:180000});
  await sleep(800);
  const keys=await page.evaluate(async()=>{const o=await window.__studio.bridge().outfit();return {layerKeys:Object.keys(o.layers[0]||{}),sample:o.layers.map(l=>({type:l.type,preset:l.preset||null}))}});
  console.log('layer keys',JSON.stringify(keys));
  const btn=page.locator('#btn-cloth');
  console.log('btn text',await btn.innerText(),'visible',await btn.isVisible());
  await btn.click(); await sleep(600);
  const info=async()=>page.evaluate(()=>{const c=window.__studio.clothing();return {open:document.querySelector('#cloth-dialog').open,cat:c.state.cat,active:c.state.activeId,layers:c.state.layers,busy:c.state.busy,status:document.querySelector('#cloth-status').textContent,current:document.querySelector('#cloth-current').textContent,chips:[...document.querySelectorAll('#cloth-cats .cloth-chip')].map(x=>x.textContent),cards:[...document.querySelectorAll('#cloth-grid .cloth-card')].map(x=>({id:x.dataset.outfit, t:x.querySelector('.cloth-card-title').textContent, p:x.querySelector('.cloth-card-pieces').textContent, on:x.classList.contains('active'), dis:x.disabled}))}});
  let i0=await info();
  console.log('open',i0.open,'cat',i0.cat,'layers',i0.layers,'active',i0.active,'current',i0.current);
  console.log('chips',i0.chips.join(' | '));
  console.log('cards',i0.cards.length,i0.cards.slice(0,3).map(c=>c.t).join(' / '),'...');
  await page.screenshot({path:path.join(OUT,'cloth-dialog.png')});
  // 分类筛选：正装
  await page.locator('#cloth-cats .cloth-chip[data-cat="formal"]').click(); await sleep(250);
  let i1=await info();
  console.log('formal filter cards',i1.cards.map(c=>c.id+':'+c.t).join(' | '));
  await page.locator('#cloth-cats .cloth-chip[data-cat="all"]').click(); await sleep(200);
  // 选一套快速的：正装·手帕裙（3 层）
  const t0=Date.now();
  await page.locator('#cloth-grid .cloth-card[data-outfit="formal-dress"]').click();
  await page.waitForFunction(()=>{const c=window.__studio.clothing();return !c.state.busy && /已穿戴|失败/.test(document.querySelector('#cloth-status').textContent)},null,{timeout:300000});
  let i2=await info();
  console.log('applied formal-dress in',Date.now()-t0,'ms; status=',i2.status,'| layers',i2.layers,'active',i2.active,'current',i2.current);
  const layers=await page.evaluate(async()=>{const o=await window.__studio.bridge().outfit();return o.layers.map(l=>l.type+':'+(l.preset||'?')+':'+(l.visible?'v':'h'))});
  console.log('bridge layers',JSON.stringify(layers));
  await page.screenshot({path:path.join(OUT,'cloth-applied.png')});
  // 清除
  const t1=Date.now();
  await page.locator('#cloth-clear').click();
  await page.waitForFunction(()=>{const c=window.__studio.clothing();return !c.state.busy && c.state.layers===0},null,{timeout:60000});
  let i3=await info();
  console.log('cleared in',Date.now()-t1,'ms; status=',i3.status,'| layers',i3.layers,'current',i3.current,'active',i3.active);
  await page.screenshot({path:path.join(OUT,'cloth-cleared.png')});
  // 关闭弹窗
  await page.locator('#cloth-done').click(); await sleep(300);
  console.log('dialog open after done:',await page.evaluate(()=>document.querySelector('#cloth-dialog').open));
  // 语言切换
  await page.evaluate(()=>window.__studio.setLanguage('en')); await sleep(1200);
  await page.waitForFunction(()=>window.__studio.state.ready===true,null,{timeout:180000});
  await sleep(400);
  console.log('en btn',await btn.innerText());
  await btn.click(); await sleep(500);
  const ie=await info();
  console.log('en chips',ie.chips.join(' | '));
  console.log('en cards',ie.cards.length,ie.cards[0].t,'|',ie.cards[0].p,'| current',ie.current);
  await page.locator('#cloth-close').click();
  await page.evaluate(()=>window.__studio.setLanguage('zh')); await sleep(1200);
  await page.waitForFunction(()=>window.__studio.state.ready===true,null,{timeout:180000});
  console.log('errors',errs.filter(e=>!/503|favicon/.test(e)).length,errs.filter(e=>!/503|favicon/.test(e)).slice(0,5).join('\n'));
  await browser.close();
})().catch(e=>{console.error('PROBE FAILED',e);process.exit(1)});
