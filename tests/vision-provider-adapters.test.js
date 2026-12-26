import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {invokeVision,visionCapabilities} from '../core/vision-provider-adapters.js'
import {bitmap,png,set} from '../core/raster.js'
const SECRET='vision-fake-test-secret',F='a'.repeat(64),R='b'.repeat(64)
const base={SPRITEFORGE_VISION_PROVIDER:'openai',SPRITEFORGE_VISION_MODEL:'test-vision',SPRITEFORGE_VISION_API_KEY:SECRET}
const gw={...base,SPRITEFORGE_VISION_PROVIDER:'openai-compatible',SPRITEFORGE_VISION_ENDPOINT:'https://gateway.example/v1/chat/completions'}
const image=bitmap(8,8);set(image,4,4,[200,90,50,255])
const request={provider:'openai',model:'test-vision',pngBase64:png(image).toString('base64'),prompt:'Propose the complete JSON parts only.',metadata:{width:8,height:8,packetFingerprint:F,reviewFingerprint:R},kind:'correction'}
const parts=[{name:'A',materialHint:'wood',geometry:[{shape:'rect',op:'add',x:1,y:1,width:2,height:3}]},{name:'B',materialHint:'unknown',regionIds:['region-2']}]
const proposal={packetFingerprint:F,reviewFingerprint:R,parts},initial={packetFingerprint:F,parts}
const response=(p=proposal)=>({status:'completed',output:[{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:JSON.stringify(p)}]}],usage:{input_tokens:9,output_tokens:12,total_tokens:21,raw:'ignored'}})
const chat=(p=initial)=>({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(p)}}],usage:{prompt_tokens:9,completion_tokens:12,total_tokens:21}})
const json=body=>new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}})
const redacted=error=>{assert.ok(!String(error).includes(SECRET));assert.ok(!JSON.stringify(error).includes(SECRET));assert.equal(error.cause,undefined);return true}
test('capabilities fail closed, expose only trusted destination host and separate vision config',()=>{
 assert.equal(visionCapabilities({OPENAI_API_KEY:SECRET,SPRITEFORGE_OPENAI_MODEL:'legacy-images'}).enabled,false)
 const ok=visionCapabilities(base)
 assert.deepEqual([ok.enabled,ok.provider,ok.model,ok.destinationHost],[true,'openai','test-vision','api.openai.com'])
 assert.ok(!JSON.stringify(ok).includes(SECRET))
 assert.equal(visionCapabilities(gw).destinationHost,'gateway.example')
 for(const endpoint of ['http://gateway.example/v1/chat/completions','http://127.0.0.1/v1/chat/completions','https://user:pass@gateway.example/v1/chat/completions','https://gateway.example/v1/chat/completions?key=oops','https://gateway.example/v1/chat/completions#token','file:///v1/chat/completions','https://gateway.example/path']){
  assert.equal(visionCapabilities({...gw,SPRITEFORGE_VISION_ENDPOINT:endpoint}).enabled,false)
 }
 assert.equal(visionCapabilities({...gw,SPRITEFORGE_VISION_ENDPOINT:'http://127.0.0.1:1234/v1/chat/completions',SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP:'1'}).destinationHost,'127.0.0.1:1234')
 assert.equal(visionCapabilities({...gw,SPRITEFORGE_VISION_ENDPOINT:'http://localhost.evil.example/v1/chat/completions',SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP:'1'}).enabled,false)
 assert.equal(visionCapabilities({...base,SPRITEFORGE_VISION_ENDPOINT:'https://gateway.example/v1/chat/completions'}).enabled,false)
 assert.equal(visionCapabilities({...base,SPRITEFORGE_VISION_API_KEY:'abc\nsecret'}).enabled,false)
})
test('real request envelope for OpenAI Responses is JSON-only, image bounded, no provider tools and store:false (not a retention guarantee)',async()=>{
 let calls=0
 const out=await invokeVision(request,{env:base,fetchImpl:async(url,opts)=>{
  calls++;assert.equal(url,'https://api.openai.com/v1/responses')
  assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,'Bearer '+SECRET)
  const body=JSON.parse(opts.body)
  assert.equal(body.model,request.model);assert.equal(body.store,false)
  assert.equal(body.max_output_tokens,4096);assert.deepEqual(body.tools,[])
  assert.equal(body.text.format.type,'json_object')
  assert.deepEqual(body.input[0].content[1],{type:'input_image',image_url:'data:image/png;base64,'+request.pngBase64,detail:'high'})
  assert.ok(body.input[0].content[0].text.includes(F))
  assert.ok(!opts.body.includes(SECRET));assert.ok(!('previous_response_id' in body))
  return json(response())
 }})
 assert.equal(calls,1);assert.deepEqual(out,{provider:'openai',model:'test-vision',proposal,usage:{inputTokens:9,outputTokens:12,totalTokens:21}})
 assert.ok(!JSON.stringify(out).includes(SECRET))
})
test('trusted explicit local compatible gateway receives exact chat envelope; one request and no automatic retry',async t=>{
 let calls=0
 const server=createServer(async(req,res)=>{
  calls++;assert.equal(req.url,'/v1/chat/completions');assert.equal(req.headers.authorization,'Bearer '+SECRET)
  let raw='';for await(const chunk of req)raw+=chunk
  const body=JSON.parse(raw)
  assert.equal(body.model,'test-vision');assert.equal(body.response_format.type,'json_object');assert.equal(body.stream,false)
  assert.equal(body.n,1);assert.equal(body.max_tokens,4096);assert.ok(!('tools' in body));assert.ok(!('tool_choice' in body))
  assert.deepEqual(body.messages[0].content[1],{type:'image_url',image_url:{url:'data:image/png;base64,'+request.pngBase64,detail:'high'}})
  res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(chat()))
 })
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close()})
 const env={...gw,SPRITEFORGE_VISION_ENDPOINT:'http://127.0.0.1:'+server.address().port+'/v1/chat/completions',SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP:'1'}
 const out=await invokeVision({...request,provider:'openai-compatible',kind:'initial'},{env})
 assert.deepEqual(out,{provider:'openai-compatible',model:'test-vision',proposal:initial,usage:{inputTokens:9,outputTokens:12,totalTokens:21}})
 assert.equal(calls,1)
})
test('rejects stale provider/model, malformed PNG, oversized prompt before network',async()=>{
 let calls=0;const fetchImpl=()=>{calls++;throw Error(SECRET)}
 for(const req of [
  {...request,provider:'openai-compatible'}, {...request,model:'other'}, {...request,kind:'wrong'},
  {...request,pngBase64:'eA=='},{...request,pngBase64:'A'.repeat(3*1024*1024)},
  {...request,prompt:'a'.repeat(65537)}, {...request,metadata:{big:'a'.repeat(65537)}}, {...request,metadata:{secret:SECRET}}
 ])await assert.rejects(invokeVision(req,{env:base,fetchImpl}),redacted)
 assert.equal(calls,0)
})
test('refusal, incomplete, malformed and oversized responses are sanitized; no retries or raw body',async()=>{
 const bad=[
  [new Response(SECRET,{status:401}),'PROVIDER_ERROR'],
  [new Response(null),'PROVIDER_ERROR'],
  [new Response('x',{status:200,headers:{'content-length':'9999999'}}),'PROVIDER_ERROR'],
  [new Response('x'.repeat(400000)),'PROVIDER_ERROR'],
  [json({status:'incomplete',incomplete_details:{reason:SECRET}}),'PROVIDER_INCOMPLETE'],
  [json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'refusal',refusal:SECRET}]}]}),'PROVIDER_REFUSAL'],
  [json({status:'completed',output:[{type:'function_call',name:SECRET}]}),'PROVIDER_ERROR'],
  [json(response({...proposal,approved:true})),'PROVIDER_INVALID_JSON'],
  [json(response({...proposal,parts:[{...parts[0],name:SECRET},parts[1]]})),'PROVIDER_INVALID_JSON'],
  [json(response(initial)),'PROVIDER_INVALID_JSON'],
  [new Response(SECRET),'PROVIDER_ERROR']
 ]
 for(const [res,code] of bad){
  let calls=0
  await assert.rejects(invokeVision(request,{env:base,fetchImpl:async()=>{calls++;return res}}),e=>redacted(e)&&e.code===code&&(code!=='PROVIDER_ERROR'||e.message==='Vision provider returned an invalid or oversized response'))
  assert.equal(calls,1)
 }
 await assert.rejects(invokeVision({...request,provider:'openai-compatible',kind:'initial'},{env:gw,fetchImpl:async()=>json({choices:[{finish_reason:'length',message:{role:'assistant',content:SECRET}}]})}),e=>redacted(e)&&e.code==='PROVIDER_INCOMPLETE')
 await assert.rejects(invokeVision(request,{env:base,fetchImpl:async()=>{throw Error(SECRET)}}),e=>redacted(e)&&e.code==='PROVIDER_ERROR')
})
test('bounded timeout aborts a transport or stream that never settles',async()=>{
 let signal,calls=0
 await assert.rejects(invokeVision(request,{env:{...base,SPRITEFORGE_VISION_TIMEOUT_MS:'1000'},fetchImpl:async(_,opts)=>{calls++;signal=opts.signal;return new Promise(()=>{})}}),
  e=>redacted(e)&&e.code==='PROVIDER_TIMEOUT')
 assert.equal(calls,1);assert.equal(signal.aborted,true)
})

test('loopback redirect is rejected without forwarding credentials or retrying',async t=>{
 let hits=0
 const server=createServer((req,res)=>{
  hits++
  if(req.url==='/v1/chat/completions')res.writeHead(307,{location:'/secret-redirect'}).end()
  else res.writeHead(500).end(SECRET)
 })
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close()})
 const env={...gw,SPRITEFORGE_VISION_ENDPOINT:'http://127.0.0.1:'+server.address().port+'/v1/chat/completions',SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP:'1'}
 await assert.rejects(invokeVision({...request,provider:'openai-compatible'},{env}),e=>redacted(e)&&e.code==='PROVIDER_ERROR')
 assert.equal(hits,1)
})
