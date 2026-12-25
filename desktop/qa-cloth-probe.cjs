// 服装库探针：验证编辑器自带真实服装的读取/穿戴/清空/换装耗时与渲染结果。
const path=require('path'),fs=require('fs');
const {chromium}=require(path.join(process.cwd(),'node_modules/playwright-core'));
const BASE=process.env.BASE||'http://127.0.0.1:5848';
const OUT=process.env.OUT||path.join(process.cwd(),'desktop/.qa-shots/cloth-probe');
fs.mkdirSync(OUT,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const browser=await chromium.launch({channel:'chromium',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx=await browser.newContext({viewport:{width:1440,height:900}});
  const page=await ctx.newPage();const errs=[];
  page.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,300))});
  page.on('pageerror',e=>errs.push('PE '+e.message));
  await page.goto(BASE+'/studio.html',{waitUntil:'load'});
  await page.waitForFunction(()=>window.__studio&&window.__studio.state.ready===true,null,{timeout:180000});
  await sleep(1000);
  const outf=async()=>page.evaluate(async()=>{const b=window.__studio.bridge();const o=await b.outfit();return {version:o.version,clothing:o.clothing,layers:o.layers.map(l=>l.id+':'+l.type+':'+(l.visible?'v':'h')),presets:o.presets.map(p=>p.id+'='+p.name)}});
  let o=await outf();
  console.log('presets',o.presets.length,o.presets.join(' | '));
  console.log('initial layers',o.clothing,JSON.stringify(o.layers));
  for(const [name,ids] of [
    ['heather',['tights','plaidMini','boots','choker','glasses','beanie','knitCrew']],
    ['beach',['sandTop','sandShorts']],
    ['winter',['motoJacket','longTee','cargo','boots']],
    ['sweater',['sweater']]
  ]){
    const t0=Date.now();
    const r=await page.evaluate(async ids=>{try{const b=window.__studio.bridge();const o=await b.wearOutfit(ids);const img=b.previewImage(720);return {ok:true,layers:o.layers.map(l=>l.id+':'+l.type+':'+(l.visible?'v':'h')),img}}catch(e){return {ok:false,error:String(e&&e.message||e)}}},ids);
    const ms=Date.now()-t0;
    if(!r.ok){console.log(name,'FAILED in',ms,'ms:',r.error);continue}
    fs.writeFileSync(path.join(OUT,name+'.jpg'),Buffer.from(r.img.split(',')[1],'base64'));
    console.log(name,'worn in',ms,'ms; layers',JSON.stringify(r.layers),'; img bytes',r.img.length);
  }
  await sleep(500);
  const shot=path.join(OUT,'studio-after-sweater.png');
  await page.screenshot({path:shot});
  console.log('screenshot',shot);
  const t0=Date.now();
  const cleared=await page.evaluate(async()=>{try{const o=await window.__studio.bridge().clearOutfit();return {ok:true,layers:o.layers.length}}catch(e){return {ok:false,error:String(e&&e.message||e)}}});
  console.log('clear',JSON.stringify(cleared),'in',Date.now()-t0,'ms');
  console.log('errors',errs.length,errs.slice(0,6).join('\n'));
  await browser.close();
})().catch(e=>{console.error('PROBE FAILED',e);process.exit(1)});
