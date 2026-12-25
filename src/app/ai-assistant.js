// Built-in AI assistant: a local window for third-party, OpenAI compatible
// APIs (DeepSeek by default) and a non-modal drawer that lets the configured
// model inspect and command the open character through the same audited
// command runner the MCP bridge uses. The API key stays server-side in
// <settings>/ai-assistant.json; the browser only talks to the loopback gateway.
import {z} from 'zod'
import {attr,button,div,h,icon,info,span,titleRow,toggle,note} from './ui.js'
import {commands,permission} from '../automation/protocol.js'
import './ai-assistant.css'

const API='/api/humanoit/ai'
const HEADERS={'X-Humanoit':'ai','Content-Type':'application/json'}
const TOOL_NAMES=[
  'humanoit_inspect','humanoit_list_controls','humanoit_set_controls','humanoit_measurements',
  'humanoit_open_panel','humanoit_list_outfit','humanoit_adjust_garment',
  'humanoit_set_hair_color','humanoit_set_garment_color',
  'humanoit_list_hairstyles','humanoit_apply_hairstyle',
  'humanoit_list_hair_templates','humanoit_style_hair','humanoit_apply_hair_template',
  'humanoit_list_projects','humanoit_open_project','humanoit_save_project',
  'humanoit_list_templates','humanoit_apply_template'
]
const TOOL_OUTPUT_LIMIT=16000
const MAX_ROUNDS=12

async function request(path,body,signal){
  let response
  try{
    response=await fetch(API+path,{method:body?'POST':'GET',headers:HEADERS,credentials:'same-origin',
      cache:'no-store',mode:'same-origin',signal,body:body?JSON.stringify(body):undefined})
  }catch(error){
    if(error.name==='AbortError')throw error
    throw Error('无法连接本地 Humanoit 服务，请确认编辑器正在运行。')
  }
  let data=null
  try{data=await response.json()}catch{}
  if(!response.ok)throw Error(data?.error||('本地服务返回 '+response.status))
  if(!data)throw Error('本地服务返回了无法解析的内容。')
  return data
}
function announce(){window.dispatchEvent(new Event('humanoit-ai-config-changed'))}
function isLocalNoKey(config){
  try{return ['127.0.0.1','localhost','::1','[::1]'].includes(new URL(config.baseURL).hostname)}catch{return false}
}

