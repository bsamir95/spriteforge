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
import {bitmap,decode,png,set} from '../core/raster.js'
import {fixture,coords} from '../scripts/reference-matte-i-fixture.mjs'
const t=(e,tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
const index=([x,y])=>y*32+x,p64=im=>png(im).toString('base64')
function setup(e){
 const im=fixture(),data=p64(im),sourceAssetId=t(e,'image.import',{name:'Native shrub with mixed alpha',png:data}).result.assetId
 const patch={pivot:[.5,.9],anchor:[.5,.875],collision:{x:13,y:24,width:6,height:5},pixelScale:1,tileSize:32}
 t(e,'asset.update',{assetId:sourceAssetId,patch})
 const select=([x,y])=>t(e,'selection.create_mask',{assetId:sourceAssetId,mode:'rectangle',x,y,width:1,height:1})
 for(const [k,p]of [...coords.highlight,coords.hole].entries()){select(p);t(e,'protected_regions.save',{assetId:sourceAssetId,name:'Preserve deliberate '+k})}
 const roi=t(e,'selection.create_mask',{assetId:sourceAssetId,mode:'rectangle',x:5,y:4,width:23,height:20})
 const args={data,sourceAssetId,expectedVersion:roi.version,protectedIndices:[index(coords.temporary),index(coords.highlight[0])]}
 return {im,args,sourceAssetId,patch}
}
test('current mixed-alpha asset safely uses saved and temporary named protection and preserves exact selection, metadata and surviving RGBA',()=>{
 const e=new Engine(':memory:');try{
  const {im,args,sourceAssetId,patch}=setup(e),before=e.store.load('woodland').p.assets[sourceAssetId]
  const d=t(e,'pixel_refinement.diagnostic_inspect',args)
  assert.equal(d.result.counts.partialAlpha.total,13);assert.equal(d.result.savedProtectedPixels,4);assert.equal(d.result.savedProtectedRegions,4)
  assert.equal(d.result.counts.protected.total,5);assert.equal(d.result.selectionPreserved,true);assert.equal(d.result.counts.partialAlpha.editable,9)
  for(const p of coords.highlight)assert.ok(!d.result.candidateIndices.partialAlpha.includes(index(p)))
  assert.ok(!d.result.candidateIndices.partialAlpha.includes(index(coords.temporary)))
  const request={...args,action:'remove-partial',indices:coords.matte.slice(0,-1).map(index)}
  for(const forbidden of [coords.highlight[0],coords.temporary,coords.hole])assert.equal(e.call('pixel_refinement.diagnostic_preview',{...request,indices:[...request.indices,index(forbidden)]}).ok,false)
  const p=t(e,'pixel_refinement.diagnostic_preview',request)
  assert.equal(p.result.protectedPixels,5);assert.equal(p.result.changedPixels,7)
  const expected=Buffer.from(im.data);for(const i of request.indices)expected.fill(0,i*4,i*4+4)
  assert.deepEqual(decode(Buffer.from(p.result.data,'base64')).data,expected)
  for(const pos of [...coords.highlight,...coords.ambiguous,coords.temporary,coords.hole]){
   const i=index(pos);assert.deepEqual(expected.subarray(i*4,i*4+4),im.data.subarray(i*4,i*4+4))
  }
  assert.equal(e.call('pixel_refinement.diagnostic_create_copy',{...request,protectedIndices:[],fingerprint:p.result.fingerprint}).ok,false)
  const save=t(e,'pixel_refinement.diagnostic_create_copy',{...request,fingerprint:p.result.fingerprint})
  assert.equal(save.version,d.version+1)
  const copy=e.store.load('woodland').p.assets[save.result.assetId]
  for(const [key,val]of Object.entries(patch))assert.deepEqual(copy[key],val)
  assert.deepEqual(copy.protectedRegions,before.protectedRegions);assert.equal(copy.selection,before.selection)
  assert.deepEqual(e.store.pixels(copy,copy.layers[0].pixels).data,expected);assert.deepEqual(e.store.load('woodland').p.assets[sourceAssetId],before)
  const file=t(e,'project.export_file').result.data,projectId=t(e,'project.import_file',{data:file}).result.id,opened=e.store.load(projectId).p.assets[copy.id]
  assert.deepEqual(opened.protectedRegions,copy.protectedRegions);assert.equal(opened.selection,copy.selection)
  assert.deepEqual(e.store.pixels(opened,opened.layers[0].pixels).data,expected)
  t(e,'history.undo');assert.equal(e.call('asset.inspect',{assetId:copy.id}).ok,false)
  assert.deepEqual(e.store.load('woodland').p.assets[sourceAssetId],before)
  t(e,'history.redo')
  assert.deepEqual(e.store.load('woodland').p.assets[copy.id].protectedRegions,before.protectedRegions)
 }finally{e.store.db.close()}
})
test('guard-only and active selection revision changes invalidate review; no auto removal of unreviewed partial pixels',()=>{
 const e=new Engine(':memory:');try{
  const {args,sourceAssetId}=setup(e),r={...args,action:'remove-partial',indices:[index(coords.matte[0])]},p=t(e,'pixel_refinement.diagnostic_preview',r)
  const selection=t(e,'selection.create_mask',{assetId:sourceAssetId,mode:'rectangle',x:7,y:7,width:1,height:1})
  assert.equal(e.call('pixel_refinement.diagnostic_create_copy',{...r,expectedVersion:selection.version,fingerprint:p.result.fingerprint}).error.code,'CONFLICT')
  const v=t(e,'protected_regions.save',{assetId:sourceAssetId,name:'Now keep fringe mark'})
  assert.equal(e.call('pixel_refinement.diagnostic_preview',{...r,expectedVersion:v.version}).ok,false)
  const fresh=t(e,'pixel_refinement.diagnostic_inspect',{...args,expectedVersion:v.version})
  assert.equal(fresh.result.savedProtectedPixels,5);assert.ok(!fresh.result.candidateIndices.partialAlpha.includes(index(coords.matte[0])))
 }finally{e.store.db.close()}
})
test('large saved named region stays protected beyond manual index cap and palette locking does not recolor',()=>{
 const e=new Engine(':memory:');try{
  const im=bitmap(96,96);set(im,3,3,[200,100,70,70]);set(im,92,92,[150,160,65,70]);set(im,85,85,[120,100,80,255])
  const data=p64(im),sourceAssetId=t(e,'image.import',{name:'Large protected matte',png:data}).result.assetId
  t(e,'style.update',{patch:{locked:true,palette:['#111111','#222222']}})
  t(e,'selection.create_mask',{assetId:sourceAssetId,mode:'rectangle',x:0,y:0,width:80,height:80})
  const guard=t(e,'protected_regions.save',{assetId:sourceAssetId,name:'Large region'})
  const req={data,sourceAssetId,expectedVersion:guard.version,protectedIndices:[3*96+3],action:'remove-partial',indices:[92*96+92]}
  const d=t(e,'pixel_refinement.diagnostic_inspect',{data,sourceAssetId,candidateLimit:16})
  assert.equal(d.result.savedProtectedPixels,6400);assert.equal(d.result.counts.protected.total,6400);assert.deepEqual(d.result.candidateIndices.partialAlpha,[92*96+92])
  assert.equal(e.call('pixel_refinement.diagnostic_preview',{...req,indices:[3*96+3]}).ok,false)
  const p=t(e,'pixel_refinement.diagnostic_preview',req);assert.equal(p.result.paletteLocked,true);assert.equal(p.result.protectedPixels,6400);assert.equal(p.result.outsideProjectPalettePixels,2)
  const expected=Buffer.from(im.data);expected.fill(0,(92*96+92)*4,(92*96+92)*4+4)
  assert.deepEqual(decode(Buffer.from(p.result.data,'base64')).data,expected)
  const save=t(e,'pixel_refinement.diagnostic_create_copy',{...req,fingerprint:p.result.fingerprint})
  assert.equal(t(e,'protected_regions.list',{assetId:save.result.assetId}).result.regions[0].pixels,6400)
  assert.equal(t(e,'style.get').result.style.locked,true);assert.deepEqual(t(e,'style.get').result.style.palette,['#111111','#222222'])
 }finally{e.store.db.close()}
})
test('named-protected cleanup preview actual SDK CLI compact lean MCP exact PNG and metadata',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-matte-i-')),db=join(dir,'db.sqlite'),e=new Engine(db),sdk=studio({database:db}),client=new Client({name:'matte-protection-i',version:'1'})
 try{
  const {args}=setup(e),r={...args,action:'remove-partial',indices:[index(coords.matte[0])]},expected=t(e,'pixel_refinement.diagnostic_preview',r).result
  assert.deepEqual((await sdk.call('pixel_refinement.diagnostic_preview',r)).result,expected)
  const env={...process.env,SPRITEFORGE_DB:db},cli=spawnSync(process.execPath,['cli.js','pixel_refinement.diagnostic_preview',JSON.stringify(r)],{env,encoding:'utf8',maxBuffer:16_000_000})
  assert.equal(cli.status,0,cli.stderr);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {expectedVersion,...payload}=r,remote=await client.callTool({name:'system.invoke',arguments:{tool:'pixel_refinement.diagnostic_preview',args:payload,expectedVersion}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent?.error));const images=remote.content.filter(c=>c.type==='image')
  assert.deepEqual(images.map(i=>i.data),[expected.data]);assert.deepEqual({...remote.structuredContent.result,data:images[0].data},expected)
 }finally{await client.close();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
