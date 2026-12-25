// 诊断脚本：真实点击「动感人偶」，逐层统计服装顶点被人体表面包围的数量与深度。
// 用法：BASE=http://127.0.0.1:5848 OUT=... node desktop/_sway-probe.cjs
const path=require('path'),fs=require('fs'),os=require('os')
const repo=path.resolve(__dirname,'..')
const {chromium}=require(path.join(repo,'node_modules/playwright-core'))
const BASE=process.env.BASE||'http://127.0.0.1:5848'
const OUT=process.env.OUT||path.join(os.tmpdir(),'humanoit-sway-probe')
fs.mkdirSync(OUT,{recursive:true})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
;(async()=>{
 const browser=await chromium.launch({channel:'chromium',headless:true,args:['--ignore-gpu-blocklist']})
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message.slice(0,200)));page.on('console',m=>{if(m.type()==='error'&&!/GPU stall|GL Driver/.test(m.text()))errors.push(m.text().slice(0,200))})
 await page.goto(BASE+'/studio.html',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.__studio&&window.__studio.state.ready===true,null,{timeout:240000})
 await page.waitForFunction(()=>{try{return window.__studio.bridge().ready()}catch{return false}},null,{timeout:90000})
 await sleep(2500)
 const initial=await page.evaluate(async()=>{
  const f=document.querySelector('#editor'),ctx=f.contentWindow.__humanoitCtx,o=await window.__studio.bridge().outfit()
  return {layers:o.layers.map(l=>[l.preset||l.type,l.type,l.name]),sway:window.__studio.state.sway,engine:ctx.s.engine,motion:ctx.motion?.active}
 })
 console.log('初始:',JSON.stringify(initial))
 // 注入测量函数：用项目自身的接触树判定包围，返回每层内穿顶点数与最大深度(mm)。
 await page.evaluate(async()=>{
  const w=document.querySelector('#editor').contentWindow,ctx=w.__humanoitCtx
  const cc=await import('/src/clothing/cloth-contact.js')
  window.__probe={
   measure(){
    const rig=ctx.runtime.root,frame=ctx.stage.model,body=ctx.stage.figure.group
    const trees=cc.bodyColliders(rig,frame)
    if(!trees.length)return {error:'no body collider'}
    const tree=trees[0].tree, V=new (ctx.stage.orbit.object.position.constructor)()
    body.updateMatrixWorld(true)
    const rows=[]
    for(const {item,instance} of ctx.clothing.instances()){
     if(!instance.group.visible)continue
     instance.group.updateMatrixWorld(true)
     let verts=0,inside=0,total=0,max=0, near=0, sample=null
     for(const mesh of instance.group.children){
      const pos=mesh?.geometry?.attributes?.position;if(!pos)continue
      const step=Math.max(1,Math.floor(pos.count/900)) // 采样，重采样步长固定
      for(let i=0;i<pos.count;i+=step){
       V.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);body.worldToLocal(V)
       const x=V.x,y=V.y,z=V.z
       if(!tree.closest(x,y,z,1))continue
       const dot=tree.dx*tree.nx+tree.dy*tree.ny+tree.dz*tree.nz
       verts++
       if(dot<0)near++
       if(tree.encloses(x,y,z)){
        inside++;const depth=-dot*1000;total+=depth;if(depth>max){max=depth;sample=[+x.toFixed(3),+y.toFixed(3),+z.toFixed(3)]}
       }
      }
     }
     rows.push({type:item.type,name:item.name,preset:item.preset||null,verts,inside,near,ratio:+(inside/Math.max(1,verts)).toFixed(3),mean:inside?+(total/inside).toFixed(2):0,max:+max.toFixed(2),sample,rot:[+instance.group.rotation.x.toFixed(3),+instance.group.rotation.y.toFixed(3),+instance.group.rotation.z.toFixed(3)],pos:instance.group.position.toArray().map(n=>+n.toFixed(3))})
    }
    return {rows,root:[+body.rotation.x.toFixed(4),+body.rotation.y.toFixed(4),+body.rotation.z.toFixed(4)],model:frame===ctx.model,judge:cc.bodyColliders(rig,frame)[0].triangles?.length}
   }
  }
 })
 const report=async(tag)=>{const r=await page.evaluate(()=>window.__probe.measure());console.log('\n['+tag+']',JSON.stringify({root:r.root,model:r.model}));for(const x of r.rows)console.log(' ',JSON.stringify(x));return r}
 const out={initial,phases:[]}
 const m0=await report('静止基线');out.phases.push({tag:'rest',...m0})
 await page.click('#btn-cloth-sway')
 for(const ms of [400,900,1500,2200,3000]){await sleep(ms);const r=await report('晃动累计 '+ms+'ms');out.phases.push({tag:'sway@'+ms,...r})}
 await page.click('#btn-cloth-sway')
 await sleep(800);const off=await report('关闭 800ms 后');out.phases.push({tag:'off',...off})
 out.errors=errors
 fs.writeFileSync(path.join(OUT,'probe.json'),JSON.stringify(out,null,2))
 console.log('\nerrors:',errors.length,errors.slice(0,6))
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
