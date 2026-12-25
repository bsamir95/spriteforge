import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {performance} from 'node:perf_hooks'
import {spawnSync} from 'node:child_process'
import {Engine,list,tools} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,set,png} from '../core/raster.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {testServer} from '../scripts/test-server.js'
import {unzipSync} from 'fflate'
const tool='quality.review_style_pack'
const size=x=>Buffer.byteLength(JSON.stringify(x))
const call=(e,tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
const caseRecipe=JSON.parse(readFileSync('scripts/style-dna-pack/pilot-recipe.json'))
const sourceAudit=JSON.parse(readFileSync('sample/style-dna-pack/actor-coverage.json')).audit
test('direct core: exact 87 natural frames vs recorded SDK audit; one native render per frame; project unchanged',()=>{
 const e=new Engine(':memory:')
 try{
  const projectId=call(e,'project.import_file',{data:readFileSync(caseRecipe.source).toString('base64')}).result.id
  const before=e.store.load(projectId),render=e.store.render.bind(e.store)
  let renders=0;e.store.render=(...args)=>{renders++;return render(...args)}
  const items=caseRecipe.entries.filter(x=>x.role!=='character').concat(caseRecipe.entries.filter(x=>x.role==='character').map(({frame,...x})=>({...x,allFrames:true}))).map(x=>({...x,expectedGridStep:1}))
  const started=performance.now(),response=call(e,tool,{projectId,items,detail:'rows'}),elapsed=performance.now()-started,r=response.result
  assert.equal(r.entries.length,87);assert.equal(renders,87)
  assert.deepEqual(r.summary.checks,sourceAudit.summary.checks);assert.deepEqual(r.summary.technicalStatus,sourceAudit.summary.technicalStatus)
  assert.equal(r.summary.assetCount,14);assert.equal(r.summary.nativePixels,sourceAudit.summary.nativePixels)
  assert.equal(r.profile.sha256,sourceAudit.profile.sha256)
  assert.equal(r.reviewedVersion,before.row.version)
  const key=x=>x.assetId+':'+x.frame
  const records=new Map(sourceAudit.entries.map(x=>[key(x),x]))
  for(const row of r.entries){
   const prior=records.get(key(row));assert.ok(prior)
   for(const k of ['native','palette','alpha','declaredScale','visibleBounds','grid','declarations','checks','technicalStatus'])assert.deepEqual(row[k],prior[k],key(row)+' '+k)
   assert.equal(row.rgbaSha256,prior.contract.sha256.rgba)
   assert.equal(row.contract.status,'raster-metadata-validated')
   assert.equal(row.contract.sha256.png,undefined)
   for(const k of ['pivot','bounds','collision','paletteTruncated'])assert.deepEqual(row.contract[k],prior.contract[k])
  }
  assert.ok(r.coverage.some(v=>v.totalFrames===74&&v.coverage==='all'&&v.frames.length===74))
  const startSummary=performance.now(),summary=call(e,tool,{projectId,items}).result,summaryMs=performance.now()-startSummary
  assert.equal(renders,174);assert.deepEqual(summary.summary,r.summary);assert.deepEqual(summary.coverage,r.coverage)
  assert.equal(summary.entries,undefined);assert.equal(summary.entriesOmitted,87);assert.ok(size(summary)<size(r)/10)
  assert.ok(summary.examples.length<=6);assert.ok(summary.examples.every(ex=>Array.isArray(ex.unknownChecks)));assert.equal(summary.policy.artisticScore,null);assert.equal(summary.policy.reward,null)
  assert.deepEqual(e.store.load(projectId),before)
  console.log(JSON.stringify({naturalFrames:87,rowsMs:Math.round(elapsed),summaryMs:Math.round(summaryMs),rowsBytes:size(r),summaryBytes:size(summary),nativeRendersPerAudit:87}))
 }finally{e.store.db.close()}
})
test('shared tool parity: real SDK/CLI/REST/compact lean MCP rows and summary; discovery, unchanged revision and legacy export bytes',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-style-pack-runtime-')),database=join(dir,'test.sqlite'),e=new Engine(database),sdk=studio({database}),env={...process.env,SPRITEFORGE_DB:database}
 let server,client
 t.after(async()=>{await client?.close();await server?.stop();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})})
 const im=bitmap(16,16)
 for(let y=3;y<11;y++)for(let x=3;x<9;x++)set(im,x,y,[52,42,50,255])
 set(im,0,14,[52,42,50,127])
 const assetId=call(e,'image.import',{name:'Opaque-range shadow control',png:png(im).toString('base64')}).result.assetId
 const a=call(e,'asset.inspect',{assetId}).result.asset
 call(e,'timeline.frame',{assetId,index:0,action:'duplicate'})
 call(e,'timeline.frame',{assetId,index:1,action:'duplicate'})
 call(e,'draw.stroke',{assetId,layerId:a.layers[0].id,frame:1,points:[[4,5]],color:'#ff00ff'})
 call(e,'style.update',{patch:{locked:true,palette:['#342a32'],tileSize:16}})
 const version=call(e,'workspace.inspect').version,original=e.store.load('woodland')
 const exported=call(e,'export.reusable_asset',{assetId,frame:1}).result
 const args={items:[{assetId,role:'character',frames:[0,1],physicalBoundsCells:{width:[.375,.375],height:[.5,.5]},requireBinaryAlpha:true,sourcePerspective:'Side view'}],expectedVersion:version}
 const expected=call(e,tool,{...args,detail:'rows'}).result
 assert.equal(expected.entries[0].checks.physicalBounds,'match')
 assert.equal(expected.entries[0].checks.alpha,'mismatch')
 assert.equal(expected.entries[1].checks.palette,'mismatch')
 assert.equal(expected.coverage[0].coverage,'sampled')
 assert.equal(expected.entries[1].rgbaSha256,exported.metadata.sha256.rgba)
 assert.deepEqual((await sdk.call(tool,{...args,detail:'rows'})).result,expected)
 server=await testServer(database)
 client=new Client({name:'style-pack-runtime-qa',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 assert.ok(!(await client.listTools()).tools.some(x=>x.name===tool))
 const found=await client.callTool({name:'system.search',arguments:{query:'style pack audit'}})
 assert.equal(found.structuredContent.result.tools[0].name,tool)
 const cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify({...args,detail:'rows'})],{env,encoding:'utf8',maxBuffer:8_000_000})
 assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
 const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool,args:{...args,detail:'rows'}})})
 assert.equal(http.status,200);assert.deepEqual((await http.json()).result,expected)
 const {expectedVersion,...rest}=args
 const m=await client.callTool({name:'system.invoke',arguments:{tool,args:{...rest,detail:'rows'},expectedVersion}})
 assert.ok(!m.isError,JSON.stringify(m.structuredContent));assert.deepEqual(m.structuredContent.result,expected)
 assert.ok(m.content.every(c=>c.type==='text'));const text=JSON.parse(m.content.find(c=>c.type==='text').text);assert.equal(text.result.summary.frameCount,2)
 const summary=call(e,tool,args).result
 const m2=await client.callTool({name:'system.invoke',arguments:{tool,args:rest,expectedVersion}})
 assert.deepEqual(m2.structuredContent.result,summary)
 const again=call(e,'export.reusable_asset',{assetId,frame:1}).result
 assert.deepEqual(again.metadata,exported.metadata)
 // ZIP containers carry existing time-dependent entry timestamps. The actual
 // uncompressed PNG and JSON bytes (not ZIP timestamps) must remain exact.
 assert.deepEqual(unzipSync(Buffer.from(again.data,'base64')),unzipSync(Buffer.from(exported.data,'base64')))

 assert.deepEqual(e.store.load('woodland'),original)
 assert.equal(tools.get(tool).effect,'read');assert.equal(list().find(x=>x.name===tool).annotations.readOnlyHint,true)
})
test('bounds, explicit frames, stale revision, empty and hidden composite fail closed',()=>{
 const e=new Engine(':memory:')
 try{
  const assetId=call(e,'asset.create',{name:'Empty',width:8,height:8}).result.assetId
  const valid={assetId,role:'test'}
  const inspect=call(e,tool,{items:[valid],detail:'rows'}).result
  assert.equal(inspect.entries[0].contract.status,'unavailable');assert.equal(inspect.entries[0].technicalStatus,'mismatch')
  for(const items of [[valid,valid],[{...valid,frame:1}],[{...valid,frame:0,allFrames:true}],[{...valid,frames:[0,0]}],[{...valid,frame:null}],[{...valid,physicalBoundsCells:{width:[2,1],height:[0,1]}}]]){
   assert.equal(e.call(tool,{items}).ok,false)
  }
  // 101 expanded frames must not be silently truncated, and a legal full 100 is allowed.
  for(let n=0;n<100;n+=25)call(e,'workflow.batch',{steps:Array.from({length:25},()=>({tool:'timeline.frame',args:{assetId,index:0,action:'duplicate'}}))})
  assert.equal(e.call(tool,{items:[{...valid,allFrames:true}]}).ok,false)
  const hundred=call(e,tool,{items:[{...valid,frames:Array.from({length:100},(_,i)=>i)}]}).result
  assert.equal(hundred.summary.frameCount,100);assert.equal(hundred.coverage[0].coverage,'sampled')
  const big=call(e,'asset.create',{name:'Budget control',width:2048,height:2048}).result.assetId
  for(let i=0;i<4;i++)call(e,'timeline.frame',{assetId:big,index:0,action:'duplicate'})
  const originalRender=e.store.render.bind(e.store);let attemptedRenders=0
  e.store.render=(...args)=>{attemptedRenders++;return originalRender(...args)}
  assert.match(e.call(tool,{items:[{assetId:big,role:'budget',allFrames:true}]}).error.message,/16 megapixels/)
  assert.equal(attemptedRenders,0)
  e.store.render=originalRender
  const version=call(e,'workspace.inspect').version
  assert.equal(e.call(tool,{items:[valid],expectedVersion:version-1}).error.code,'CONFLICT')
  const im=bitmap(8,8);set(im,3,3,[52,42,50,255]);const hidden=call(e,'image.import',{name:'hidden-only',png:png(im).toString('base64')}).result.asset
  call(e,'layer.update',{assetId:hidden.id,layerId:hidden.layers[0].id,patch:{visible:false}})
  const r=call(e,tool,{items:[{assetId:hidden.id,role:'hidden'}],detail:'rows'}).result.entries[0]
  assert.equal(r.native.visiblePixels,0);assert.equal(r.checks.palette,'unknown')
 }finally{e.store.db.close()}
})
