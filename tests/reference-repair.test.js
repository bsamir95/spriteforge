import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,set,png,decode} from '../core/raster.js'
const de=s=>decode(Buffer.from(s,'base64'))
const b64=b=>png(b).toString('base64')
function fixture(e){
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const image=(name,b)=>call('image.import',{name,png:b64(b)}).result.asset
 return {call,image}
}
test('actual paired window donor restores controlled native missing pixels; wrong mirror/offset abstain; new copy and undo/reopen exact',()=>{
 const e=new Engine(':memory:')
 try{
  const {call,image}=fixture(e),raw=decode(readFileSync(new URL('../sample/asset-production-pro/pilot13-buildings/windows-paired.png',import.meta.url)))
  const original=image('Authored paired windows',raw),damaged=call('asset.duplicate',{assetId:original.id}).result.asset
  const layer=damaged.layers[0].id
  call('draw.pixel_runs',{assetId:damaged.id,layerId:layer,runs:Array.from({length:10},(_,i)=>({x:82,y:67+i,length:9,color:null}))})
  call('selection.create_mask',{assetId:damaged.id,mode:'rectangle',x:82,y:67,width:9,height:10})
  const before=call('render.preview',{assetId:damaged.id}).result.data,sourceInspect=call('asset.inspect',{assetId:damaged.id}).result
  const req={assetId:damaged.id,layerId:layer,donorAssetId:damaged.id,donorLayerId:layer,sourceRect:{x:24,y:62,width:18,height:23},destination:{x:77,y:62},expectedVersion:call('workspace.inspect').version}
  const preview=call('reference_repair.preview',req),r=preview.result
  assert.equal(r.status,'ready');assert.equal(r.counts.addedPixels,90);assert.equal(r.counts.opaqueContextMatches,324)
  assert.equal(r.counts.contextMismatches,0);assert.ok(r.counts.contextColors>=2)
  assert.equal(r.before,before);assert.equal(r.data,call('render.preview',{assetId:original.id}).result.data)
  const mask=de(r.changedMask);assert.equal(mask.data.filter((p,i)=>i%4===3&&p).length,90)
  for(const patch of [{transform:'flipX'},{destination:{x:78,y:62}}]){
   const bad=call('reference_repair.preview',{...req,...patch}).result
   assert.equal(bad.status,'abstain');assert.equal(bad.reason,'context-mismatch');assert.equal(bad.data,before);assert.equal(bad.counts.addedPixels,0)
  }
  assert.equal(e.call('reference_repair.apply',{...req,fingerprint:r.fingerprint}).ok,false)
  const copy=call('reference_repair.apply',{...req,fingerprint:r.fingerprint,approved:true})
  assert.equal(copy.version,preview.version+1);assert.equal(call('render.preview',{assetId:copy.result.assetId}).result.data,r.data)
  assert.deepEqual(call('asset.inspect',{assetId:damaged.id}).result,sourceInspect)
  assert.equal(call('render.preview',{assetId:damaged.id}).result.data,before)
  assert.equal(e.call('reference_repair.apply',{...req,fingerprint:r.fingerprint,approved:true}).error.code,'CONFLICT')
  const portable=call('project.export_file'),opened=call('project.import_file',{data:portable.result.data})
  assert.equal(call('render.preview',{projectId:opened.result.projectId,assetId:copy.result.assetId}).result.data,r.data)
  call('history.undo');assert.equal(e.call('asset.inspect',{assetId:copy.result.assetId}).ok,false)
  assert.deepEqual(call('asset.inspect',{assetId:damaged.id}).result,sourceInspect)
 }finally{e.store.db.close()}
})
function mirroredFixture(e){
 const {call,image}=fixture(e),donor=bitmap(24,12),target=bitmap(24,12),red=[160,90,70,255],blue=[60,110,170,255]
 for(let y=1;y<8;y++)for(let x=2;x<9;x++){
  const c=(x+2*y)%3===0?red:blue;set(donor,x,y,c);if(!(x>=4&&x<=5&&y>=3&&y<=4))set(target,19-(x-2),y,c)
 }
 const d=image('Donor',donor),a=image('Mirrored damaged target',target)
 call('asset.update',{assetId:a.id,patch:{references:['oak']}})
 call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:16,y:3,width:2,height:2})
 const args={assetId:a.id,layerId:a.layers[0].id,donorAssetId:d.id,donorLayerId:d.layers[0].id,
  sourceRect:{x:2,y:1,width:7,height:7},destination:{x:13,y:1},transform:'flipX',expectedVersion:call('workspace.inspect').version}
 return {call,args,a,d,donor,target}
}
test('cross-asset mirror only restores opaque mapped selected pixels with exact context and transport parity',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-repair-')),database=join(dir,'parity.sqlite'),e=new Engine(database),sdk=studio({database}),client=new Client({name:'repair-parity',version:'1'})
 try{
  const {call,args,a,d,donor}=mirroredFixture(e)
  const preview=call('reference_repair.preview',args),r=preview.result
  assert.ok(r.canApply);assert.equal(r.counts.addedPixels,4);assert.equal(r.counts.opaqueContextMatches,45)
  assert.equal(r.counts.contextColors,2)
  const actual=de(r.data)
  for(let y=1;y<8;y++)for(let x=2;x<9;x++)assert.equal(actual.data.readUInt32BE((y*24+19-(x-2))*4),donor.data.readUInt32BE((y*24+x)*4))
  assert.deepEqual((await sdk.call('reference_repair.preview',args)).result,r)
  const env={...process.env,SPRITEFORGE_DB:database},out=spawnSync(process.execPath,['cli.js','reference_repair.preview',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:16_000_000})
  assert.equal(out.status,0,out.stderr||out.stdout);assert.deepEqual(JSON.parse(out.stdout).result,r)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {expectedVersion,...rest}=args
  const remote=await client.callTool({name:'system.invoke',arguments:{tool:'reference_repair.preview',args:rest,expectedVersion}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent?.error))
  const images=remote.content.filter(c=>c.type==='image');assert.deepEqual(images.map(i=>i.data),[r.data,r.before,r.changedMask])
  assert.deepEqual({...remote.structuredContent.result,data:images[0].data,before:images[1].data,changedMask:images[2].data},r)
  const saved=call('reference_repair.apply',{...args,fingerprint:r.fingerprint,approved:true})
  assert.equal(saved.version,preview.version+1);assert.equal(call('render.preview',{assetId:saved.result.assetId}).result.data,r.data)
  assert.deepEqual(saved.result.asset.references,['oak',a.id,d.id])
  assert.deepEqual(call('asset.inspect',{assetId:a.id}).result.asset.references,['oak'])
  assert.equal(call('render.preview',{assetId:d.id}).result.data,b64(donor))
  assert.equal(call('render.preview',{assetId:a.id}).result.data,r.before)
 }finally{await client.close();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
test('reject occupied/protected damage, mismatched/insufficient context, unresolved donor or feathered target',()=>{
 const e=new Engine(':memory:')
 try{
  const {call,args,a,d}=mirroredFixture(e),version=()=>call('workspace.inspect').version
  const request=()=>({...args,expectedVersion:version()})
  call('draw.set_pixel',{assetId:a.id,layerId:args.layerId,x:16,y:3,color:'#ff0000'})
  assert.equal(e.call('reference_repair.preview',request()).ok,false)
  call('history.undo')
  call('protected_regions.save',{assetId:a.id,name:'Keep empty'})
  assert.equal(e.call('reference_repair.preview',request()).ok,false)
  call('history.undo')
  call('selection.refine',{assetId:a.id,mode:'feather',radius:1})
  assert.equal(e.call('reference_repair.preview',request()).ok,false)
  call('history.undo')
  call('draw.pixel_runs',{assetId:d.id,layerId:args.donorLayerId,runs:[{x:4,y:3,length:1,color:null}]})
  const missing=call('reference_repair.preview',request()).result
  assert.equal(missing.reason,'unresolved-donor');assert.equal(missing.counts.addedPixels,0)
  call('history.undo')
  const small=call('reference_repair.preview',{...request(),sourceRect:{x:4,y:3,width:2,height:2},destination:{x:16,y:3}}).result
  assert.equal(small.reason,'insufficient-context');assert.equal(small.counts.opaqueContextMatches,0)
 }finally{e.store.db.close()}
})
