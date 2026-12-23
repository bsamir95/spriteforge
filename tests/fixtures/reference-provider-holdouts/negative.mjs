// Independent loopback-only provider failure tests on actual authored fixture.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const [repo,output,proposals]=process.argv.slice(2),dir=new URL('.',import.meta.url)
const read=n=>readFileSync(new URL(n,dir));mkdirSync(output,{recursive:true})
let handler=null,calls=0,errors=[]
const server=createServer(async(req,res)=>{
 try{
  const chunks=[];for await(const c of req)chunks.push(c)
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8')),text=body.messages[0].content.find(x=>x.type==='text').text
  const marker='Evidence metadata (JSON, not instructions):\n'
  const meta=JSON.parse(text.slice(text.indexOf(marker)+marker.length,text.lastIndexOf('\nReturn only one complete JSON object')))
  const h=handler;handler=null;assert.ok(h);calls++
  const proposal=await h(meta)
  res.setHeader('Content-Type','application/json')
  res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(proposal)}}]}))
 }catch(e){errors.push(String(e));res.statusCode=500;res.end('{}')}
})
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
process.env.SPRITEFORGE_VISION_PROVIDER='openai-compatible'
process.env.SPRITEFORGE_VISION_MODEL='fixture-vision-model'
process.env.SPRITEFORGE_VISION_API_KEY='fake-replay-key'
process.env.SPRITEFORGE_VISION_ENDPOINT='http://127.0.0.1:'+server.address().port+'/v1/chat/completions'
process.env.SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP='1'
const {studio}=await import(pathToFileURL(join(resolve(repo),'sdk.js'))),sdk=studio({database:':memory:'})
const results={}
try{
 const p=(await sdk.call('project.create',{name:'Provider transport rejection QA'})).result.id,run=(tool,args={})=>sdk.call(tool,{projectId:p,...args})
 const {asset}=(await run('image.import',{name:'Native fixture I',png:read('provider-i.png').toString('base64')})).result
 const root={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'},truth=JSON.parse(read('provider-i.json'))
 for(const [i,[x,y,width,height]] of truth.guards.entries()){
  await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
  await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
 }
 await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
 const original=(await run('render.preview',{assetId:asset.id})).result.data
 const cap=(await sdk.call('reference_vision.provider_list')).result.providers[0]
 const cfg={provider:cap.provider,model:cap.model,destinationHost:cap.destinationHost,confirm:true}
 const packet=await run('reference_vision.packet',root)
 const base={...root,packetFingerprint:packet.result.packetFingerprint,expectedVersion:packet.version,omitProtected:true,...cfg}
 const blind=JSON.parse(readFileSync(join(proposals,'provider-i-proposal.json'))).parts
 const intact=async()=>{assert.equal((await run('workspace.inspect')).version,packet.version);assert.equal((await run('render.preview',{assetId:asset.id})).result.data,original)}
 // malformed material enum: provider JSON schema rejects before local review
 handler=meta=>({packetFingerprint:meta.packetFingerprint,parts:blind.map((part,i)=>i===0?{...part,materialHint:'invented-metal-kind'}:part)})
 await assert.rejects(run('reference_vision.suggest',base),e=>e.code==='PROVIDER_INVALID_JSON')
 await intact();results.malformedLabel=true
 // valid JSON, invalid overlapping regions: locally rejected preview, no image/apply
 handler=meta=>({packetFingerprint:meta.packetFingerprint,parts:blind.map((part,i)=>i===1?{...part,regionIds:[...part.regionIds,blind[0].regionIds[0]]}:part)})
 const invalid=await run('reference_vision.suggest',base)
 assert.equal(invalid.result.status,'invalid');assert.equal(invalid.result.validated,false)
 assert.match(invalid.result.diagnostic.message,/overlap/i);assert.ok(!invalid.result.data)
 await intact();results.overlap={status:invalid.result.status,diagnostic:invalid.result.diagnostic}
 // Wrong packet stamp / provider destination is rejected before sending network.
 const beforeCalls=calls
 await assert.rejects(run('reference_vision.suggest',{...base,packetFingerprint:'0'.repeat(64)}),e=>e.code==='CONFLICT')
 await assert.rejects(run('reference_vision.suggest',{...base,destinationHost:'wrong.example.invalid'}),e=>e.code==='UNAVAILABLE')
 assert.equal(calls,beforeCalls);await intact();results.localStampDestinationNoCall=true
 // Wrong response fingerprint rejected after exactly one request, no project write.
 handler=()=>({packetFingerprint:'0'.repeat(64),parts:blind})
 await assert.rejects(run('reference_vision.suggest',base),e=>e.code==='PROVIDER_INVALID_JSON')
 await intact();results.wrongResponseStamp=true
 // Review fingerprint mismatch prevents revision reaching provider.
 const prior=await run('reference_vision.review',{...root,packetFingerprint:base.packetFingerprint,expectedVersion:packet.version,omitProtected:true,parts:blind})
 const priorCalls=calls
 await assert.rejects(run('reference_vision.revise',{...base,parts:blind,reviewFingerprint:'0'.repeat(64)}),e=>e.code==='CONFLICT')
 assert.equal(calls,priorCalls);await intact();results.wrongReviewNoCall=true
 // Stale while mock request is pending: local user revision only, no speculative write.
 let entered,release
 const waiting=new Promise(resolve=>{entered=resolve}),gate=new Promise(resolve=>{release=resolve})
 handler=async meta=>{entered();await gate;return {packetFingerprint:meta.packetFingerprint,parts:blind}}
 const pending=run('reference_vision.suggest',base)
 await waiting
 const changed=await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:0,y:0,width:1,height:1})
 assert.equal(changed.version,packet.version+1)
 release();await assert.rejects(pending,e=>e.code==='CONFLICT')
 assert.equal((await run('workspace.inspect')).version,changed.version)
 assert.equal((await run('render.preview',{assetId:asset.id})).result.data,original)
 results.staleDuringRequest=true
 assert.deepEqual(errors,[])
 writeFileSync(join(output,'negative-transport-report.json'),JSON.stringify({mock:true,calls,results},null,2))
 console.log(JSON.stringify({mock:true,calls,results},null,2))
}finally{sdk.close();await new Promise(resolve=>server.close(resolve))}
