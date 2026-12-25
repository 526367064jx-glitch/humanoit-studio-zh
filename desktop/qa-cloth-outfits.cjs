// 逐套验证服装库 17 套搭配：全部经界面点击真实穿戴（软件渲染较慢，约 10 分钟）。
const path=require('path'),fs=require('fs');
const {chromium}=require(path.join(process.cwd(),'node_modules/playwright-core'));
const BASE=process.env.BASE||'http://127.0.0.1:5848';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const browser=await chromium.launch({channel:'chromium',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const page=await (await browser.newContext({viewport:{width:1440,height:900}})).newPage();
  const errs=[];page.on('pageerror',e=>errs.push('PE '+e.message));
  await page.goto(BASE+'/studio.html',{waitUntil:'load'});
  await page.waitForFunction(()=>window.__studio&&window.__studio.state.ready===true,null,{timeout:180000});
  await page.locator('#btn-cloth').click();await sleep(500);
  const outfits=await page.evaluate(()=>window.__studio.clothing().outfits.map(o=>({id:o.id,zh:o.zh,ids:o.ids})));
  let failed=0;
  for(const o of outfits){
    const t0=Date.now();
    const card=page.locator(`#cloth-grid .cloth-card[data-outfit="${o.id}"]`);
    await card.scrollIntoViewIfNeeded();await card.click();
    try{
      await page.waitForFunction(t=>{const c=window.__studio.clothing();const s=document.querySelector('#cloth-status').textContent;return !c.state.busy&&(s.includes('已穿戴：'+t)||s.includes('失败'))},o.zh,{timeout:420000});
    }catch(e){console.log('TIMEOUT',o.id);failed++;continue}
    const r=await page.evaluate(async id=>{const c=window.__studio.clothing();const s=document.querySelector('#cloth-status').textContent;const o=await window.__studio.bridge().outfit();return {s,active:c.state.activeId,layers:o.layers.map(l=>(l.preset||l.type)+(l.visible===false?'(hidden)':''))}},o.id);
    const ok=r.s.includes('已穿戴：'+o.zh)&&r.active===o.id&&r.layers.filter(x=>!x.includes('hidden')).length===o.ids.length;
    if(!ok)failed++;
    console.log((ok?'OK  ':'BAD '),o.id,'in',((Date.now()-t0)/1000).toFixed(1)+'s','| layers',JSON.stringify(r.layers),'| shown',r.layers.filter(x=>!x.includes('hidden')).join(','));
  }
  const t1=Date.now();await page.locator('#cloth-clear').click();
  await page.waitForFunction(()=>{const c=window.__studio.clothing();return !c.state.busy&&c.state.layers===0},null,{timeout:60000});
  console.log('cleared in',((Date.now()-t1)/1000).toFixed(1)+'s','| result: '+(outfits.length-failed)+'/'+outfits.length+' OK | pageerrors',errs.length,errs.slice(0,3).join(' ; '));
  await browser.close();process.exit(failed?2:0);
})().catch(e=>{console.error('PROBE FAILED',e);process.exit(1)});