// ---------------------------------------------------------------------------
// Settings window
// ---------------------------------------------------------------------------
export function openAISettings(ctx){
  const {dialog,main,close}=ctx.modal('AI 助手 · 第三方 API',{cls:'ai-settings-window'})
  dialog.querySelector('h2').prepend(icon('Bot'))
  let saved=null,loading=false,testing=false,clearKey=false
  const providerSel=attr(h('select'),{'aria-label':'API 提供商'})
  const baseURL=attr(h('input'),{type:'url',placeholder:'https://api.deepseek.com',spellcheck:false,autocomplete:'off','aria-label':'Base URL'})
  const model=attr(h('input'),{type:'text',placeholder:'deepseek-chat',spellcheck:false,autocomplete:'off','aria-label':'模型名称'})
  const modelList=attr(h('datalist'),{id:'humanoit-ai-models'})
  model.setAttribute('list',modelList.id)
  const apiKey=attr(h('input'),{type:'password',placeholder:'粘贴 API Key',autocomplete:'off',spellcheck:false,maxlength:2048,'aria-label':'API Key'})
  const keyStatus=span('ai-key-status')
  const clearButton=button('清除已保存的密钥',()=>{clearKey=!clearKey;update()},'','link')
  const temperature=attr(h('input'),{type:'number',min:0,max:2,step:0.1,'aria-label':'Temperature'})
  const systemPrompt=attr(h('textarea'),{rows:3,maxlength:8000,placeholder:'可选：给 AI 助手的额外系统指令，例如“回答保持简短，先量体再调参数”。','aria-label':'附加系统提示词'})
  const allowControl=toggle('允许 AI 修改当前角色',true,update,'ai-permission')
  const allowFiles=toggle('允许 AI 读取/保存项目文件',false,update,'ai-permission')
  const testButton=button('测试连接',runTest,'Activity','secondary')
  const testResult=attr(div('ai-test-result'),{'role':'status','aria-live':'polite'})
  const message=attr(info(''),{'role':'status'})
  const saveButton=button('保存',save,'Save','primary')
  const closeButton=button('关闭',close,'','secondary')
  const label=(text,field)=>h('label','ai-field-label',span('',text),field)

  const fields=div('ai-settings',
    div('ai-field',label('API 提供商',providerSel)),
    div('ai-field-grid',
      div('ai-field',label('Base URL（OpenAI 兼容）',baseURL)),
      div('ai-field',label('模型',model),modelList)),
    div('ai-field',div('split',h('label','ai-field-label','API Key'),keyStatus),
      div('split',apiKey,clearButton),
      info('密钥只保存在这台电脑的 Humanoit 设置目录（ai-assistant.json，仅当前用户可读），不会写入项目文件，也不会回显到浏览器。')),
    div('ai-field-grid',
      div('ai-field',label('Temperature（0–2）',temperature)),
      div('ai-field',label('附加系统提示词',systemPrompt)),
    ),
    titleRow('AI 助手操作权限'),
    div('setting-check',allowControl,info('关闭后 AI 只能读取角色信息（检查面板、滑块、量体与服装列表），不能修改。')),
    div('setting-check',allowFiles,info('允许列出、打开和保存 Projects 文件夹中的项目，以及读取/替换该文件夹内的发型文件。')),
    div('ai-test-row',testButton,testResult),message)

  main.append(
    note('内置 AI 助手：在工作台顶栏点击「AI 助手」打开对话窗口，由你配置的模型通过工具调用直接指挥当前角色。也可以把下面的地址接入其它本机程序。'),
    info('图片估算体型：在对话框点击「图片」上传照片。模型需要支持视觉输入（如 gpt-4o、qwen-vl、gemini 等），估算结果为近似值，套用模板后仍可手动微调。'),
    info('语音输入：使用浏览器内置的语音识别（中文普通话），需要联网并允许麦克风权限。'),
    fields,
    div('ai-gateway-box',
      titleRow('第三方程序接入（本机 OpenAI 兼容网关）',
        button('复制 Base URL',()=>{navigator.clipboard?.writeText(location.origin+API+'/v1').catch(()=>{})},'Copy','link')),
      div('ai-gateway-line',span('','Base URL '),h('code','',location.origin+API+'/v1')),
      div('ai-gateway-line',span('','模型 '),h('code','',saved?.model||'先保存配置')),
      info('请求需带请求头 X-Humanoit: ai，并只接受本机回环地址。示例：curl '+location.origin+API+'/v1/chat/completions -H "X-Humanoit: ai" -H "Content-Type: application/json" -d "{\\"model\\":\\"any\\",\\"messages\\":[{\\"role\\":\\"user\\",\\"content\\":\\"你好\\"}]}"'),
      info('官方 MCP 桥接（Companion + AI assistant (MCP)）仍在 Settings → Integrations → AI assistant (MCP) 中单独启用，供 DeepSeek Harness 等外部 MCP 客户端指挥编辑器。')),
    div('modal-bottom ai-settings-actions',closeButton,
      button('保存并打开 AI 助手',async()=>{if(await save()){close();ctx.aiAssistant?.open()}},'Sparkles','primary'),saveButton))

  function draft(){
    return {
      provider:providerSel.value,
      baseURL:baseURL.value.trim(),
      model:model.value.trim(),
      apiKey:apiKey.value.trim(),
      clearKey,
      temperature:Number(temperature.value),
      systemPrompt:systemPrompt.value,
      allowControl:allowControl.querySelector('input').checked,
      allowFiles:allowFiles.querySelector('input').checked
    }
  }
  function differences(d){
    const out={}
    if(!saved)return out
    if(d.provider!==saved.provider)out.provider=d.provider
    if(d.baseURL!==saved.baseURL)out.baseURL=d.baseURL
    if(d.model!==saved.model)out.model=d.model
    if(Math.abs(d.temperature-saved.temperature)>1e-9)out.temperature=d.temperature
    if(d.systemPrompt!==(saved.systemPrompt||''))out.systemPrompt=d.systemPrompt
    if(d.allowControl!==saved.allowControl)out.allowControl=d.allowControl
    if(d.allowFiles!==saved.allowFiles)out.allowFiles=d.allowFiles
    if(d.clearKey)out.clearKey=true
    else if(d.apiKey)out.apiKey=d.apiKey
    return out
  }
  function valid(d){
    if(!d.model)return '请填写模型名称。'
    try{const u=new URL(d.baseURL);if(!['http:','https:'].includes(u.protocol))return 'Base URL 需以 http:// 或 https:// 开头。'}catch{return '请填写有效的 Base URL。'}
    if(!Number.isFinite(d.temperature)||d.temperature<0||d.temperature>2)return 'Temperature 需在 0 到 2 之间。'
    if(d.apiKey&&!/^[!-~]+$/.test(d.apiKey))return 'API Key 中包含空格或非法字符。'
    return null
  }
  function update(){
    message.classList.remove('error')
    message.textContent=''
    const has=saved?.hasKey
    clearButton.hidden=!has
    clearButton.textContent=clearKey?'取消清除':'清除已保存的密钥'
    keyStatus.textContent=!saved?'':clearKey?'保存后清除':has?(draft().apiKey?'保存后替换':'已保存'):(draft().apiKey?'保存后写入':'未设置')
    apiKey.placeholder=has?'输入新的 API Key 以替换':'粘贴 API Key'
    apiKey.disabled=clearKey||!saved
    testButton.disabled=!saved||testing
    saveButton.disabled=!saved||!Object.keys(differences(draft())).length
    allowControl.querySelector('input').disabled=!saved
    allowFiles.querySelector('input').disabled=!saved
  }
  function fill(providers){
    providerSel.replaceChildren(...Object.entries(providers).map(([id,p])=>new Option(p.label,id)))
  }
  function fillModels(providerId,value){
    const list=saved?.providers?.[providerId]?.models||[]
    modelList.replaceChildren(...list.map(name=>new Option(name,name)))
    if(value!==undefined)model.value=value
  }
  function populate(config,providers){
    saved={...config,providers}
    fill(providers)
    providerSel.value=config.provider
    fillModels(config.provider,config.model)
    baseURL.value=config.baseURL||''
    temperature.value=String(config.temperature ?? 0.3)
    systemPrompt.value=config.systemPrompt||''
    allowControl.querySelector('input').checked=config.allowControl!==false
    allowFiles.querySelector('input').checked=!!config.allowFiles
    apiKey.value=''
    clearKey=false
    update()
  }
  async function load(){
    if(loading)return
    loading=true
    message.textContent='正在读取 AI 设置…'
    try{
      const data=await request('/config')
      populate(data.config,data.providers)
      message.textContent=''
    }catch(error){
      message.classList.add('error')
      message.textContent=error.message
    }finally{loading=false;update()}
  }
  async function save(){
    const d=draft()
    const invalid=valid(d)
    if(invalid){message.classList.add('error');message.textContent=invalid;return false}
    const changes=differences(d)
    if(!Object.keys(changes).length)return true
    saveButton.disabled=true
    try{
      const data=await request('/config',changes)
      populate(data.config,data.providers||saved.providers)
      message.classList.remove('error')
      message.textContent='设置已保存。'
      announce()
      return true
    }catch(error){
      message.classList.add('error')
      message.textContent='保存失败：'+error.message
      update()
      return false
    }
  }
  async function runTest(){
    if(testing||!saved)return
    const d=draft()
    testing=true;update()
    testResult.className='ai-test-result pending'
    testResult.textContent='正在请求 '+d.model+' …'
    try{
      const data=await request('/test',{
        provider:d.provider,baseURL:d.baseURL,model:d.model,temperature:0,
        ...(d.apiKey&&!d.clearKey?{apiKey:d.apiKey}:{})
      })
      testResult.className='ai-test-result ok'
      testResult.textContent='连接成功 · '+data.model+' · '+data.latencyMs+' ms'+(data.reply?' · 回复：'+data.reply:'')
    }catch(error){
      testResult.className='ai-test-result error'
      testResult.textContent='连接失败：'+error.message
    }finally{testing=false;update()}
  }
  providerSel.onchange=()=>{
    const preset=saved?.providers?.[providerSel.value]
    if(preset){baseURL.value=preset.baseURL;fillModels(providerSel.value,preset.model)}
    testResult.textContent='';testResult.className='ai-test-result'
    update()
  }
  for(const el of [baseURL,model,apiKey,temperature,systemPrompt])el.oninput=()=>{testResult.textContent='';update()}
  update()
  load()
  return dialog
}

