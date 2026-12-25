// Local AI assistant gateway.
//
// One OpenAI-compatible provider (DeepSeek by default) is configured from the
// editor's Settings window. The API key never leaves this computer's Humanoit
// settings folder: the browser talks to these loopback-only routes and the
// local server relays chat completions upstream. Third-party local tools can
// use the same routes, including an OpenAI-compatible /v1 gateway.
import {chmodSync,mkdirSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {humanoitPaths} from '../services/humanoit-home.mjs'

export const providers={
  deepseek:{label:'DeepSeek',baseURL:'https://api.deepseek.com',model:'deepseek-chat',models:['deepseek-chat','deepseek-reasoner'],needsKey:true},
  openai:{label:'OpenAI',baseURL:'https://api.openai.com/v1',model:'gpt-4o-mini',models:['gpt-4o-mini','gpt-4o','gpt-4.1-mini'],needsKey:true},
  openrouter:{label:'OpenRouter',baseURL:'https://openrouter.ai/api/v1',model:'deepseek/deepseek-chat',models:['deepseek/deepseek-chat','deepseek/deepseek-r1'],needsKey:true},
  siliconflow:{label:'硅基流动 SiliconFlow',baseURL:'https://api.siliconflow.cn/v1',model:'deepseek-ai/DeepSeek-V3',models:['deepseek-ai/DeepSeek-V3','deepseek-ai/DeepSeek-R1'],needsKey:true},
  moonshot:{label:'Moonshot (Kimi)',baseURL:'https://api.moonshot.cn/v1',model:'moonshot-v1-8k',models:['moonshot-v1-8k','moonshot-v1-32k'],needsKey:true},
  ollama:{label:'Ollama (本机模型)',baseURL:'http://127.0.0.1:11434/v1',model:'llama3.1',models:['llama3.1','qwen2.5','deepseek-r1'],needsKey:false},
  custom:{label:'自定义 (OpenAI 兼容)',baseURL:'',model:'',models:[],needsKey:false}
}

export const defaults={
  provider:'deepseek',baseURL:providers.deepseek.baseURL,model:providers.deepseek.model,apiKey:null,
  temperature:0.3,systemPrompt:'',allowControl:true,allowCapture:true,allowFiles:false
}

const configKeys=['provider','baseURL','model','temperature','systemPrompt','allowControl','allowCapture','allowFiles']
const systemPromptMax=8000

function validURL(value){
  if(typeof value!=='string'||!value||value.length>500||/\s/.test(value))return false
  try{
    const url=new URL(value)
    return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password
  }catch{return false}
}

export function validConfig(data){
  if(!data||typeof data!=='object'||Array.isArray(data))return false
  for(const key of Object.keys(data))if(![...configKeys,'apiKey','clearKey'].includes(key))return false
  if(data.provider!==undefined&&!Object.hasOwn(providers,data.provider))return false
  if(data.baseURL!==undefined&&!validURL(data.baseURL))return false
  if(data.model!==undefined&&(typeof data.model!=='string'||!data.model.trim()||data.model.length>200))return false
  if(data.temperature!==undefined&&(typeof data.temperature!=='number'||!Number.isFinite(data.temperature)||data.temperature<0||data.temperature>2))return false
  if(data.systemPrompt!==undefined&&(typeof data.systemPrompt!=='string'||data.systemPrompt.length>systemPromptMax))return false
  for(const key of ['allowControl','allowCapture','allowFiles'])if(data[key]!==undefined&&typeof data[key]!=='boolean')return false
  if(data.apiKey!==undefined&&data.apiKey!==null&&(typeof data.apiKey!=='string'||data.apiKey.length>2048||!/^[!-~]*$/.test(data.apiKey)))return false
  if(data.clearKey!==undefined&&typeof data.clearKey!=='boolean')return false
  return true
}

// <settings>/ai-assistant.json, 0600, written atomically. Read on demand so
// dev, preview and restarted servers share one configuration.
export function aiStore(dir=humanoitPaths().settings){
  const file=join(dir,'ai-assistant.json')
  function read(){
    try{
      const data=JSON.parse(readFileSync(file,'utf8'))
      if(!validConfig(data))throw Error()
      const result={...defaults,...data}
      delete result.clearKey
      return result
    }catch(error){
      if(error.code==='ENOENT')return {...defaults}
      throw Error('Could not read the AI assistant settings. The saved file is invalid.')
    }
  }
  function status(){
    const {apiKey,...rest}=read()
    return {...rest,hasKey:!!apiKey}
  }
  function save(changes){
    if(!validConfig(changes))throw Error('Invalid AI assistant settings.')
    const current=read()
    const next={...current}
    for(const key of configKeys)if(changes[key]!==undefined)next[key]=key==='model'?changes[key].trim():changes[key]
    if(changes.clearKey)next.apiKey=null
    else if(typeof changes.apiKey==='string'&&changes.apiKey.length)next.apiKey=changes.apiKey
    if(!validURL(next.baseURL))throw Error('Base URL must be an http:// or https:// address.')
    if(!next.model)throw Error('Model is required.')
    mkdirSync(dir,{recursive:true,mode:0o700})
    try{chmodSync(dir,0o700)}catch{}
    const stored={...next}
    if(!stored.apiKey)delete stored.apiKey
    const tmp=join(dir,randomUUID()+'.tmp')
    try{
      writeFileSync(tmp,JSON.stringify(stored,null,2),{flag:'wx',mode:0o600,flush:true})
      renameSync(tmp,file)
    }finally{rmSync(tmp,{force:true})}
    return status()
  }
  return {read,status,save,file}
}

export function chatEndpoint(baseURL){
  const url=new URL(baseURL)
  if(!['http:','https:'].includes(url.protocol))throw Error('Unsupported Base URL protocol.')
  const trimmed=url.toString().replace(/\/+$/,'')
  return trimmed.endsWith('/chat/completions')?trimmed:trimmed+'/chat/completions'
}
function isLoopbackURL(value){
  try{const h=new URL(value).hostname;return h==='127.0.0.1'||h==='localhost'||h==='[::1]'||h==='::1'}catch{return false}
}
export function needsKey(config){return !(isLoopbackURL(config.baseURL)||providers[config.provider]?.needsKey===false)}
export function origin(headers){
  if(headers.origin)return headers.origin
  if(headers.referer)try{return new URL(headers.referer).origin}catch{}
  return ''
}

class GatewayError extends Error{constructor(status,message){super(message);this.status=status}}

function upstreamMessage(text,data){
  const raw=data?.error?.message||data?.message||(typeof data?.error==='string'?data.error:'')||text
  return String(raw||'').replace(/\s+/g,' ').slice(0,500)
}

// One non-streaming completion. Used by /chat, /test and the OpenAI-compatible
// gateway. The caller's Authorization header is never forwarded upstream.
export async function complete(config,payload,{timeoutMs=120000,apiKey}={}){
  const key=apiKey||config.apiKey
  if(needsKey(config)&&!key)throw new GatewayError(400,'未配置 API Key。请打开 Settings → Integrations → AI 助手填写并保存密钥。')
  const endpoint=chatEndpoint(config.baseURL)
  const body={...payload,model:config.model,stream:false}
  if(body.temperature===undefined)body.temperature=config.temperature
  const headers={'Content-Type':'application/json','Accept':'application/json','User-Agent':'Humanoit-Local-AI/1.0'}
  if(key)headers.Authorization='Bearer '+key
  let response
  try{
    response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(timeoutMs)})
  }catch(error){
    if(error.name==='TimeoutError')throw new GatewayError(504,'第三方 API 响应超时，请检查网络或 Base URL。')
    throw new GatewayError(502,'无法连接第三方 API：'+(error.cause?.code||error.message||'network error'))
  }
  const text=await response.text()
  let data
  try{data=JSON.parse(text)}catch{}
  if(!response.ok)throw new GatewayError(response.status===429?429:502,'第三方 API 返回 '+response.status+'：'+upstreamMessage(text,data))
  if(!data||typeof data!=='object')throw new GatewayError(502,'第三方 API 返回了无法解析的内容（需要 OpenAI 兼容的 JSON 响应）。')
  return data
}

