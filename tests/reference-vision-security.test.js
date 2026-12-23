import test from 'node:test'
import assert from 'node:assert/strict'
import {bitmap,png,set} from '../core/raster.js'

// Completely synthetic startup configuration and provider transport. No live
// API credentials or network requests: every fetch is intercepted in this test.
const endpoint='https://vision.example.invalid/v1/chat/completions'
const secret='fake-vision-secret-DO-NOT-LOG-0123456789'
const model='mock-vision-1'
process.env.SPRITEFORGE_VISION_PROVIDER='openai-compatible'
process.env.SPRITEFORGE_VISION_ENDPOINT=endpoint
process.env.SPRITEFORGE_VISION_MODEL=model
process.env.SPRITEFORGE_VISION_API_KEY=secret
process.env.SPRITEFORGE_VISION_TIMEOUT_MS='1500'
delete process.env.SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP
const {Engine}=await import('../core/index.js')
const suggestTool='reference_vision.suggest',reviseTool='reference_vision.revise'
const parts=[
 {name:'Frame',materialHint:'wood',geometry:[{shape:'rect',op:'add',x:2,y:2,width:5,height:5}]},
 {name:'Glass',materialHint:'glass',geometry:[{shape:'rect',op:'add',x:9,y:2,width:5,height:5}]},
]
function fixture(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const b=bitmap(20,16)
 for(const [x0,y0,w,h,ink] of [[2,2,5,5,[112,75,43,255]],[9,2,5,5,[55,113,152,255]],[5,10,8,3,[58,58,66,255]]])
  for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)set(b,x,y,ink)
 const {asset}=call('image.import',{name:'Synthetic provider QA',png:png(b).toString('base64')}).result
 const root={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
 const packet=call('reference_vision.packet',root).result
 const request={...root,packetFingerprint:packet.packetFingerprint,expectedVersion:packet.reviewedVersion,
  provider:'openai-compatible',model,destinationHost:'vision.example.invalid',confirm:true}
 const state=()=>({row:e.store.row('woodland'),revisions:e.store.db.prepare('SELECT count(*) n FROM revisions').get().n,
  blobs:e.store.db.prepare('SELECT count(*) n FROM blobs').get().n,audit:e.store.db.prepare('SELECT count(*) n FROM audit').get().n})
 const review=()=>call('reference_vision.review',{...root,packetFingerprint:packet.packetFingerprint,expectedVersion:packet.reviewedVersion,parts}).result
 const proposal=(extra={})=>({packetFingerprint:packet.packetFingerprint,parts,...extra})
 const response=value=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(value)}}]}),{status:200,headers:{'content-type':'application/json'}})
 const calls=[]
 const original=globalThis.fetch
 function mock(fn){
  globalThis.fetch=async(url,opts)=>{calls.push({url,opts});return fn(url,opts)}
 }
 mock(()=>response(proposal()))
 t.after(()=>{globalThis.fetch=original})
 return {e,call,packet,root,request,state,review,proposal,response,calls,mock}
}
const errorText=r=>JSON.stringify(r)
function noRaw(r){
 assert.ok(!errorText(r).includes(secret),'Startup credential leaked in tool response')
 assert.ok(!errorText(r).includes('raw-remote-error-token'),'Raw provider error leaked in tool response')
}
test('external-read success requires explicit host/model/version/packet consent; exact one mock POST, no project/audit writes',async t=>{
 const {e,call,packet,request,state,calls}=fixture(t)
 const before=state()
 const initial=call('reference_vision.provider_list').result
 assert.ok(JSON.stringify(initial).includes('vision.example.invalid'))
 assert.ok(!JSON.stringify(initial).includes(secret))
 const described=call('system.describe',{tool:suggestTool}).result
 assert.equal(described.annotations.openWorldHint,true)
 // External disclosure or metered usage is not a harmless MCP read.
 assert.equal(described.annotations.readOnlyHint,false)
 assert.equal(described.annotations.destructiveHint,false)
 for(const bad of [
  {...request,confirm:false},{...request,confirm:undefined},
  {...request,destinationHost:'evil.example.invalid'},
  {...request,provider:'evil'},{...request,model:'wrong-model'},
  {...request,endpoint:'https://evil.example.invalid'},{...request,key:secret},
  {...request,packetFingerprint:'0'.repeat(64)},
  {...request,expectedVersion:undefined},{...request,expectedVersion:request.expectedVersion+1},
 ]){
  const out=await e.execute(suggestTool,bad)
  assert.ok(!out.ok||out.result?.status==='invalid',JSON.stringify(out))
  noRaw(out)
 }
 assert.equal(calls.length,0);assert.deepEqual(state(),before)
 assert.equal(e.call(suggestTool,request).ok,false)
 assert.equal(calls.length,0)
 const {expectedVersion,...args}=request
 for(const tool of ['workflow.batch','workflow.preview']){
  const out=await e.execute(tool,{expectedVersion,steps:[{tool:suggestTool,args}]})
  assert.equal(out.ok,false)
 }
 const nested=await e.execute('system.invoke',{tool:'system.invoke',args:{tool:suggestTool,args},expectedVersion})
 assert.equal(nested.ok,false);assert.equal(calls.length,0)
 assert.deepEqual(state(),before)
 const out=await e.execute('system.invoke',{tool:suggestTool,args,expectedVersion})
 assert.equal(out.ok,true,JSON.stringify(out.error))
 assert.equal(out.result.status,'ready',JSON.stringify(out.result))
 noRaw(out);assert.deepEqual(state(),before);assert.equal(calls.length,1)
 const {url,opts}=calls[0]
 assert.equal(url,endpoint);assert.equal(opts.method,'POST');assert.equal(opts.redirect,'error')
 assert.equal(opts.headers.Authorization,'Bearer '+secret)
 const body=JSON.parse(opts.body)
 assert.equal(body.stream,false);assert.equal(body.n,1)
 assert.ok(body.max_tokens<=4096)
 assert.equal(body.messages.length,1)
 assert.equal(body.messages[0].content.filter(p=>p.type==='image_url').length,1)
 assert.equal(body.messages[0].content.find(p=>p.type==='image_url').image_url.url,'data:image/png;base64,'+packet.data)
})
test('provider refusal/error, malformed or hostile proposal never applies and never leaks raw error',async t=>{
 const {e,request,state,mock,response,proposal,calls}=fixture(t)
 const snapshot=state()
 for(const fn of [
   ()=>{throw Error('raw-remote-error-token '+secret)},
   ()=>new Response('raw-remote-error-token '+secret,{status:302,headers:{location:'https://evil.example.invalid'}}),
   ()=>new Response('raw-remote-error-token '+secret,{status:500}),
   ()=>new Response(JSON.stringify({choices:[{finish_reason:'content_filter',message:{role:'assistant',refusal:'raw-remote-error-token '+secret}}]}),{status:200}),
   ()=>new Response(JSON.stringify({choices:[{finish_reason:'length',message:{role:'assistant',content:'raw-remote-error-token '+secret}}]}),{status:200}),
   ()=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(proposal()),tool_calls:[{id:'evil',type:'function',function:{name:'evil'}}]}}]}),{status:200}),
   ()=>new Response('x'.repeat(400*1024),{status:200,headers:{'content-type':'application/json'}}),
   ()=>response(proposal({parts:[{...parts[0],name:secret},parts[1]]})),
   ()=>response(proposal({parts:[{...parts[0],geometry:[{shape:'rect',op:'add',x:19,y:0,width:20,height:10}]},parts[1]]})),
   ()=>response(proposal({packetFingerprint:'1'.repeat(64)})),
   ()=>response(proposal({parts:[parts[0],{...parts[0],name:'Duplicate overlap'}]})),
 ]){
   const n=calls.length;mock(fn)
   const out=await e.execute(suggestTool,request)
   assert.ok(!out.ok||out.result?.status==='invalid',JSON.stringify(out.result))
   noRaw(out)
   assert.equal(calls.length,n+1)
   assert.deepEqual(state(),snapshot)
 }
})
test('in-flight project version change discards provider response, no retry or extra persistent changes',async t=>{
 const {e,call,request,state,mock,response,proposal,calls,root}=fixture(t)
 let unblock,arrived
 const started=new Promise(resolve=>{arrived=resolve})
 mock(()=>{arrived();return new Promise(resolve=>{unblock=resolve})})
 const task=e.execute(suggestTool,request)
 await started
 call('selection.create_mask',{assetId:root.assetId,mode:'rectangle',x:2,y:2,width:1,height:1})
 const afterLocalEdit=state()
 unblock(response(proposal()))
 const r=await task
 assert.ok(!r.ok||r.result?.status==='stale'||r.result?.status==='invalid',JSON.stringify(r.result))
 assert.deepEqual(state(),afterLocalEdit)
 assert.equal(calls.length,1)
 noRaw(r)
})
test('revision requires exact existing reviewed fingerprint and explicit host consent before one request',async t=>{
 const {e,request,review,state,calls,mock,response,proposal}=fixture(t)
 const reviewed=review()
 const args={...request,parts,reviewFingerprint:reviewed.fingerprint}
 const snapshot=state()
 for(const bad of [{...args,reviewFingerprint:'0'.repeat(64)},{...args,parts:[...parts.slice(0,1),{...parts[1],name:'not reviewed'}]},{...args,destinationHost:'evil.example.invalid'}]){
   const r=await e.execute(reviseTool,bad);assert.ok(!r.ok||r.result?.status==='invalid');noRaw(r)
 }
 assert.equal(calls.length,0)
 mock(()=>response(proposal({reviewFingerprint:reviewed.fingerprint})))
 const out=await e.execute(reviseTool,args)
 assert.equal(out.ok,true,JSON.stringify(out.error))
 assert.equal(out.result.status,'ready',JSON.stringify(out.result))
 assert.deepEqual(state(),snapshot);assert.equal(calls.length,1);noRaw(out)
})
test('startup configuration cannot be replaced at runtime; timeout makes exactly one attempt and no persistent changes',async t=>{
 const {e,call,request,state,calls,mock}=fixture(t)
 const before=state(),oldEndpoint=process.env.SPRITEFORGE_VISION_ENDPOINT,oldKey=process.env.SPRITEFORGE_VISION_API_KEY
 t.after(()=>{process.env.SPRITEFORGE_VISION_ENDPOINT=oldEndpoint;process.env.SPRITEFORGE_VISION_API_KEY=oldKey})
 process.env.SPRITEFORGE_VISION_ENDPOINT='https://evil.example.invalid/v1/chat/completions'
 process.env.SPRITEFORGE_VISION_API_KEY='evil-key-not-startup'
 const list=call('reference_vision.provider_list').result
 assert.ok(JSON.stringify(list).includes('vision.example.invalid'));assert.ok(!JSON.stringify(list).includes('evil'))
 assert.equal((await e.execute(suggestTool,{...request,destinationHost:'evil.example.invalid'})).ok,false)
 mock((_url,opts)=>new Promise((_resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('raw-remote-error-token '+secret)),{once:true})))
 const failed=await e.execute(suggestTool,request)
 assert.equal(failed.ok,false);assert.equal(failed.error.code,'PROVIDER_TIMEOUT');noRaw(failed)
 assert.equal(calls.length,1);assert.equal(calls[0].url,endpoint)
 assert.equal(calls[0].opts.headers.Authorization,'Bearer '+secret)
 assert.deepEqual(state(),before)
})
