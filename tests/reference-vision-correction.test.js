import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,decode,get,png,region,set} from '../core/raster.js'
import {testServer} from '../scripts/test-server.js'
const decode64=s=>decode(Buffer.from(s,'base64'),2048)
function start(t,database=':memory:'){
 const e=new Engine(database)
 t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const image=bitmap(32,24)
 for(const [x,y,w,h,rgba] of [[3,4,9,10,[120,78,43,255]],[19,5,9,10,[54,133,151,255]],[12,17,8,4,[89,103,57,255]]])
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)set(image,i,j,rgba)
 set(image,31,23,[156,120,98,128])
 const a=call('image.import',{name:'Three native surfaces',png:png(image).toString('base64')}).result.asset
 const root={assetId:a.id,layerId:a.layers[0].id,mode:'color-family'}
 call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:4,y:5,width:1,height:1})
 call('protected_regions.save',{assetId:a.id,name:'Fixed grain'})
 call('selection.create_mask',{assetId:a.id,mode:'clear'})
 const other=call('layer.create',{assetId:a.id,name:'Overlay'}).result.layerId
 call('draw.stroke',{assetId:a.id,layerId:other,kind:'rectangle',filled:true,color:'#ffffff80',points:[[14,18],[14,18]]})
 const packet=call('reference_vision.packet',root).result
 const parts=[{name:'Wood',materialHint:'wood',geometry:[{shape:'rect',op:'add',x:4,y:4,width:8,height:10}]},
  {name:'Glass',materialHint:'glass',geometry:[{shape:'rect',op:'add',x:19,y:6,width:9,height:9}]}]
 const req={...root,packetFingerprint:packet.packetFingerprint,expectedVersion:packet.reviewedVersion,parts,omitProtected:true,refineContours:true}
 const review=call('reference_vision.review',req).result
 const args={...req,fingerprint:review.fingerprint}
 return {e,call,a,packet,review,args}
}
test('correction packet binds actual reviewed masks and native evidence, reports guard status without a semantic or state change',t=>{
 const {e,call,a,packet,review,args}=start(t)
 const original=call('asset.inspect',{assetId:a.id}).result,version=call('workspace.inspect').version
 const result=call('reference_vision.correction_packet',args).result,sheet=decode64(result.data)
 const previous=decode64(review.data)
 assert.equal(result.fingerprint,review.fingerprint);assert.equal(result.reviewFingerprint,review.fingerprint)
 assert.equal(result.packetFingerprint,packet.packetFingerprint);assert.equal(result.reviewedVersion,version)
 assert.deepEqual(result.parts,review.parts)
 assert.deepEqual(result.proposal,args.parts)
 assert.equal(result.diagnosis.overlapBetweenPartsPixels,0)
 assert.equal(result.diagnosis.guardedPixels,1)
 assert.equal(result.diagnosis.overlappingLayerPixels,1)
 assert.equal(result.diagnosis.otherLayerPixels,1)
 assert.ok(result.diagnosis.uncertainPixels>=1)
 assert.ok(result.diagnosis.unassignedSafePixels>0)
 assert.equal(result.diagnosis.omittedProtectedPixels,1)
 for(const kind of ['source','residual']){
  const c=result.layout.cells.find(x=>x.kind===kind),p=review.layout.cells.find(x=>x.kind===kind)
  assert.deepEqual(region(sheet,c.x,c.y,c.width,c.height).data,region(previous,p.x,p.y,p.width,p.height).data)
 }
 const selected=result.layout.cells.filter(c=>c.kind==='mask')
 for(const [i,c] of selected.entries()){
  const p=review.layout.cells.filter(x=>x.kind==='part')[i]
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
   const alpha=get(previous,p.x+x,p.y+y)[3]
   assert.deepEqual(get(sheet,c.x+x,c.y+y),alpha?[255,255,255,255]:[0,0,0,0])
  }
 }
 const g=result.layout.cells.find(c=>c.kind==='grid'),mark=(x,y)=>get(sheet,g.originX+x*g.scale+Math.floor(g.scale/2),g.originY+y*g.scale+Math.floor(g.scale/2))
 assert.deepEqual(mark(4,5),[242,85,166,255]);assert.deepEqual(mark(14,18),[255,174,71,255])
 assert.deepEqual(mark(31,23),[169,139,255,255]);assert.deepEqual(mark(12,17),[93,228,211,255])
 assert.match(result.prompt,/reviewFingerprint/)
 assert.deepEqual(call('reference_vision.correction_packet',args).result,result)
 assert.deepEqual(call('asset.inspect',{assetId:a.id}).result,original)
 assert.equal(call('workspace.inspect').version,version)
 assert.equal(e.call('reference_vision.correction_packet',{...args,fingerprint:'0'.repeat(64)}).error.code,'CONFLICT')
 assert.equal(e.call('reference_vision.correction_packet',{...args,parts:[{...args.parts[0],materialHint:'unknown'},args.parts[1]]}).error.code,'CONFLICT')
 assert.equal(e.call('reference_vision.correction_packet',{...args,approved:true}).ok,false)
 call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:7,y:7,width:1,height:1})
 assert.equal(e.call('reference_vision.correction_packet',args).error.code,'CONFLICT')
 assert.equal(e.call('reference_vision.correction_packet',{...args,expectedVersion:call('workspace.inspect').version}).error.code,'CONFLICT')
})
test('SDK CLI REST and compact lean MCP expose the same correction packet, exactly one image',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-vision-correction-')),database=join(dir,'vision.sqlite')
 const {call,args}=start(t,database),local=call('reference_vision.correction_packet',args).result
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100}))
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'vision-correction-qa',version:'1'})
 let server
 try{
  assert.deepEqual((await sdk.call('reference_vision.correction_packet',args)).result,local)
  const cli=spawnSync(process.execPath,['cli.js','reference_vision.correction_packet',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:16_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,local)
  server=await testServer(database)
  const response=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'reference_vision.correction_packet',args})})
  assert.equal(response.status,200);assert.deepEqual((await response.json()).result,local)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {expectedVersion,...mcpArgs}=args
  const mcp=await client.callTool({name:'system.invoke',arguments:{expectedVersion,tool:'reference_vision.correction_packet',args:mcpArgs}})
  assert.ok(!mcp.isError,JSON.stringify(mcp.structuredContent))
  const images=mcp.content.filter(c=>c.type==='image')
  assert.deepEqual(images.map(p=>p.data),[local.data]);assert.ok(!('data' in mcp.structuredContent.result))
  assert.deepEqual({...mcp.structuredContent.result,data:images[0].data},local)
 }finally{await client.close();await server?.stop();sdk.close()}
})
