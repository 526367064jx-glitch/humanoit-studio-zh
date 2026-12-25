const http=require('http');
const server=http.createServer((req,res)=>{
  let body='';req.on('data',c=>body+=c);req.on('end',()=>{
    if(req.url.includes('/v1/models')){res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify({object:'list',data:[{id:'mock-1',object:'model'}]}));}
    let j={};try{j=JSON.parse(body)}catch{}
    console.log('MOCK REQ',req.url,JSON.stringify({model:j.model,tools:(j.tools||[]).length,roles:(j.messages||[]).map(m=>m.role)}));
    res.writeHead(200,{'content-type':'application/json'});
    const msgs=(j.messages||[]); let lastUser=-1; for(let i=0;i<msgs.length;i++) if(msgs[i].role==='user') lastUser=i;
    const hasTool=msgs.slice(lastUser+1).some(m=>m.role==='tool');
    if(!hasTool){
      res.end(JSON.stringify({id:'c1',object:'chat.completion',model:'mock-1',choices:[{index:0,message:{role:'assistant',content:null,tool_calls:[{id:'call_1',type:'function',function:{name:'humanoit_inspect',arguments:'{}'}}]},finish_reason:'tool_calls'}],usage:{prompt_tokens:5,completion_tokens:2,total_tokens:7}}));
    }else{
      const last=(j.messages||[]).filter(m=>m.role==='tool').pop();
      res.end(JSON.stringify({id:'c2',object:'chat.completion',model:'mock-1',choices:[{index:0,message:{role:'assistant',content:'MOCK-FINAL '+last.content.slice(0,60)},finish_reason:'stop'}],usage:{prompt_tokens:8,completion_tokens:3,total_tokens:11}}));
    }
  });
});
server.listen(18999,'127.0.0.1',()=>console.log('mock up'));