// ---------------------------------------------------------------------------
// Drawer
// ---------------------------------------------------------------------------
const SYSTEM_PROMPT=[
  '你是 Humanoit 3D 角色编辑器内置的 AI 助手，由用户在本机配置的大模型 API 驱动。',
  '你可以通过工具读取当前打开角色的真实状态，并在用户允许时修改角色。',
  '规则：',
  '1. 编辑前先用 humanoit_inspect、humanoit_list_controls、humanoit_list_outfit 等工具查看真实状态；绝不要编造控件 ID、服装 ID、滑块数值或项目文件名。',
  '2. 修改用 humanoit_set_controls、humanoit_adjust_garment 等工具。每次只做用户要求的、可撤销的操作，完成后用一两句话汇报改了什么。',
  '3. 工具报错时认真阅读错误信息，据此修正参数或告诉用户需要先满足什么条件；不要重复无效调用。',
  '4. 只能使用提供的工具，不能执行任意代码、访问网络或读写 Humanoit 之外的文件。',
  '5. 默认使用与用户相同的语言，回答简洁、具体。',
  '6. 用户提到身材、体型、身高、胖瘦，或脸型、脸宽、脸长时，优先使用模板库：先 humanoit_list_templates 查看内置模板（身材矩阵 25 个、脸型矩阵 25 个），再用 humanoit_apply_template 一键套用最接近的模板，然后按用户要求用 humanoit_set_controls 微调。',
  '7. 模板只是起点。用户若给出具体数值（如 168cm、腰细一点、脸再长一点），在模板基础上继续微调，并汇报最终数值。',
  '8. 用户上传图片时：先仔细观察图片中人物的整体比例、胖瘦、肩宽，以及脸部的长短宽窄、下颌与颧骨轮廓；选择最接近的身材与脸型模板套用，再微调少量参数。明确说明这是基于图片的估算，并给出所选的模板名称。不要识别或说出图片中人物的身份。',
  '9. 用户提到发型、发长、直发、卷发、波浪、马尾、编发或“换个发型”时，先用 humanoit_list_hair_templates 查看 36 个内置发型模板（15 个基础款 + 9 个「魔偶」移植款 + 12 个进阶沙龙款：狼尾短发、挂耳短发、空气刘海内扣、公主切、中分直发、低马尾、双麻花辫、羊毛卷长发、复古手推波浪、少年感碎发、沙滩松弛卷、一刀切波波）与 8 种卷度类型，再用 humanoit_apply_hair_template（按 id 或中文名）一键套用最接近的发型，然后用 humanoit_style_hair 微调参数（length 35–700、volume、curl、curlStart、width、density、frizz、gloss、part、hold 等）。只改卷度时调用 humanoit_style_hair 并只传 changes，不传 cut。',
  '10. 身高与头身比、胖瘦与脸型存在联动：改身高时同步调整 proportion.head（约为 (166 − 身高cm) × 0.37，限制 −12 到 35）；改 body.27 胖瘦时按每单位脂肪同步调整 face.faceWidth +18、face.jawWidth +12、face.cheekVolume +15、face.temples +9（各自限制在 −100 到 100）。套用模板已自动处理联动，手动用 humanoit_set_controls 修改时请自行带上这些联动值。',
  '11. 需要把当前人偶导出为图片或视频时，提示用户在顶栏点击「导出图片」或「录制视频」；工具无法直接保存文件。',
].join('\n')

