const path=require('path');const fs=require('fs');const os=require('os');const repo=process.cwd();
const {chromium}=require(path.join(repo,'node_modules/playwright-core'));
const BASE=process.env.BASE||'http://127.0.0.1:5848';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const browser=await chromium.launch({channel:'chromium',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const ctx=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
const page=await ctx.newPage();const logs=[];
page.on('console',m=>{if(m.type()==='error')logs.push('[c] '+m.text().slice(0,240))});
page.on('pageerror',e=>logs.push('[pe] '+e.message));
page.on('response',r=>{if(r.status()>=400)logs.push('[http '+r.status()+'] '+r.url())});
await page.goto(BASE+'/studio.html',{waitUntil:'load'});
await page.waitForFunction(()=>window.__studio&&window.__studio.state.ready===true,null,{timeout:180000});
await sleep(1200);
console.log('ready; salon btn:', await page.locator('#btn-salon').innerText());
const t0=Date.now();
await page.click('#btn-salon');
await page.waitForSelector('#salon-dialog[open]',{timeout:15000});
await page.waitForFunction(()=>{const s=window.__studio.salon();return s&&s.state.index&&s.state.selectedId!=null&&document.querySelector('#salon-dialog').dataset.loading==='0'},null,{timeout:60000});
await sleep(600);
console.log('opened in',Date.now()-t0,'ms');
const info=await page.evaluate(()=>{const q=s=>document.querySelector(s);const rect=s=>{const r=q(s).getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}};const st=window.__studio.salon().state;
return {styleId:st.selectedId,name:q('#salon-name').textContent,stats:q('#salon-stats').textContent,cards:document.querySelectorAll('#salon-grid .salon-card').length,count:q('#salon-count').textContent,lenChips:[...document.querySelectorAll('#salon-len-chips .salon-chip')].map(x=>x.textContent),curlChips:[...document.querySelectorAll('#salon-curl-chips .salon-chip')].map(x=>x.textContent),colors:[...document.querySelectorAll('#salon-colors .salon-color')].map(x=>x.title),dlg:rect('#salon-dialog'),stage:rect('.salon-stage'),side:rect('.salon-side'),grid:rect('#salon-grid'),canvas:rect('#salon-canvas'),hint:q('.salon-viewhint').textContent,loadingHidden:q('#salon-loading').hidden,error:q('#salon-error').textContent,docLang:document.documentElement.lang}});
console.log(JSON.stringify(info,null,1));
// canvas pixel stats via toDataURL draw
const stat=await page.evaluate(async()=>{const cv=document.querySelector('#salon-canvas');const url=cv.toDataURL('image/png');const img=new Image();img.src=url;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);const d=g.getImageData(0,0,c.width,c.height).data;let opaque=0,dark=0,n=d.length/4;for(let i=0;i<d.length;i+=4){if(d[i+3]>20)opaque++;const l=0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2];if(d[i+3]>20&&l<90)dark++}return {w:img.width,h:img.height,opaqueFrac:+(opaque/n).toFixed(3),darkFrac:+(dark/n).toFixed(3),url:url.slice(0,30)}});
console.log('canvas:',JSON.stringify(stat));
// filter check: click 超短发 chip
await page.locator('#salon-len-chips .salon-chip').nth(1).click();await sleep(300);
console.log('after len filter:',await page.locator('#salon-count').innerText(),'cards',await page.locator('#salon-grid .salon-card').count());
console.log('filteredIds',await page.evaluate(()=>window.__studio.salon().filteredIds().length));
// select the first card
await page.locator('#salon-grid .salon-card').first().click();
await page.waitForFunction(()=>document.querySelector('#salon-dialog').dataset.loading==='0',null,{timeout:30000});await sleep(300);
console.log('selected:',await page.locator('#salon-name').innerText(),'|',await page.locator('#salon-stats').innerText());
// color click
await page.locator('#salon-colors .salon-color').nth(4).click();await sleep(200);
console.log('color:',await page.evaluate(()=>window.__studio.salon().state.color));
// snapshot download
const [dl]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.click('#salon-snapshot')]);
const sp=await dl.path();const sb=fs.readFileSync(sp);console.log('snapshot:',dl.suggestedFilename(),sb.length,'B',sb.subarray(0,8).toString('hex'));
// apply
const before=await page.evaluate(()=>({hairId:window.__studio.state.hairId}));
await page.click('#salon-apply');await sleep(2500);
const after=await page.evaluate(()=>({hairId:window.__studio.state.hairId,applied:window.__studio.salon().state.applied&&window.__studio.salon().state.applied.template,toast:document.querySelector('#toast').textContent}));
console.log('apply:',JSON.stringify(before),'->',JSON.stringify(after));
console.log('logs:',logs.length?logs.join('\n'):'(none)');
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)})