function fail(res,status,message){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
  res.end(JSON.stringify({error:message}))
}
function ok(res,data,status=200){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  res.end(JSON.stringify(data))
}

async function readJSON(req,limit){
  const chunks=[];let size=0
  for await(const chunk of req){
    size+=chunk.length
    if(size>limit){const error=Error('Request too large.');error.code='ETOOLARGE';throw error}
    chunks.push(chunk)
  }
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')}catch{const error=Error('Invalid JSON.');error.code='EBADJSON';throw error}
}

function normalizeMessages(messages){
  if(!Array.isArray(messages)||!messages.length)throw new GatewayError(400,'messages must be a non-empty array.')
  if(messages.length>200)throw new GatewayError(400,'Too many messages.')
  const out=[]
  for(const message of messages){
    if(!message||typeof message!=='object'||!['system','user','assistant','tool'].includes(message.role))throw new GatewayError(400,'Unsupported message role.')
    const item={role:message.role}
    if(typeof message.content==='string')item.content=message.content.slice(0,200000)
    else if(Array.isArray(message.content))item.content=message.content
    else item.content=message.content==null?'':String(message.content).slice(0,200000)
    if(message.role==='assistant'){
      if(Array.isArray(message.tool_calls)&&message.tool_calls.length)item.tool_calls=message.tool_calls
      if(typeof message.reasoning_content==='string')item.reasoning_content=message.reasoning_content
    }
    if(message.role==='tool'){if(typeof message.tool_call_id!=='string')throw new GatewayError(400,'Tool messages need tool_call_id.');item.tool_call_id=message.tool_call_id}
    if(typeof message.name==='string'&&message.name.length<80)item.name=message.name
    out.push(item)
  }
  return out
}

