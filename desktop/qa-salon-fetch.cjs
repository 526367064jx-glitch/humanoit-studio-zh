const path=require('path');const repo=process.cwd();const {chromium}=require(path.join(repo,'node_modules/playwright-core'));
(async()=>{const b=await chromium.launch({channel:'chromium',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();
await p.goto('http://127.0.0.1:5848/salon-thumbs.html',{waitUntil:'load'});
const r=await p.evaluate(async()=>{const out={};for(const u of ['./salon/hair/1.bin?x=1','./salon/hair/1.bin?','./salon/hair/1.bin#1','./salon/hair/1.bin/','./salon/head.bin','./salon/head.bin?x=1','./salon/index.json?x=1']){try{const res=await fetch(u);const buf=await res.arrayBuffer();out[u]=res.status+':'+buf.byteLength}catch(e){out[u]='ERR '+e.message}}return out});
console.log(JSON.stringify(r,null,1));await b.close()})().catch(e=>{console.error(e);process.exit(1)})
