// Bridge between the outer Studio workbench (studio.html) and the embedded
// editor iframe. The Studio is same-origin and reads `window.__humanoitStudio`
// from the iframe; nothing here is reachable from other origins.
import {capture,photo} from './photo.js'
import {templateCatalog} from '../data/templates.js'
import {openAISettings} from './ai-assistant.js'
import {controlCatalog,setControls as applyControls} from '../automation/controls-catalog.js'
import {createAmbientSway} from '../motion/ambient.js'

if(typeof document!=='undefined'&&new URLSearchParams(location.search).has('embed'))document.documentElement.classList.add('embed')

function readFileBase64(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'')
    reader.onerror=()=>reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export function exposeStudioBridge(ctx){
  async function command(name,args){
    const {runEditorCommand}=await import('../automation/editor.js')
    return runEditorCommand(ctx,'control',name,args||{},{files:false,capture:false})
  }
  // Spin the camera around the orbit target without touching the character.
  function orbitBy(angle){
    try{
      const {orbit,render}=ctx.stage
      const cam=orbit.object,target=orbit.target
      const dx=cam.position.x-target.x,dz=cam.position.z-target.z
      const c=Math.cos(angle),s=Math.sin(angle)
      cam.position.x=target.x+dx*c-dz*s
      cam.position.z=target.z+dx*s+dz*c
      cam.lookAt(target)
      orbit.update()
      render()
    }catch(error){console.warn('orbit failed',error)}
  }
  // 复位到最近一次取景（stage.frame 保存的相机位置/目标），清除平移与旋转。
function resetView(){
try{
const {orbit,render}=ctx.stage
// OrbitControls.reset() 不会清掉阻尼残量（_sphericalDelta / _panOffset），拖拽后立刻复位会被惯性带回。
orbit._sphericalDelta?.set?.(0,0,0)
orbit._panOffset?.set?.(0,0,0)
orbit.reset()
orbit.update()
render()
}catch(error){console.warn('reset view failed',error)}
}
  // ---------- 真实发丝发型库（USC-HairSalon · 343 款） ----------
  // 把发型库里的一款“真发丝”发型按编辑器原生 strand-only（HAI5）发型格式穿到人偶头上：
  // 解码 salon/hair/<id>.bin（6000 根 × 32 点、米制、uint8 量化）→ SHF1 → 编辑器自带的
  // fitSafeHair 头皮配准 → HAI5 资产 + style.json 打成 .hair zip → readHairFile → applyStyle。
  // 全程在本机浏览器内完成，不联网、不改动任何发型模板数据。
  let salonIndexPromise=null
  function salonIndex(){
    if(!salonIndexPromise)salonIndexPromise=fetch('./salon/index.json').then(res=>{if(!res.ok)throw new Error('index.json HTTP '+res.status);return res.json()})
    return salonIndexPromise
  }
  function decodeSalonHairBuffer(buffer){
    const dv=new DataView(buffer)
    const points=dv.getUint16(6,true),count=dv.getUint32(8,true)
    if(!count||count>32768||!points||points>64||dv.byteLength<36+count*points*3)throw new Error('salon hair data invalid')
    const bbox=[];for(let i=0;i<6;i++)bbox.push(dv.getFloat32(12+i*4,true))
    const q=new Uint8Array(buffer,36,count*points*3)
    const positions=new Float32Array(count*points*3)
    const sx=(bbox[3]-bbox[0])/255,sy=(bbox[4]-bbox[1])/255,sz=(bbox[5]-bbox[2])/255
    for(let i=0;i<count;i++)for(let j=0;j<points;j++){
      const o=(i*points+j)*3
      positions[o]=bbox[0]+q[o]*sx
      positions[o+1]=bbox[1]+q[o+1]*sy
      positions[o+2]=bbox[2]+q[o+2]*sz
    }
    return {count,points,positions}
  }
  // 转成编辑器 SAFE-Hair 所需的 SHF1：以头皮原点 (0,1.61,0.01)m 为原点的毫米坐标。
  // 源数据是米制全身坐标；量化后完全塌缩成一点的极短发丝会被剔除（否则 readStrands 判空）。
  function salonSHF1({count,points,positions},rgb=0x4a3526){
    const keep=[]
    for(let i=0;i<count;i++){
      const s=i*points*3
      let moved=false
      for(let j=3;j<points*3;j++){if(Math.abs(positions[s+j]-positions[s+(j%3)])>1e-7){moved=true;break}}
      if(moved)keep.push(i)
    }
    const n=keep.length
    const buf=new ArrayBuffer(16+4*n+12*n*points)
    const dv=new DataView(buf)
    dv.setUint32(0,n,true);dv.setUint32(4,points,true);dv.setUint32(8,rgb,true);dv.setUint32(12,0x31464853,true)
    const ids=new Uint32Array(buf,16,n)
    const out=new Float32Array(buf,16+4*n,n*points*3)
    for(let k=0;k<n;k++){
      ids[k]=k
      const s=keep[k]*points*3
      for(let j=0;j<points;j++){
        const o=(k*points+j)*3
        out[o]=positions[s+j*3]*1000
        out[o+1]=positions[s+j*3+1]*1000-1610
        out[o+2]=positions[s+j*3+2]*1000-10
      }
    }
    return {buffer:buf,count:n,points}
  }
  async function wearSalonHair(id,opts={}){
    if(ctx.loading)throw new Error('编辑器正忙，请稍候再试')
    const index=await salonIndex()
    const style=index.styles.find(s=>String(s.id)===String(id)||s.uid===id)
    if(!style)throw new Error('发型库中找不到这款发型')
    const res=await fetch('./salon/'+style.file+'?v=1')
    if(!res.ok)throw new Error('发型数据 HTTP '+res.status)
    const decoded=decodeSalonHairBuffer(await res.arrayBuffer())
    const studio=ctx.stage?.figure?.studio
    if(typeof studio?.scalpRadius!=='function')throw new Error('编辑器尚未就绪，请稍候再试')
    const {fitSafeHair}=await import('../hair-studio/safe-hair.js')
    const shf=salonSHF1(decoded)
    const {data,color}=fitSafeHair(shf.buffer,studio.scalpRadius)
    const {settings}=await import('../hair-studio/curves.js')
    const {fitDefaults,encodeAsset}=await import('../hair-studio/import.js')
    const {rootHold}=await import('../hair-studio/flow.js')
    const {zipSync,strToU8}=await import('fflate')
    const name=(opts.name||('真实发型 #'+style.id)).slice(0,60)
    const groom={...settings('custom'),title:name,fit:{...fitDefaults,follow:false},strandOnly:true,pending:false,
      density:20000,clump:0,frizz:0,hold:rootHold(data.fibers),renderMode:'strands',strandDetail:true,width:120}
    const tint=opts.color||'#3b2a20'
    const zip=zipSync({'style.json':strToU8(JSON.stringify({version:1,color:tint,groom})),'wig.bin':new Uint8Array(encodeAsset(data))},{level:0})
    const {readHairFile,applyStyle}=await import('../hair-studio/library.js')
    const entry=await readHairFile(new File([zip],name+'.hair'))
    await applyStyle(ctx,entry)
    return {ok:true,id:style.id,name:entry.name,strandOnly:true,strands:shf.count,points:shf.points,color:tint,source:color}
  }
  // Spherical camera position around the orbit target (view hints / E2E).
  function view(){
    try{
      const {orbit}=ctx.stage
      const cam=orbit.object,target=orbit.target
      const dx=cam.position.x-target.x,dy=cam.position.y-target.y,dz=cam.position.z-target.z
      const distance=Math.hypot(dx,dy,dz)
      return {
        azimuth:Math.atan2(dx,dz),
        polar:distance>1e-9?Math.acos(Math.max(-1,Math.min(1,dy/distance))):0,
        distance,
        position:{x:cam.position.x,y:cam.position.y,z:cam.position.z},
        target:{x:target.x,y:target.y,z:target.z},
        buttons:orbit.mouseButtons?{...orbit.mouseButtons}:null
      }
    }catch(error){return null}
  }
  // ---------- 工作台试衣：直接拖拽服装 / 原地轻摆 ----------
  // 编辑器原有的袖口、裙摆、丝袜等 Pull 工具会真实求解局部形变。这里只把
  // “先选衣服、再切工具、再拖动”的三步合成一步，方便工作台直接上手。
  function clothGrab(on){
    try{ctx.clothing?.setGrab?.(!!on)}catch(error){console.warn('cloth grab failed',error)}
    return !!ctx.clothing?.grabMode
  }
  // 轻摆叠加在用户当前姿态之上：只增加小幅骨骼旋转，不套用其它动作预设。
  // 贴身层随皮肤重新投影，垂坠布料在每一帧用真实时间步长走原有碰撞求解。
  // 实时预览、录制与逐帧视频导出共用同一套受力、层级与碰撞约束。
  let ambient=null,ambientTime=0
  function ensureAmbient(){
    const base=ctx.model
    ambient={base,player:createAmbientSway(ctx.runtime.root,base)}
    ambientTime=0
  }
  function clothSway(yaw=0,lean=0,dt=1/60,reset=false){
    try{
      const root=ctx.stage?.figure?.group
      // 根节点只保留整人站在地面上的定位；旧版衣服与身体反向旋转的滞后已移除。
      if(root){root.rotation.x=root.rotation.y=root.rotation.z=0}
      if(reset||ctx.motion?.active){
        ambient=null;ambientTime=0
        ctx.clothing?.endSway?.()
        ctx.stage?.render()
        return {active:false,time:0,root:[0,0,0],paused:!!ctx.motion?.active}
      }
      if(!ambient||ambient.base!==ctx.model)ensureAmbient()
      const step=Math.max(0,Math.min(.05,Number(dt)||0))
      ambientTime+=step
      const frame=ambient.player.pose(ambientTime)
      const result=ctx.clothing?.swayFrame?.(frame,step)||null
      if(!result)return null
      ctx.stage?.render()
      return {...result,active:true,time:ambientTime,step}
    }catch(error){console.warn('cloth sway failed',error);return null}
  }
  const api={
    version:1,
    ready(){return document.documentElement.dataset.ready==='true'&&!ctx.loading},
    state(){
      return {
        ready:this.ready(),
        busy:!!ctx.loading,
        tab:ctx.tab||'Body',
        preset:ctx.s?.preset||'',
        engine:ctx.s?.engine||'',
        canUndo:!!ctx.undo?.length,
        canRedo:!!ctx.redo?.length
      }
    },
    library(){return templateCatalog()},
    // 工作台属性条需要的实时数值（身高、胖瘦、肌肉、性别气质、脸宽、脸长）。
    controls(ids){
      const out={}
      try{
        const catalog=controlCatalog(ctx)
        for(const id of ids||[]){
          const entry=catalog.get(id)
          if(entry)out[id]=entry.info.value
        }
      }catch(error){console.warn('controls failed',error)}
      return out
    },
    // 面部预设等界面用：列出某前缀的全部控制项 id（例如 'face.'）与其当前值/范围。
    controlIds(prefix=''){
      try{return [...controlCatalog(ctx).keys()].filter(id=>id.startsWith(prefix))}catch{return []}
    },
    controlInfo(ids){
      const out={}
      try{
        const catalog=controlCatalog(ctx)
        for(const id of ids||[]){
          const info=catalog.get(id)?.info
          if(info)out[id]={value:info.value,min:info.min,max:info.max,step:info.step,label:info.label,group:info.group,unit:info.unit}
        }
      }catch(error){console.warn('controlInfo failed',error)}
      return out
    },
    // 可导出视频的 WebGL 画布。
    canvas(){try{return ctx.stage.renderer?.domElement||document.querySelector('canvas')}catch{return null}},
    async applyTemplate(kind,id){
      if(kind==='hair')return command('humanoit_apply_hair_template',{id})
      const result=await command('humanoit_apply_template',{kind,id})
      return result
    },
    // 只改卷度或参数，不换刀型（cut 可省略）。
    async hairStyle(cut,changes){
      const args={}
      if(cut)args.cut=cut
      if(changes&&Object.keys(changes).length)args.changes=changes
      return command('humanoit_style_hair',args)
    },
    // 工作台顶栏输入框 → 内置 AI 助手（同一对话与工具链）。
    async askAI(text,imageDataUrl){return await (ctx.aiAssistant?.ask?.(text,imageDataUrl)||false)},
    // options.phase: 'commit'（默认）| 'drag'（拖动中实时预览）| 'end'（结束拖动，记一次撤销）
    async setControls(changes,options){
      const phase=options&&options.phase
      if(phase==='drag'||phase==='end')return applyControls(ctx,changes,phase)
      return command('humanoit_set_controls',{changes})
    },
    // Small JPEG for the Studio's live preview card. Runs synchronously on the
    // main thread because the WebGL canvas must be read in the same frame.
    previewImage(max=560){
      try{return photo(ctx,Math.max(120,max),false,false,0).toDataURL('image/jpeg',0.88)}catch(error){return ''}
    },
    async exportPng(size=2048,transparent=false){
      const blob=await capture(ctx,{size,transparent:!!transparent})
      return {base64:await readFileBase64(blob),type:blob.type||'image/png',bytes:blob.size}
    },
    // 服装库桥接：直接调用编辑器自带的真实服装（版片/贴合求解），不是贴图。
    async outfit(){return command('humanoit_list_outfit',{})},
    async wearPreset(preset){
      const before=await command('humanoit_list_outfit',{})
      await command('humanoit_wear_garment',{version:before.version,preset})
      return command('humanoit_list_outfit',{})
    },
    async clearOutfit(){
      let current=await command('humanoit_list_outfit',{})
      for(const layer of current.layers){
        await command('humanoit_remove_garment',{version:current.version,id:layer.id})
        current=await command('humanoit_list_outfit',{})
      }
      return current
    },
    async wearOutfit(presetIds){
      let current=await this.clearOutfit()
      for(const id of presetIds||[]){
        if(!current.presets.some(p=>p.id===id))continue
        await command('humanoit_wear_garment',{version:current.version,preset:id})
        current=await command('humanoit_list_outfit',{})
      }
      return current
    },
    async dyeGarment(id,color){
      return command('humanoit_set_garment_color',{garment:id,color})
    },
    // ---------- 人物状态：导出 / 导入完整工程包（.humanoit zip，含体型/脸型/发型/服装/资产） ----------
    async exportState(){
      if(ctx.loading)throw new Error('编辑器正忙，请稍候再试')
      const {bundle,projectFilename}=await import('./storage.js')
      const state=ctx.snapshot(true)
      const bytes=await bundle(state)
      const CH=0x8000;let bin=''
      for(let i=0;i<bytes.length;i+=CH)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+CH))
      return {base64:btoa(bin),filename:projectFilename(state),bytes:bytes.length}
    },
    async importState(base64,name){
      if(ctx.loading)throw new Error('编辑器正忙，请稍候再试')
      const bin=atob(String(base64||''));const bytes=new Uint8Array(bin.length)
      for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)
      const file=new File([bytes],name||'人物状态.humanoit',{type:'application/zip'})
      const before=ctx.s
      const ok=await ctx.importDocument(file)
      return {ok:ok===true,changed:ctx.s!==before}
    },
    // 通用素材导入：走编辑器自己的 importAny（.humanoit/.zip 工程、.dna/.body/.face/.json 等人物状态、
    // .glb/.obj 模型、.hair 发型）。不传文件时由编辑器弹出系统文件选择框。
    async importFile(file){return await ctx.importAny(file)},
    async importPick(){return await ctx.importAny()},
    // 真实发丝发型：把 343 款发型库里的真发丝发型穿到人偶头上（本地转换，编辑器原生渲染）。
    async wearSalonHair(id,opts){return wearSalonHair(id,opts||{})},
    async salonStyles(){const idx=await salonIndex();return idx.styles.map(s=>({id:s.id,uid:s.uid,lenClass:s.lenClass,curlClass:s.curlClass,lenMedian:s.lenMedian,curlMedian:s.curlMedian}))},
    // 当前造型（只读）：发型来源、是否真发丝、标题、发色。
    look(){
      const look=ctx.s?.look||{},g=look.groom||{}
      return {hair:look.hair||'',hairColor:look.hairColor||'',showHair:!!look.showHair,head:look.head||'',
        title:g.title||'',strandOnly:!!g.strandOnly,strandDetail:!!g.strandDetail,renderMode:g.renderMode||'',
        density:g.density||0,width:g.width||0,hold:g.hold||0,strands:g.strands||0,libraryId:look.groom?.libraryId||''}
    },
    orbitBy,
    resetView,
    view,
    clothGrab,
    clothSway,
    clothSwayTime(){return ambientTime},
    render(){try{ctx.stage.render()}catch{}},
    async undo(){await ctx.travel(-1)},
    async redo(){await ctx.travel(1)},
    async save(){return ctx.save()},
    notify(text){ctx.notify(text)},
    ai(){return ctx.aiAssistant},
    aiStatus(){return ctx.aiAssistant?.status?.()||{configured:false,busy:false,open:false}},
    toggleAI(){ctx.aiAssistant?.toggle()},
    openAISettings(){openAISettings(ctx)},
    lang:()=>document.documentElement.lang||'zh-CN'
  }
  window.__humanoitStudio=api
  window.__humanoitCtx=ctx // 调试句柄（E2E/探针用）
  return api
}
