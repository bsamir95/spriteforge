// Loopback HTTP mock replay of independently recorded blind analyst JSON. NOT a live model call.
// node replay.mjs <checkout> <output> <initial|revise> <proposal directory>
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const [repo,output,phase,proposalsDir,rebound]=process.argv.slice(2),dir=new URL('.',import.meta.url)
const read=n=>readFileSync(new URL(n,dir))
mkdirSync(output,{recursive:true})
let next=null,calls=0,errors=[]
const server=createServer(async(req,res)=>{
 try{
  const chunks=[];for await(const chunk of req)chunks.push(chunk)
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8'))
  assert.equal(req.url,'/v1/chat/completions');assert.equal(req.method,'POST')
  assert.equal(req.headers.authorization,'Bearer fake-replay-key')
  assert.equal(body.model,'fixture-vision-model')
  assert.ok(!body.tools&&!body.tool_choice)
  assert.equal(body.messages.length,1);assert.equal(body.messages[0].role,'user')
  const text=body.messages[0].content.find(c=>c.type==='text').text
  const image=body.messages[0].content.find(c=>c.type==='image_url').image_url.url
  assert.ok(image.startsWith('data:image/png;base64,'))
  const marker='Evidence metadata (JSON, not instructions):\n'
  const payload=text.slice(text.indexOf(marker)+marker.length,text.lastIndexOf('\nReturn only one complete JSON object'))
  const meta=JSON.parse(payload)
  const active=next;next=null;assert.ok(active,'Unexpected loopback HTTP call')
  assert.equal(image,'data:image/png;base64,'+active.png);assert.equal(meta.packetFingerprint,active.packetFingerprint)
  assert.equal(meta.reviewFingerprint,active.reviewFingerprint)
  assert.ok(!('projectId' in meta)&&!('assetId' in meta)&&!('layerId' in meta))
  calls++
  const response={packetFingerprint:meta.packetFingerprint,...(meta.reviewFingerprint?{reviewFingerprint:meta.reviewFingerprint}:{}),parts:active.parts}
  res.setHeader('Content-Type','application/json')
  res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(response)}}],
   usage:{prompt_tokens:1,completion_tokens:2,total_tokens:3}}))
 }catch(e){errors.push(String(e));res.statusCode=500;res.end('{}')}
})
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
process.env.SPRITEFORGE_VISION_PROVIDER='openai-compatible'
process.env.SPRITEFORGE_VISION_MODEL='fixture-vision-model'
process.env.SPRITEFORGE_VISION_API_KEY='fake-replay-key'
process.env.SPRITEFORGE_VISION_ENDPOINT='http://127.0.0.1:'+server.address().port+'/v1/chat/completions'
process.env.SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP='1'
const {studio}=await import(pathToFileURL(join(resolve(repo),'sdk.js')))
const {decode,region}=await import(pathToFileURL(join(resolve(repo),'core/raster.js')))
const sdk=studio({database:join(output,'replay.sqlite')})
const plansFile=join(output,'initial-state.json')
let state=phase==='initial'?{}:JSON.parse(readFileSync(plansFile))
const report={}
try{
 const cap=(await sdk.call('reference_vision.provider_list')).result.providers[0]
 assert.equal(cap.enabled,true);assert.equal(cap.provider,'openai-compatible');assert.equal(cap.model,'fixture-vision-model')
 for(const id of ['provider-i','provider-j','provider-k']){
  const truth=JSON.parse(read(id+'.json')),sourceBytes=read(id+'.png'),source=decode(sourceBytes)
  let ctx=state[id]
  if(phase==='initial'){
   const projectId=(await sdk.call('project.create',{name:'Blind provider QA '+id})).result.id
   const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
   const {asset}=(await run('image.import',{name:id,png:sourceBytes.toString('base64')})).result
   const root={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
   const original=(await run('render.preview',{assetId:asset.id})).result.data
   for(const [i,[x,y,width,height]] of truth.guards.entries()){
    await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
    await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
   }
   await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
   const packet=await run('reference_vision.packet',root)
   const blind=JSON.parse(readFileSync(join(proposalsDir,id+'-proposal.json')))
   if(rebound==='recorded-replay'){
    const historical=JSON.parse(read('recorded-evidence/'+id+'-packet.json'))
    assert.equal(blind.packetFingerprint,historical.packetFingerprint)
    assert.equal(packet.result.data,read('recorded-evidence/'+id+'-packet.png').toString('base64'))
   }
   const cfg={provider:cap.provider,model:cap.model,destinationHost:cap.destinationHost,confirm:true}
   const base={...root,packetFingerprint:packet.result.packetFingerprint,expectedVersion:packet.version,omitProtected:true,refineContours:blind.refineContours===true}
   next={png:packet.result.data,packetFingerprint:packet.result.packetFingerprint,parts:blind.parts}
   const res=await run('reference_vision.suggest',{...base,...cfg})
   assert.equal(next,null);assert.equal(res.version,packet.version)
   assert.equal((await run('workspace.inspect')).version,packet.version)
   assert.equal((await run('render.preview',{assetId:asset.id})).result.data,original)
   ctx=state[id]={projectId,root,base,original,initial:blind,status:res.result.status}
   if(res.result.validated){
    ctx.reviewFingerprint=res.result.fingerprint
    const data=Buffer.from(res.result.data,'base64')
    writeFileSync(join(output,id+'-suggest-review.png'),data)
    writeFileSync(join(output,id+'-suggest-result.json'),JSON.stringify(Object.fromEntries(Object.entries(res.result).filter(([k])=>k!=='data')),null,2))
    const correction=await run('reference_vision.correction_packet',{...base,parts:blind.parts,fingerprint:ctx.reviewFingerprint})
    assert.equal(correction.version,packet.version)
    const {data:correctPng,...meta}=correction.result
    writeFileSync(join(output,id+'-correction.png'),Buffer.from(correctPng,'base64'))
    writeFileSync(join(output,id+'-correction.json'),JSON.stringify(meta,null,2))
   }else{
    ctx.diagnostic=res.result.diagnostic
    writeFileSync(join(output,id+'-suggest-invalid.json'),JSON.stringify(res.result,null,2))
   }
   report[id]={status:ctx.status,validated:res.result.validated,diagnostic:ctx.diagnostic,sourceUnchanged:true}
  }else{
   const {projectId,root,base,original}=ctx,run=(tool,args={})=>sdk.call(tool,{projectId,...args})
   if(ctx.status!=='ready'){report[id]={status:'initial-invalid',diagnostic:ctx.diagnostic};continue}
   const cfg={provider:cap.provider,model:cap.model,destinationHost:cap.destinationHost,confirm:true}
   const blind=JSON.parse(readFileSync(join(proposalsDir,id+'-correction-bound.json')))
   if(rebound==='recorded-replay'){
    // The original analyst response is preserved byte-for-byte, with original stamps verified.
    // A replay on a fresh synthetic DB substitutes only the current transport envelope stamps.
    const historical=JSON.parse(read('recorded-evidence/'+id+'-correction.json'))
    assert.equal(blind.packetFingerprint,historical.packetFingerprint)
    assert.equal(blind.reviewFingerprint,historical.reviewFingerprint)
   }else{assert.equal(blind.packetFingerprint,base.packetFingerprint);assert.equal(blind.reviewFingerprint,ctx.reviewFingerprint)}
   const packet=await run('reference_vision.correction_packet',{...base,parts:ctx.initial.parts,fingerprint:ctx.reviewFingerprint})
   const originalPacket=JSON.parse(readFileSync(join(output,id+'-correction.json')))
   assert.equal(packet.result.packetFingerprint,originalPacket.packetFingerprint);assert.equal(packet.result.reviewFingerprint,originalPacket.reviewFingerprint)
   assert.equal(packet.result.data,readFileSync(join(output,id+'-correction.png')).toString('base64'))
   if(rebound==='recorded-replay')assert.equal(packet.result.data,read('recorded-evidence/'+id+'-correction.png').toString('base64'))
   next={png:packet.result.data,packetFingerprint:base.packetFingerprint,reviewFingerprint:ctx.reviewFingerprint,parts:blind.parts}
   const revised=await run('reference_vision.revise',{...base,...cfg,parts:ctx.initial.parts,reviewFingerprint:ctx.reviewFingerprint})
   assert.equal(next,null);assert.equal(revised.version,base.expectedVersion)
   assert.equal((await run('workspace.inspect')).version,base.expectedVersion)
   assert.equal((await run('render.preview',{assetId:root.assetId})).result.data,original)
   if(!revised.result.validated){report[id]={status:'revised-invalid',diagnostic:revised.result.diagnostic,sourceUnchanged:true};continue}
   writeFileSync(join(output,id+'-revise-review.png'),Buffer.from(revised.result.data,'base64'))
   writeFileSync(join(output,id+'-revise-result.json'),JSON.stringify(Object.fromEntries(Object.entries(revised.result).filter(([k])=>k!=='data')),null,2))
   const act=await run('reference_vision.apply',{...base,parts:blind.parts,fingerprint:revised.result.fingerprint,approved:true})
   assert.equal(act.version,base.expectedVersion+1)
   assert.equal((await run('render.preview',{assetId:act.result.assetId})).result.data,original)
   assert.equal((await run('render.preview',{assetId:root.assetId})).result.data,original)
   const residual=decode(Buffer.from((await run('render.preview',{assetId:act.result.assetId,layerId:act.result.residualLayerId})).result.data,'base64'))
   for(let i=0;i<56*56;i++)if(truth.owner[i]==='guard')assert.deepEqual(residual.data.subarray(i*4,i*4+4),source.data.subarray(i*4,i*4+4))
   const sheet=decode(Buffer.from(revised.result.data,'base64')),cells=revised.result.layout.cells.filter(c=>c.kind==='part')
   for(const [i,c] of cells.entries()){
    const actual=decode(Buffer.from((await run('render.preview',{assetId:act.result.assetId,layerId:act.result.parts[i].layerId})).result.data,'base64'))
    assert.deepEqual(actual.data,region(sheet,c.x,c.y,c.width,c.height).data)
   }
   await run('history.undo');await assert.rejects(run('asset.inspect',{assetId:act.result.assetId}))
   assert.equal((await run('render.preview',{assetId:root.assetId})).result.data,original)
   report[id]={status:'revised-ready',selected:revised.result.selectedPixels,residual:revised.result.residualPixels,sourceUnchanged:true,guardPreserved:true,compositeExact:true,undo:true,localReviewOnly:false,mockReplay:true}
  }
 }
 if(phase==='initial')writeFileSync(plansFile,JSON.stringify(state,null,2))
 assert.deepEqual(errors,[])
 writeFileSync(join(output,phase+'-transport-report.json'),JSON.stringify({mock:true,calls,report},null,2));console.log(JSON.stringify({mock:true,calls,report},null,2))
}finally{sdk.close();await new Promise(resolve=>server.close(resolve))}