function normalizeTools(tools){
  if(!Array.isArray(tools)||!tools.length)return undefined
  if(tools.length>64)throw new GatewayError(400,'Too many tools.')
  return tools.filter(tool=>tool?.type==='function'&&typeof tool.function?.name==='string').map(tool=>{
    const fn=tool.function
    const parameters=fn.parameters&&typeof fn.parameters==='object'?fn.parameters:{type:'object',properties:{}}
    const clean={...parameters};delete clean.$schema
    return {type:'function',function:{name:fn.name,description:String(fn.description||'').slice(0,4000),parameters:clean}}
  })
}

export function aiHandler(options={}){
  const store=options.store||aiStore()
  return async(req,res,next)=>{
    const url=req.url||'/'
    const path=url.startsWith('/api/humanoit/ai')?url.slice('/api/humanoit/ai'.length)||'/':url.split('?')[0]
    if(!path.startsWith('/')||path==='/')return fail(res,404,'Unknown AI assistant route.')
    res.setHeader('Cache-Control','no-store')
    const headers=req.headers||{}
    const host=headers.host||''
    const remote=req.socket?.remoteAddress||''
    const local=process.env.HUMANOIT_AI_ALLOW_REMOTE==='1'||(
      /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host)&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote))
    const requestOrigin=origin(headers)
    const sameOrigin=!requestOrigin||requestOrigin===(req.socket?.encrypted?'https://':'http://')+host
    if(!local||headers['x-humanoit']!=='ai'||!sameOrigin)
      return fail(res,403,'Local Humanoit editor access only. Send the X-Humanoit: ai header from this computer.')
    try{
      if(req.method==='GET'&&path==='/config')return ok(res,{config:store.status(),providers,defaults:{...defaults,apiKey:null}})
      if(req.method==='POST'&&path==='/config'){
        const body=await readJSON(req,64*1024).catch(error=>{throw new GatewayError(error.code==='ETOOLARGE'?413:400,error.message)})
        let status
        try{status=store.save(body)}catch(error){throw new GatewayError(400,error.message)}
        return ok(res,{config:status,providers})
      }
      if(req.method==='POST'&&path==='/test'){
        const body=await readJSON(req,64*1024).catch(error=>{throw new GatewayError(error.code==='ETOOLARGE'?413:400,error.message)})
        if(!validConfig(body))throw new GatewayError(400,'Invalid AI assistant settings.')
        const saved=store.read()
        const provider=providers[body.provider||saved.provider]
        const candidate={...saved,...body,provider:body.provider||saved.provider,
          baseURL:body.baseURL||provider?.baseURL||saved.baseURL,model:body.model||provider?.model||saved.model}
        const apiKey=typeof body.apiKey==='string'&&body.apiKey.length?body.apiKey:saved.apiKey
        if(!validURL(candidate.baseURL))throw new GatewayError(400,'Base URL must be an http:// or https:// address.')
        const started=Date.now()
        const data=await complete(candidate,{messages:[{role:'user',content:'Reply with the single word: pong'}],max_tokens:8,temperature:0},{timeoutMs:30000,apiKey})
        const message=data.choices?.[0]?.message||{}
        return ok(res,{ok:true,model:data.model||candidate.model,reply:String(message.content||'').slice(0,200),latencyMs:Date.now()-started,usage:data.usage||null})
      }
      if(req.method==='POST'&&path==='/chat'){
        // Image messages travel as base64 data URLs inside the conversation,
        // so the editor's /chat window is larger than the plain JSON routes.
        const body=await readJSON(req,16*1024*1024).catch(error=>{throw new GatewayError(error.code==='ETOOLARGE'?413:400,error.message)})
        const config=store.read()
        const payload={messages:normalizeMessages(body.messages)}
        const tools=normalizeTools(body.tools)
        if(tools?.length){payload.tools=tools;payload.tool_choice=typeof body.tool_choice==='string'?body.tool_choice:'auto'}
        if(typeof body.max_tokens==='number'&&Number.isFinite(body.max_tokens))payload.max_tokens=Math.max(1,Math.min(8192,Math.floor(body.max_tokens)))
        const started=Date.now()
        const data=await complete(config,payload,{timeoutMs:180000})
        const choice=data.choices?.[0]
        if(!choice?.message)throw new GatewayError(502,'第三方 API 的响应缺少 choices[0].message。')
        return ok(res,{ok:true,message:choice.message,finishReason:choice.finish_reason||null,usage:data.usage||null,model:data.model||config.model,latencyMs:Date.now()-started})
      }
      if(req.method==='GET'&&path==='/v1/models'){
        const config=store.read()
        return ok(res,{object:'list',data:[{id:config.model,object:'model',created:0,owned_by:config.provider}]})
      }
      if(req.method==='POST'&&path==='/v1/chat/completions'){
        const config=store.read()
        if(needsKey(config)&&!config.apiKey)throw new GatewayError(400,'未配置 API Key。请在 Humanoit 编辑器的 AI 助手设置中填写。')
        let body
        try{body=await readJSON(req,4*1024*1024)}catch(error){return fail(res,error.code==='ETOOLARGE'?413:400,error.message)}
        // Stream passthrough for third-party OpenAI-compatible clients.
        const endpoint=chatEndpoint(config.baseURL)
        const headersUp={'Content-Type':'application/json','Accept':body.stream?'text/event-stream':'application/json','User-Agent':'Humanoit-Local-AI/1.0',Authorization:'Bearer '+(config.apiKey||'')}
        const payload={...body,model:config.model}
        if(payload.stream!==true)payload.stream=false
        let upstream
        try{upstream=await fetch(endpoint,{method:'POST',headers:headersUp,body:JSON.stringify(payload),signal:AbortSignal.timeout(180000)})}
        catch(error){throw new GatewayError(502,'无法连接第三方 API：'+(error.cause?.code||error.message))}
        const type=upstream.headers.get('content-type')||'application/json'
        if(body.stream===true&&upstream.ok&&upstream.body){
          res.writeHead(upstream.status,{'Content-Type':type,'Cache-Control':'no-cache, no-store','X-Accel-Buffering':'no'})
          for await(const chunk of upstream.body)res.write(chunk)
          return res.end()
        }
        const text=await upstream.text()
        res.writeHead(upstream.status,{'Content-Type':type,'Cache-Control':'no-store'})
        res.end(text)
        return
      }
      if(req.method!=='GET'&&req.method!=='POST')return fail(res,405,'Method not allowed.')
      return fail(res,404,'Unknown AI assistant route.')
    }catch(error){
      if(res.headersSent)return res.destroy()
      const status=error instanceof GatewayError?error.status:500
      const message=error instanceof GatewayError?error.message:(error?.code==='EBADJSON'?'Invalid JSON.':'Local AI gateway error: '+(error?.message||'unknown'))
      if(!(error instanceof GatewayError))console.error('AI gateway error',error?.message||error)
      return fail(res,status,message)
    }
  }
}

// Vite plugin for `npm run dev:backend`.
export const aiAssistant={
  name:'humanoit-ai-assistant',
  configureServer(server){server.middlewares.use('/api/humanoit/ai',aiHandler())},
  configurePreviewServer(server){server.middlewares.use('/api/humanoit/ai',aiHandler())}
}
