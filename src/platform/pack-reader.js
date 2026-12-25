import {web} from './host.js'

// The inventory is a hint for optional assets only. Every actual read still
// goes through the verified package reader. Legacy servers have no inventory.
let available,local
export function setPackageInventory(keys){available=new Set(keys)}
export function hasPackageFile(key){return !available||available.has(key)}
export function usePageReader(reader){local=reader}
export function pageTables(){return local?.tables}
// Some desktop browser download shields (IDM and similar) intercept every
// same-origin URL whose path ends in `.bin` or `.zip` - even when a query
// string follows - and answer it with an empty 204. The Vite development
// server maps a trailing slash back to the real package file, so local editor
// URLs (Vite dev and the packaged desktop server) get that suffix. Public web
// builds keep plain URLs because generic static hosts may not normalize them.
export function binaryURL(url){
  if(web)return url
  try{
    const parsed=new URL(typeof url==='string'?url:String(url),globalThis.location?.href)
    if(!/\.(bin|zip)$/i.test(parsed.pathname))return url
    parsed.pathname+='/'
    return parsed.href
  }catch{return url}
}
export function packFetch(url,init){
  if(!local)return fetch(binaryURL(url),init)
  const file=new URL(url,location.href)
  if(file.origin!==location.origin||file.username||file.password||file.search||file.hash||
    (init?.method&&init.method!=='GET'))throw Error('Expected a local package file.')
  return local.read(file.pathname.slice(1),init?.signal)
}
export function packImage(path,url){
  return local?local.images?.get(path)??'data:,':url
}

// The first message to a solver supplies verified tables for in-page mode.
// Only the owner tab holds the grant. Workers request read-only routes over
// one-shot reply channels, never receiving credentials or filesystem paths.
const init='humanoit-pack-init',request='humanoit-pack-read'
export function attachPack(worker){
  if(!web)return worker
  if(local){
    const reader=local
    worker.addEventListener('message',async event=>{
      if(event.data?.type!==request)return
      event.stopImmediatePropagation()
      const [port]=event.ports
      if(!port)return
      try{
        const response=await reader.read(event.data.path)
        const bytes=await response.arrayBuffer()
        port.postMessage({bytes,status:response.status,headers:[...response.headers]},[bytes])
      }catch{port.postMessage(null)}
      finally{port.close()}
    },true)
  }
  worker.postMessage({type:init,tables:local?.tables})
  return worker
}
function fromPage(path,signal){
  signal?.throwIfAborted()
  const {port1,port2}=new MessageChannel()
  return new Promise((resolve,reject)=>{
    function done(){
      port1.close()
      signal?.removeEventListener('abort',abort)
    }
    function abort(){done();reject(signal.reason)}
    signal?.addEventListener('abort',abort,{once:true})
    port1.onmessage=({data})=>{
      done()
      if(!data)return reject(Error('Cannot read the local character package.'))
      resolve(new Response(data.bytes,{status:data.status,headers:data.headers}))
    }
    self.postMessage({type:request,path},[port2])
  })
}

// Install before solver modules evaluate. No network await between handling
// init and installing the solver's own handler for the following message.
export const workerPack=web&&typeof DedicatedWorkerGlobalScope!=='undefined'&&self instanceof DedicatedWorkerGlobalScope?
  new Promise(resolve=>{
    function receive(event){
      if(event.data?.type!==init)return
      event.stopImmediatePropagation()
      self.removeEventListener('message',receive,true)
      const {tables}=event.data
      if(tables)usePageReader({read:fromPage})
      resolve(tables)
    }
    self.addEventListener('message',receive,true)
  }):null