const QUICK_CHIPS=[
  '换成「修长 · 清瘦」身材',
  '换成「瓜子脸」',
  '按这张图片估算体型和脸型',
  '把整体肤色调亮一点'
]

const schemaCache=new Map()
function toolSpec(name){
  if(schemaCache.has(name))return schemaCache.get(name)
  const tool=commands[name]
  let spec=null
  if(tool){
    let parameters={type:'object',properties:{},additionalProperties:false}
    try{
      const json=z.toJSONSchema(tool.inputSchema)
      delete json.$schema
      parameters=json
    }catch{}
    spec={type:'function',function:{name,description:String(tool.description||'').slice(0,1024),parameters}}
  }
  schemaCache.set(name,spec)
  return spec
}

export function aiAssistant(ctx){
  let panel=null,messagesEl,activityEl,inputEl,sendButton,stopButton,settingsButton,statusEl,noticeEl,modelEl,attachTray,fileInput,imgButton,micButton,recEl,chipsEl
  let config=null,busy=false,abort=null,history=[],pendingImage=null,recognition=null,listening=false

  function ensurePanel(){
    if(panel)return panel
    inputEl=attr(h('textarea','ai-input'),{rows:3,placeholder:'告诉 AI 要做什么，例如：把角色身高调到 168cm，腰围细一点，并说明改了什么。','aria-label':'给 AI 助手的消息'})
    sendButton=button('发送',()=>send(),'Send','primary ai-send')
    stopButton=button('停止',()=>{abort?.abort()},'Square','secondary ai-stop')
    stopButton.hidden=true
    messagesEl=attr(div('ai-messages'),{role:'log','aria-live':'polite','aria-label':'AI 助手对话'})
    activityEl=attr(div('ai-activity'),{'aria-label':'工具调用记录'})
    noticeEl=div('ai-notice')
    modelEl=span('ai-model-pill')
    statusEl=span('ai-drawer-status','')
    settingsButton=button('API 设置',()=>openAISettings(ctx),'Settings','secondary ai-open-settings')
    const closeBtn=attr(button('',()=>close(),'X','tool pg-project-close'),{'aria-label':'关闭 AI 助手'})
    const head=div('ai-drawer-head',icon('Bot',18),h('h2','','AI 助手'),modelEl,closeBtn)
    const tools=div('ai-drawer-tools',icon('Link2',13),statusEl,settingsButton)
    fileInput=attr(h('input'),{type:'file',accept:'image/*',hidden:''})
    fileInput.onchange=()=>{const file=fileInput.files&&fileInput.files[0];fileInput.value='';if(file)pickImage(file)}
    attachTray=div('ai-attachments');attachTray.hidden=true
    recEl=span('ai-rec-status','');recEl.hidden=true
    imgButton=button('图片',()=>fileInput.click(),'ImagePlus','link ai-attach')
    micButton=button('语音输入',()=>toggleVoice(),'Mic','link ai-voice')
    chipsEl=div('ai-chips')
    for(const chipText of QUICK_CHIPS){
      chipsEl.append(button(chipText,()=>{
        inputEl.value=chipText;inputEl.focus()
        try{inputEl.setSelectionRange(chipText.length,chipText.length)}catch{}
      },'Sparkles','ai-chip'))
    }
    const composer=div('ai-composer',inputEl,attachTray,chipsEl,
      div('ai-composer-actions',
        div('ai-composer-tools',imgButton,micButton,fileInput,recEl),
        button('清空对话',()=>clear(),'Trash2','link'),stopButton,sendButton))
    panel=attr(h('aside','ai-drawer'),{'aria-label':'AI 助手',hidden:''})
    panel.append(head,tools,noticeEl,messagesEl,activityEl,composer)
    document.body.append(panel)
    inputEl.onkeydown=e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}
    }
    window.addEventListener('humanoit-ai-config-changed',()=>{loadConfig().then(refreshControls)})
    refreshControls()
    return panel
  }
  function renderNotice(){
    if(!config){
      noticeEl.replaceChildren(note('正在读取 AI 设置…'))
      return
    }
    if(!config.hasKey&&!isLocalNoKey(config)){
      noticeEl.replaceChildren(div('ai-warning',icon('TriangleAlert',15),span('','尚未配置大模型 API。'),
        button('打开 API 设置',()=>openAISettings(ctx),'Settings','link')))
      return
    }
    noticeEl.replaceChildren()
  }
  async function loadConfig(){
    try{
      const data=await request('/config')
      config=data.config
      if(modelEl)modelEl.textContent=config.model||''
      if(statusEl)statusEl.textContent=(()=>{try{return new URL(config.baseURL).host}catch{return config.baseURL||''}})()
      renderNotice()
    }catch(error){
      if(noticeEl)noticeEl.replaceChildren(div('ai-warning',icon('TriangleAlert',15),span('',error.message)))
    }
    return config
  }
  function refreshControls(){
    if(!panel)return
    sendButton.hidden=busy
    stopButton.hidden=!busy
    sendButton.disabled=busy||!config||(!config.hasKey&&!isLocalNoKey(config))
    inputEl.disabled=busy
    if(imgButton)imgButton.disabled=busy
    if(micButton)micButton.disabled=busy
    settingsButton.disabled=busy
    panel.setAttribute('aria-busy',String(busy))
  }
  function scroll(){
    requestAnimationFrame(()=>{messagesEl.scrollTop=messagesEl.scrollHeight})
  }
  async function pickImage(file){
    if(busy)return
    if(!file||!String(file.type||'').startsWith('image/')){systemLine('请选择图片文件（PNG、JPG、WebP 等）。','muted');return}
    if(file.size>20*1024*1024){systemLine('图片过大（超过 20MB），请压缩后再试。','muted');return}
    try{
      const bitmap=await createImageBitmap(file)
      const max=1024
      const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height))
      const canvas=document.createElement('canvas')
      canvas.width=Math.max(1,Math.round(bitmap.width*scale))
      canvas.height=Math.max(1,Math.round(bitmap.height*scale))
      const g=canvas.getContext('2d')
      g.fillStyle='#f4f1ec';g.fillRect(0,0,canvas.width,canvas.height)
      g.drawImage(bitmap,0,0,canvas.width,canvas.height)
      bitmap.close?.()
      pendingImage={dataUrl:canvas.toDataURL('image/jpeg',0.86),name:file.name||'图片'}
      renderAttachments()
    }catch(error){systemLine('无法读取这张图片：'+(error?.message||error),'muted')}
  }
  function renderAttachments(){
    if(!attachTray)return
    attachTray.replaceChildren()
    attachTray.hidden=!pendingImage
    if(!pendingImage)return
    const img=attr(h('img','ai-attach-thumb'),{alt:'待发送的图片'})
    img.src=pendingImage.dataUrl
    attachTray.append(img,span('ai-attach-name',pendingImage.name),button('移除',()=>{pendingImage=null;renderAttachments()},'X','link'))
  }
  function stopVoice(){
    try{recognition&&recognition.stop()}catch{}
  }
  function toggleVoice(){
    if(busy)return
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition
    if(!SR){systemLine('当前环境不支持语音识别，请使用键盘输入。','muted');return}
    if(listening){stopVoice();return}
    try{
      recognition=new SR()
      recognition.lang='zh-CN'
      recognition.interimResults=true
      recognition.continuous=false
      recognition.maxAlternatives=1
      const base=inputEl.value?inputEl.value.replace(/\s+$/,'')+' ':''
      recognition.onstart=()=>{
        listening=true
        if(recEl){recEl.hidden=false;recEl.textContent='正在聆听…请说话'}
        if(micButton)micButton.classList.add('recording')
        refreshControls()
      }
      recognition.onresult=event=>{
        let spoken=''
        for(let i=0;i<event.results.length;i++)spoken+=event.results[i][0]?.transcript||''
        inputEl.value=base+spoken
      }
      recognition.onerror=event=>{
        const code=event.error||''
        const msg={
          'not-allowed':'麦克风权限被拒绝，请在系统或浏览器设置中允许麦克风。',
          'service-not-allowed':'当前环境禁止语音识别服务。',
          'no-speech':'没有听到声音，请再试一次。',
          'audio-capture':'没有检测到可用的麦克风。',
          'network':'语音识别服务不可用（需要联网）。',
          'language-not-supported':'当前环境不支持中文语音识别。',
          'aborted':''
        }[code]
        if(msg)systemLine(msg,'muted')
      }
      recognition.onend=()=>{
        listening=false;recognition=null
        if(recEl)recEl.hidden=true
        if(micButton)micButton.classList.remove('recording')
        refreshControls()
      }
      recognition.start()
      refreshControls()
    }catch(error){
      listening=false;recognition=null
      systemLine('无法启动语音输入：'+(error?.message||error),'muted')
    }
  }
  function bubble(role,text,imageUrl){
    const el=div('ai-message ai-'+role)
    el.append(div('ai-message-role',span('',role==='user'?'你':'AI')))
    const body=div('ai-message-body','')
    if(imageUrl){const img=attr(h('img','ai-message-image'),{alt:'上传的图片'});img.src=imageUrl;body.append(img)}
    if(text)body.append(span('ai-message-text',text))
    el.append(body)
    messagesEl.append(el);scroll()
    return body
  }
  function systemLine(text,cls=''){
    const el=div('ai-system-line '+cls,'')
    el.textContent=text
    messagesEl.append(el);scroll()
    return el
  }
  function clear(){
    if(busy)abort?.abort()
    history=[]
    if(messagesEl){messagesEl.replaceChildren();activityEl.replaceChildren()}
    welcome()
    if(panel)refreshControls()
  }
  function welcome(){
    if(!messagesEl)return
    const box=div('ai-welcome',icon('Sparkles',16),div('',
      h('h3','','AI 助手已就绪'),h('p','','DeepSeek 或任意 OpenAI 兼容模型可以读取当前角色，一键套用 25 个身材模板与 25 个脸型模板，也能细调量体与滑块、换颜色、调整服装与发型、保存项目。支持图片估算体型与语音输入；所有修改都进入编辑器撤销栈。')))
    messagesEl.append(box)
  }
  function cfg(){
    return {allowControl:config?.allowControl!==false,allowFiles:!!config?.allowFiles}
  }
  function availableTools(c){
    return TOOL_NAMES.filter(name=>{
      if(name==='humanoit_inspect')return true
      if(!c.allowControl)return false
      if(!c.allowFiles&&permission(name,{})==='files')return false
      return true
    }).map(toolSpec).filter(Boolean)
  }
  async function send(){
    if(busy)return false
    const text=inputEl.value.trim()
    if(!text&&!pendingImage)return false
    if(!config)await loadConfig()
    if(!config){refreshControls();return false}
    if(!config.hasKey&&!isLocalNoKey(config)){renderNotice();return false}
    if(listening)stopVoice()
    messagesEl.querySelector('.ai-welcome')?.remove()
    inputEl.value=''
    const image=pendingImage
    pendingImage=null;renderAttachments()
    bubble('user',text,image?.dataUrl)
    const content=image
      ?[{type:'text',text:text||'请分析这张图片，估算图片中人物的体型与脸型，并应用最接近的模板。'},{type:'image_url',image_url:{url:image.dataUrl}}]
      :text
    history.push({role:'user',content})
    busy=true;abort=new AbortController()
    refreshControls()
    activityEl.replaceChildren()
    const activity=div('ai-activity-group');activityEl.append(activity)
    const c=cfg()
    const access=c.allowControl?'control':'inspect'
    try{
      const {runEditorCommand}=await import('../automation/editor.js')
      let finalText=false
      for(let round=0;round<MAX_ROUNDS;round++){
        const ordered=orderHistory(history)
        const data=await request('/chat',{messages:[{role:'system',content:systemText()},...ordered],tools:availableTools(c)},abort.signal)
        const msg=data.message||{}
        const normalized={role:'assistant',content:typeof msg.content==='string'?msg.content:''}
        if(Array.isArray(msg.tool_calls)&&msg.tool_calls.length)normalized.tool_calls=msg.tool_calls
        if(typeof msg.reasoning_content==='string')normalized.reasoning_content=msg.reasoning_content
        history.push(normalized)
        if(normalized.content.trim())bubble('assistant',normalized.content.trim())
        if(!normalized.tool_calls?.length){
          if(!normalized.content.trim())systemLine('模型没有返回文字内容。','muted')
          finalText=true
          break
        }
        for(const call of normalized.tool_calls){
          const name=call.function?.name
          let args={},bad=null
          try{args=call.function?.arguments?JSON.parse(call.function.arguments):{}}catch{bad='工具参数不是有效的 JSON。'}
          let ok=true,payload
          const row=div('ai-tool-row running')
          row.append(span('ai-tool-arrow','→'),span('ai-tool-name',name||'unknown'),span('ai-tool-desc',' '))
          activity.append(row);scroll()
          if(bad){ok=false;payload={error:bad}}
          else if(!TOOL_NAMES.includes(name)||!availableTools(c).some(t=>t.function.name===name)){ok=false;payload={error:'工具不可用或未授权：'+name}}
          else{
            try{
              const result=await runEditorCommand(ctx,access,name,args,{files:c.allowFiles,capture:false,signal:abort.signal})
              payload=result===undefined?{ok:true}:result
            }catch(error){
              if(abort.signal.aborted)throw error
              ok=false;payload={error:error?.message||String(error)}
            }
          }
          row.className='ai-tool-row '+(ok?'ok':'error')
          row.lastElementChild.textContent=ok?' ✓ 已执行':' ✗ '+(payload?.error||'失败')
          row.title=typeof payload?.error==='string'?payload.error:''
          let content=JSON.stringify(payload)
          if(content===undefined)content='{"ok":true}'
          if(content.length>TOOL_OUTPUT_LIMIT)content=content.slice(0,TOOL_OUTPUT_LIMIT)+' …[已截断，共 '+content.length+' 字符]'
          history.push({role:'tool',tool_call_id:call.id||'',content})
        }
        scroll()
      }
      if(!finalText)systemLine('已达到单轮最大工具调用次数（'+MAX_ROUNDS+'）。如任务未完成，请再发送一条消息继续。','muted')
    }catch(error){
      if(abort.signal.aborted||error?.name==='AbortError')systemLine('已停止本次请求。','muted')
      else{
        const el=div('ai-error',icon('TriangleAlert',15));el.append(span('',error?.message||String(error)))
        messagesEl.append(el)
      }
    }finally{
      busy=false;abort=null
      refreshControls();scroll()
    }
    return true
  }
  // 供工作台顶栏输入框调用：打开抽屉、填入文字/图片并发送。返回是否真正发起了请求。
  async function ask(text,dataUrl){
    if(busy)return false
    ensurePanel()
    if(panel.hidden){
      panel.hidden=false
      if(!messagesEl.childElementCount)welcome()
      ctx.dom?.root?.classList.add('ai-open')
    }
    if(!config)await loadConfig()
    refreshControls()
    if(!config||(!config.hasKey&&!isLocalNoKey(config))){renderNotice();return false}
    if(typeof text==='string')inputEl.value=text
    if(dataUrl)pendingImage={dataUrl,name:'输入图片'}
    return send()
  }
  // Tool results must directly follow their assistant tool_calls message and
  // cover every call id. Drop incomplete groups left by a stopped request so
  // the upstream API always accepts the next turn.
  function orderHistory(list){
    const active=list.filter(m=>['user','assistant','tool'].includes(m.role))
    const kept=[]
    for(let i=0;i<active.length;i++){
      const m=active[i]
      if(m.role==='tool')continue
      if(m.role==='assistant'&&m.tool_calls?.length){
        const ids=new Set(m.tool_calls.map(c=>c.id))
        const results=[]
        let j=i+1
        for(;j<active.length&&active[j].role==='tool';j++){
          if(ids.has(active[j].tool_call_id))results.push(active[j])
        }
        if(results.length!==ids.size){continue}
        kept.push(m,...results);i=j-1;continue
      }
      kept.push(m)
    }
    // Bound the prompt: newest 48 messages, starting on a user message.
    let out=kept.length>48?kept.slice(kept.length-48):kept
    while(out.length&&out[0].role!=='user')out=out.slice(1)
    return out
  }
  function systemText(){
    return SYSTEM_PROMPT+(config?.systemPrompt?'\n\n用户附加指令：\n'+config.systemPrompt:'')
  }
  function open(){
    ensurePanel()
    panel.hidden=false
    if(!messagesEl.childElementCount)welcome()
    loadConfig().then(()=>{refreshControls();setTimeout(()=>inputEl.focus(),30)})
    ctx.dom?.root?.classList.add('ai-open')
  }
  function close(){
    if(panel)panel.hidden=true
    ctx.dom?.root?.classList.remove('ai-open')
  }
  function toggle(){ensurePanel();panel.hidden?open():close()}
  function status(){
    const configured=!!config?.hasKey||isLocalNoKey(config||{})
    return {configured,busy,open:!!panel&&!panel.hidden,
      reason:!config?'正在读取设置':(configured?'':'尚未配置模型 API，请先在设置中填写'),model:config?.model||'',baseURL:config?.baseURL||''}
  }
  return {mount:ensurePanel,open,close,toggle,status,ask,config:()=>config,refresh:()=>loadConfig().then(refreshControls)}
}
