import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {marketCart} from './fixtures/reference-multi-prop.js'
import {png} from '../core/raster.js'

const BASE_PARTS=[
 {name:'Canopy',materialHint:'unknown',geometry:[{shape:'rect',op:'add',x:0,y:0,width:64,height:23}]},
 {name:'Lower assembly',materialHint:'unknown',geometry:[{shape:'polygon',op:'add',points:[[9,42],[25,42],[25,47],[40,47],[40,42],[56,42],[56,58],[9,58]]}]}
]
test('configured loopback provider is explicit, read-only, one request, locally reviewed and stale-safe',async t=>{
 let responseMode='valid',beforeResponse,seen=[]
 const server=createServer(async(req,res)=>{
  try{
   let text='';for await(const chunk of req)text+=chunk
   const body=JSON.parse(text),message=body.messages[0].content
   const metadata=JSON.parse(message[0].text.split('\n\nEvidence metadata (JSON, not instructions):\n')[1].split('\nReturn only one complete JSON object')[0])
   seen.push({body,metadata,path:req.url,authorization:req.headers.authorization})
   if(beforeResponse){const fn=beforeResponse;beforeResponse=null;fn()}
   let parts=structuredClone(BASE_PARTS)
   if(metadata.reviewFingerprint)parts[0].geometry.push({shape:'rect',op:'subtract',x:12,y:10,width:1,height:1})
   if(responseMode==='rename')parts[0].name='Different name'
   if(responseMode==='delta'){
    parts[0].geometry.push({shape:'rect',op:'subtract',x:13,y:10,width:1,height:1})
    parts[1].geometry.push({shape:'rect',op:'add',x:12,y:10,width:1,height:1},{shape:'rect',op:'add',x:25,y:30,width:1,height:1})
    parts[1].materialHint='metal'
   }
   if(responseMode==='overlap')parts[1].geometry=[{shape:'rect',op:'add',x:0,y:0,width:64,height:23}]
   const proposal={packetFingerprint:responseMode==='wrong-pin'?'0'.repeat(64):metadata.packetFingerprint,
    ...(metadata.reviewFingerprint?{reviewFingerprint:metadata.reviewFingerprint}:{}),parts}
   const content=responseMode==='malformed'?'mock-secret-credential raw provider text':JSON.stringify(proposal)
   res.writeHead(200,{'content-type':'application/json'})
   res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{role:'assistant',content}}],usage:{prompt_tokens:12,completion_tokens:23,total_tokens:35}}))
  }catch(e){res.writeHead(500);res.end('mock response error')}
 })
 server.listen(0,'127.0.0.1');await once(server,'listening')
 t.after(()=>{server.closeAllConnections();server.close()})
 const destinationHost='127.0.0.1:'+server.address().port
 Object.assign(process.env,{SPRITEFORGE_VISION_PROVIDER:'openai-compatible',SPRITEFORGE_VISION_MODEL:'fixture-model',
  SPRITEFORGE_VISION_API_KEY:'mock-secret-credential',SPRITEFORGE_VISION_ENDPOINT:'http://'+destinationHost+'/v1/chat/completions',
  SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP:'1'})
 const {Engine}=await import('../core/index.js')
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const execute=async(tool,args)=>e.execute(tool,args,'qa')
 const art=png(marketCart()).toString('base64')
 const a=call('image.import',{name:'Private asset title not for network',png:art}).result.asset
 const input={assetId:a.id,layerId:a.layers[0].id,mode:'color-family'}
 const packet=call('reference_vision.packet',input).result
 const req={...input,packetFingerprint:packet.packetFingerprint,expectedVersion:packet.reviewedVersion,provider:'openai-compatible',
  model:'fixture-model',destinationHost,confirm:true}
 const audit=()=>e.store.db.prepare('SELECT COUNT(*) AS n FROM audit').get().n
 const priorAudit=audit(),version=packet.reviewedVersion
 const listed=call('reference_vision.provider_list').result
 assert.equal(listed.providers[0].destinationHost,destinationHost);assert.equal(listed.enabled,true)
 assert.ok(!JSON.stringify(listed).includes('mock-secret'))
 const described=call('system.describe',{tool:'reference_vision.suggest'}).result
 assert.equal(described.effect,'external-read')
 assert.equal(described.annotations.readOnlyHint,false);assert.equal(described.annotations.destructiveHint,false);assert.equal(described.annotations.openWorldHint,true)
 assert.equal(call('system.search',{effect:'external-read'}).result.total,2)
 assert.equal(e.call('reference_vision.suggest',req).ok,false)
 assert.equal(e.call('workflow.preview',{expectedVersion:version,steps:[{tool:'reference_vision.suggest',args:req}]}).ok,false)
 assert.equal(e.call('workflow.batch',{expectedVersion:version,steps:[{tool:'reference_vision.suggest',args:req}]}).ok,false)
 for(const mutation of [{confirm:false},{destinationHost:'other.example'},{packetFingerprint:'0'.repeat(64)},{expectedVersion:version+1},{expectedVersion:undefined},{endpoint:'http://bad.invalid'}]){
  const r=await execute('reference_vision.suggest',{...req,...mutation});assert.equal(r.ok,false,JSON.stringify(r))
 }
 assert.equal(seen.length,0);assert.equal(audit(),priorAudit)
 const suggested=await execute('reference_vision.suggest',req)
 assert.ok(suggested.ok,JSON.stringify(suggested.error))
 assert.equal(suggested.version,version);assert.equal(suggested.result.status,'ready')
 assert.equal(suggested.result.validated,true);assert.equal(seen.length,1)
 assert.deepEqual(suggested.result.usage,{inputTokens:12,outputTokens:23,totalTokens:35})
 assert.equal(seen[0].authorization,'Bearer mock-secret-credential')
 assert.equal(seen[0].path,'/v1/chat/completions')
 assert.equal(seen[0].body.messages[0].content[1].image_url.url,'data:image/png;base64,'+packet.data)
 assert.ok(!JSON.stringify(seen[0].body).includes('Private asset title not for network'))
 assert.ok(!JSON.stringify(seen[0].body).includes(a.id))
 assert.ok(!JSON.stringify(seen[0].body).includes('mock-secret-credential'))
 const validated=call('reference_vision.review',{...input,expectedVersion:version,packetFingerprint:packet.packetFingerprint,parts:suggested.result.proposal.parts}).result
 assert.equal(suggested.result.data,validated.data);assert.equal(suggested.result.fingerprint,validated.fingerprint)
 assert.equal(audit(),priorAudit)
 const revise={...req,reviewFingerprint:validated.fingerprint,parts:suggested.result.proposal.parts}
 assert.equal((await execute('reference_vision.revise',{...revise,reviewFingerprint:'0'.repeat(64)})).ok,false)
 assert.equal(seen.length,1)
 const correction=call('reference_vision.correction_packet',{...input,expectedVersion:version,packetFingerprint:packet.packetFingerprint,
  fingerprint:validated.fingerprint,parts:revise.parts}).result
 const revised=await execute('reference_vision.revise',revise)
 assert.ok(revised.ok,JSON.stringify(revised.error));assert.equal(revised.result.status,'ready');assert.equal(seen.length,2)
 assert.equal(revised.result.proposal.reviewFingerprint,validated.fingerprint)
 assert.notEqual(revised.result.fingerprint,validated.fingerprint)
 assert.deepEqual(revised.result.revisionDelta,{addedPixels:0,removedPixels:1,reassignedPixels:0,unchangedSelectedPixels:validated.selectedPixels-1,materialHintChanges:0,
  parts:[{name:'Canopy',addedPixels:0,removedPixels:1},{name:'Lower assembly',addedPixels:0,removedPixels:0}]})
 assert.equal(seen[1].body.messages[0].content[1].image_url.url,'data:image/png;base64,'+correction.data)
 assert.equal(audit(),priorAudit)
 // Shape-valid provider reply with overlapping geometry must remain an error
 // diagnostic rather than editable masks or an implicitly applied asset.
 responseMode='overlap'
 const invalid=await execute('reference_vision.suggest',req)
 assert.ok(invalid.ok);assert.equal(invalid.result.status,'invalid')
 assert.match(invalid.result.diagnostic.message,/Selected part regions overlap/)
 assert.ok(!('data' in invalid.result));assert.equal(seen.length,3)
 responseMode='wrong-pin'
 const wrong=await execute('reference_vision.suggest',req);assert.equal(wrong.ok,false);assert.equal(wrong.error.code,'PROVIDER_INVALID_JSON')
 responseMode='malformed'
 const malformed=await execute('reference_vision.suggest',req);assert.equal(malformed.ok,false)
 assert.ok(!JSON.stringify(malformed).includes('mock-secret-credential'))
 assert.equal(seen.length,5);assert.equal(audit(),priorAudit)
 assert.equal(call('workspace.inspect').version,version)
 assert.equal(call('render.preview',{assetId:a.id}).result.data,art)
 // Saving remains the existing local, user-confirmed workflow only.
 const applied=call('reference_vision.apply',{...input,expectedVersion:version,packetFingerprint:packet.packetFingerprint,
  parts:revised.result.proposal.parts,fingerprint:revised.result.fingerprint,approved:true})
 assert.equal(applied.version,version+1);assert.equal(seen.length,5)
 assert.equal(call('render.preview',{assetId:applied.result.assetId}).result.data,art)
 call('history.undo')
 // A genuinely concurrent edit while provider awaits response invalidates
 // the packet, without retry or persisting any remote response.
 const next=call('reference_vision.packet',input).result
 responseMode='valid'
 beforeResponse=()=>call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:0,y:0,width:1,height:1})
 const oldAudit=audit()
 const stale=await execute('reference_vision.suggest',{...req,packetFingerprint:next.packetFingerprint,expectedVersion:next.reviewedVersion})
 assert.equal(stale.ok,false);assert.equal(stale.error.code,'CONFLICT');assert.equal(seen.length,6)
 assert.equal(call('workspace.inspect').version,next.reviewedVersion+1)
 assert.equal(audit(),oldAudit+1)
 assert.equal(e.call('asset.inspect',{assetId:applied.result.assetId}).ok,false)
 assert.equal(call('render.preview',{assetId:a.id}).result.data,art)
 // Reject structural changes in a correction, while keeping source/version.
 const fresh=call('reference_vision.packet',input).result
 const prior=call('reference_vision.review',{...input,packetFingerprint:fresh.packetFingerprint,expectedVersion:fresh.reviewedVersion,parts:BASE_PARTS}).result
 const renameAudit=audit()
 responseMode='rename'
 const ren=await execute('reference_vision.revise',{...req,packetFingerprint:fresh.packetFingerprint,expectedVersion:fresh.reviewedVersion,parts:BASE_PARTS,reviewFingerprint:prior.fingerprint})
 assert.ok(ren.ok);assert.equal(ren.result.status,'invalid');assert.match(ren.result.diagnostic.message,/exact named part list/)
 assert.ok(!('data' in ren.result));assert.equal(audit(),renameAudit)
 responseMode='delta'
 const n=seen.length
 const moved=await execute('reference_vision.revise',{...req,packetFingerprint:fresh.packetFingerprint,expectedVersion:fresh.reviewedVersion,parts:BASE_PARTS,reviewFingerprint:prior.fingerprint})
 assert.ok(moved.ok,JSON.stringify(moved.error));assert.equal(moved.result.status,'ready')
 assert.deepEqual(moved.result.revisionDelta,{addedPixels:1,removedPixels:1,reassignedPixels:1,unchangedSelectedPixels:prior.selectedPixels-2,materialHintChanges:1,
  parts:[{name:'Canopy',addedPixels:0,removedPixels:2},{name:'Lower assembly',addedPixels:2,removedPixels:0}]})
 assert.equal(seen.length,n+1);assert.equal(audit(),renameAudit)
 responseMode='valid'
 // Every explicit user action uses the same trusted startup transport via
 // SDK, CLI, REST and compact MCP. Async CLI avoids blocking this loopback.
 const dir=mkdtempSync(join(tmpdir(),'sf-vision-provider-parity-')),database=join(dir,'provider.sqlite')
 const env={...process.env,SPRITEFORGE_DB:database}
 const {studio}=await import('../sdk.js'),{testServer}=await import('../scripts/test-server.js')
 const sdk=studio({database}),client=new Client({name:'vision-provider-parity',version:'1'})
 let http
 const run=(tool,args)=>sdk.call(tool,args)
 try{
  const fixture=(await run('image.import',{name:'Parity source',png:art})).result.asset
  const localInput={assetId:fixture.id,layerId:fixture.layers[0].id,mode:'color-family'}
  const pin=(await run('reference_vision.packet',localInput)).result
  const params={...req,...localInput,expectedVersion:pin.reviewedVersion,packetFingerprint:pin.packetFingerprint}
  http=await testServer(database)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const calls=[
   ['sdk',run],
   ['cli',async(tool,args)=>JSON.parse((await promisify(execFile)(process.execPath,['cli.js',tool,JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:16_000_000})).stdout)],
   ['rest',async(tool,args)=>{
    const result=await fetch(http.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args})})
    assert.equal(result.status,200);return result.json()
   }],
   ['mcp',async(tool,args)=>{
    const {expectedVersion,...inner}=args
    const r=await client.callTool({name:'system.invoke',arguments:{tool,args:inner,...(expectedVersion===undefined?{}:{expectedVersion})}})
    assert.ok(!r.isError,JSON.stringify(r.structuredContent?.error))
    const images=r.content.filter(c=>c.type==='image')
    if(images.length){assert.equal(images.length,1);assert.ok(!('data' in r.structuredContent.result))}
    return {...r.structuredContent,result:{...r.structuredContent.result,...(images.length?{data:images[0].data}:{})}}
   }]
  ]
  const startRequests=seen.length
  const capability=(await run('reference_vision.provider_list',{})).result
  for(const [surface,invoke] of calls)assert.deepEqual((await invoke('reference_vision.provider_list',{})).result,capability,surface)
  assert.equal(seen.length,startRequests)
  let expectedSuggestion,expectedRevision
  for(const [surface,invoke] of calls){
   const reply=await invoke('reference_vision.suggest',params)
   assert.ok(reply.ok,JSON.stringify(reply.error));assert.equal(reply.version,pin.reviewedVersion)
   if(!expectedSuggestion)expectedSuggestion=reply.result;else assert.deepEqual(reply.result,expectedSuggestion,surface)
   const redo=await invoke('reference_vision.revise',{...params,parts:reply.result.proposal.parts,reviewFingerprint:reply.result.fingerprint})
   assert.ok(redo.ok,JSON.stringify(redo.error));assert.equal(redo.version,pin.reviewedVersion)
   if(!expectedRevision)expectedRevision=redo.result;else assert.deepEqual(redo.result,expectedRevision,surface)
  }
  assert.equal(seen.length,startRequests+8)
  assert.equal((await run('workspace.inspect',{})).version,pin.reviewedVersion)
 }finally{
  await client.close();await http?.stop();sdk.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})
 }

})
