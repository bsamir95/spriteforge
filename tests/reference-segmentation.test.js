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
import {bitmap,set,get,png,decode,region} from '../core/raster.js'
import {seededSegmentation} from '../core/seeded-segmentation.js'

const decode64=s=>decode(Buffer.from(s,'base64'))
const p=(x,y)=>({x,y})
const red=[158,76,47,255],blue=[62,126,168,255]
function source(){
 const art=bitmap(22,14)
 for(let y=2;y<10;y++)for(let x=2;x<18;x++)set(art,x,y,x<10?red:blue)
 // Shared border across both materials plus disconnected unknown.
 for(let x=2;x<18;x++)set(art,x,2,[32,37,40,255])
 set(art,20,11,[90,70,50,255]);set(art,20,12,[60,50,30,128])
 return art
}
const parts=[{name:'Warm panel',seeds:[p(4,5)]},{name:'Cool panel',seeds:[p(15,5)]}]

test('pure seeded segmentation is deterministic; shared flat regions abstain; explicit exclusions split flat fields',()=>{
 const raw=bitmap(11,5),eligible=new Uint8Array(55).fill(1)
 for(let y=0;y<5;y++)for(let x=0;x<11;x++)set(raw,x,y,red)
 const seeds=[[23],[31]],args={w:raw.w,h:raw.h,data:raw.data,eligible,seeds}
 const a=seededSegmentation(args)
 assert.equal(a[23],0);assert.equal(a[31],1)
 assert.equal([...a].filter(v=>v===-2).length,53)
 assert.deepEqual(seededSegmentation(args),a)
 const reversed=seededSegmentation({...args,seeds:[seeds[1],seeds[0]]})
 for(let i=0;i<a.length;i++)assert.equal(reversed[i],a[i]>=0?1-a[i]:a[i])
 for(let y=0;y<5;y++)eligible[y*11+5]=0
 const b=seededSegmentation(args)
 assert.equal([...b].filter(v=>v===0).length,25)
 assert.equal([...b].filter(v=>v===1).length,25)
 assert.equal([...b].filter(v=>v===-3).length,5)
})
test('public SDK/CLI/MCP reviewed masks preserve native composite, exact seed ownership, guards, one Undo and portable reopen',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-segmentation-')),database=join(dir,'parity.sqlite'),e=new Engine(database)
 const sdk=studio({database}),client=new Client({name:'seeded-segmentation-parity',version:'1'})
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 try{
  const art=source(),asset=call('image.import',{name:'Original panels',png:png(art).toString('base64')}).result.asset
  const a={assetId:asset.id,layerId:asset.layers[0].id}
  call('selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:7,y:7,width:1,height:1})
  const guard=call('protected_regions.save',{assetId:a.assetId,name:'Keep pixel'})
  const req={...a,parts,expectedVersion:guard.version,includeContactSheet:true}
  const preview=call('reference_segmentation.preview',req)
  const r=preview.result
  assert.equal(r.status,'ready',JSON.stringify(r.counts));assert.equal(r.counts.protectedPixels,1)
  assert.equal(r.counts.partialAlphaPixels,1);assert.equal(r.counts.unseededPixels,1)
  assert.ok(r.counts.ambiguousPixels>=16);assert.equal(r.counts.sourcePixels,130)
  assert.equal(r.counts.assignedPixels+r.counts.residualPixels,130)
  const sheet=decode64(r.contactSheet)
  const cells=r.layout.cells
  assert.deepEqual(region(sheet,cells[0].x,cells[0].y,22,14).data,art.data)
  for(let k=0;k<2;k++){
   const cell=cells[k+2];const im=region(sheet,cell.x,cell.y,22,14)
   assert.deepEqual(get(im,parts[k].seeds[0].x,5),k?blue:red)
   assert.equal(get(im,7,7)[3],0);assert.equal(get(im,20,11)[3],0)
  }
  assert.equal((await sdk.call('reference_segmentation.preview',req)).result.fingerprint,r.fingerprint)
  const env={...process.env,SPRITEFORGE_DB:database}
  const out=spawnSync(process.execPath,['cli.js','reference_segmentation.preview',JSON.stringify(req)],{env,encoding:'utf8',maxBuffer:16_000_000})
  assert.equal(out.status,0,out.stderr||out.stdout);assert.deepEqual(JSON.parse(out.stdout).result,r)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {expectedVersion,...rest}=req
  const remote=await client.callTool({name:'system.invoke',arguments:{tool:'reference_segmentation.preview',args:rest,expectedVersion}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent?.error))
  const images=remote.content.filter(c=>c.type==='image')
  assert.deepEqual(images.map(i=>i.data),[r.data,r.contactSheet])
  assert.deepEqual({...remote.structuredContent.result,data:images[0].data,contactSheet:images[1].data},r)
  const noSheet=call('reference_segmentation.preview',{...req,includeContactSheet:false})
  assert.equal(noSheet.result.fingerprint,r.fingerprint);assert.ok(!noSheet.result.contactSheet)
  assert.equal(e.call('reference_segmentation.preview',{...req,parts:[{name:'A',seeds:[p(7,7)]},parts[1]]}).ok,false)
  assert.equal(e.call('reference_segmentation.apply',{...req,fingerprint:r.fingerprint}).ok,false)
  const copy=call('reference_segmentation.apply',{...req,fingerprint:r.fingerprint,approved:true})
  assert.equal(copy.version,preview.version+1)
  assert.equal(call('render.preview',{assetId:copy.result.assetId}).result.data,png(art).toString('base64'))
  assert.equal(call('render.preview',{assetId:a.assetId}).result.data,png(art).toString('base64'))
  assert.equal(copy.result.parts.length,2);assert.ok(copy.result.parts.every(x=>x.layerId))
  assert.equal(e.call('reference_segmentation.apply',{...req,fingerprint:r.fingerprint,approved:true}).error.code,'CONFLICT')
  const portable=call('project.export_file')
  const opened=call('project.import_file',{data:portable.result.data})
  const projectId=opened.result.projectId
  assert.equal(call('render.preview',{projectId,assetId:copy.result.assetId}).result.data,png(art).toString('base64'))
  call('history.undo');assert.equal(e.call('asset.inspect',{assetId:copy.result.assetId}).ok,false)
  assert.equal(call('render.preview',{assetId:a.assetId}).result.data,png(art).toString('base64'))
 }finally{await client.close();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
test('public flat ambiguous field cannot save seed-only pseudo parts; explicit barrier can separate',()=>{
 const e=new Engine(':memory:')
 try{
  const art=bitmap(11,5)
  for(let y=0;y<5;y++)for(let x=0;x<11;x++)set(art,x,y,red)
  const asset=e.call('image.import',{name:'Flat material',png:png(art).toString('base64')})
  const a=asset.result.asset,req={assetId:a.id,layerId:a.layers[0].id,expectedVersion:asset.version,
   parts:[{name:'A',seeds:[p(1,2)]},{name:'B',seeds:[p(9,2)]}]}
  const q=e.call('reference_segmentation.preview',req).result
  assert.equal(q.reason,'insufficient-boundary-evidence');assert.equal(q.canApply,false)
  assert.equal(q.counts.assignedPixels,2);assert.equal(q.counts.ambiguousPixels,53)
  assert.equal(e.call('reference_segmentation.apply',{...req,fingerprint:q.fingerprint,approved:true}).ok,false)
  const r=e.call('reference_segmentation.preview',{...req,excluded:Array.from({length:5},(_,y)=>p(5,y))}).result
  assert.equal(r.canApply,true);assert.equal(r.counts.assignedPixels,50);assert.equal(r.counts.excludedPixels,5)
 }finally{e.store.db.close()}
})
test('a clear third part cannot hide two seed-only ambiguous parts',()=>{
 const e=new Engine(':memory:')
 try{
  const art=bitmap(20,5)
  for(let y=0;y<5;y++)for(let x=0;x<11;x++)set(art,x,y,red)
  for(let y=0;y<5;y++)for(let x=14;x<20;x++)set(art,x,y,blue)
  const imported=e.call('image.import',{name:'Flat plus distinct',png:png(art).toString('base64')})
  const a=imported.result.asset,req={assetId:a.id,layerId:a.layers[0].id,expectedVersion:imported.version,
   parts:[{name:'A',seeds:[p(1,2)]},{name:'B',seeds:[p(9,2)]},{name:'C',seeds:[p(16,2)]}]}
  const q=e.call('reference_segmentation.preview',req).result
  assert.equal(q.reason,'insufficient-part-evidence');assert.equal(q.canApply,false)
  assert.deepEqual(q.weakParts,['A','B']);assert.deepEqual(q.parts.map(g=>g.pixels),[1,1,30])
  assert.equal(e.call('reference_segmentation.apply',{...req,fingerprint:q.fingerprint,approved:true}).ok,false)
 }finally{e.store.db.close()}
})
test('ownership islands isolated by abstained shared ink also remain residual',()=>{
 const raw=bitmap(11,5),eligible=new Uint8Array(55)
 for(let x=0;x<11;x++){set(raw,x,0,[32,37,40,255]);eligible[x]=1}
 for(let y=1;y<5;y++)for(let x=2;x<5;x++){set(raw,x,y,red);eligible[y*11+x]=1}
 const owned=seededSegmentation({w:11,h:5,data:raw.data,eligible,seeds:[[0],[10]]})
 assert.equal(owned[0],0);assert.equal(owned[10],1)
 for(let y=1;y<5;y++)for(let x=2;x<5;x++)assert.equal(owned[y*11+x],-2)
})
test('per-part reviewed RGB restrictions preserve unknown ink, reject mismatched seeds and never recolor or cross',()=>{
 const e=new Engine(':memory:')
 try{
  const raw=bitmap(22,14),shared=[32,37,40,255]
  for(let y=2;y<10;y++)for(let x=2;x<18;x++)set(raw,x,y,x<10?red:blue)
  for(let x=2;x<18;x++)set(raw,x,2,shared)
  set(raw,20,11,red);set(raw,20,12,[90,90,90,128])
  const imported=e.call('image.import',{name:'Two reference material patches',png:png(raw).toString('base64')})
  const a=imported.result.asset,req={assetId:a.id,layerId:a.layers[0].id,expectedVersion:imported.version,includeContactSheet:true}
  const constrained=parts.map((g,i)=>({...g,allowedColors:[i?'#3e7ea8':'#9e4c2f']}))
  const r=e.call('reference_segmentation.preview',{...req,parts:constrained})
  assert.ok(r.ok,r.error?.message);assert.ok(r.result.canApply)
  assert.equal(r.result.counts.colorRestrictedPixels,16);assert.equal(r.result.counts.unseededPixels,1)
  assert.equal(r.result.counts.partialAlphaPixels,1);assert.equal(r.result.counts.assignedPixels,112)
  assert.deepEqual(r.result.parts.map(g=>g.pixels),[56,56])
  const sheet=decode64(r.result.contactSheet)
  for(let k=0;k<2;k++){
   const cell=r.result.layout.cells[k+2],im=region(sheet,cell.x,cell.y,22,14)
   for(let at=0;at<im.data.length;at+=4)if(im.data[at+3])assert.deepEqual([...im.data.subarray(at,at+4)],k?blue:red)
  }
  const wrong=e.call('reference_segmentation.preview',{...req,parts:[{...constrained[0],allowedColors:['#3e7ea8']},constrained[1]]})
  assert.equal(wrong.ok,false)
  const duplicate=e.call('reference_segmentation.preview',{...req,parts:[{...constrained[0],allowedColors:['#9E4C2F','#9e4c2f']},constrained[1]]})
  assert.equal(duplicate.ok,false)
  const mutual=constrained.map(g=>({...g,allowedColors:[...g.allowedColors,'#202528']}))
  const sharedResult=e.call('reference_segmentation.preview',{...req,parts:mutual})
  assert.ok(sharedResult.ok,sharedResult.error?.message)
  assert.equal(sharedResult.result.counts.colorRestrictedPixels,0)
  assert.equal(sharedResult.result.counts.ambiguousPixels,16)
  const saved=e.call('reference_segmentation.apply',{...req,parts:constrained,approved:true,fingerprint:r.result.fingerprint})
  assert.ok(saved.ok,saved.error?.message)
  assert.equal(e.call('render.preview',{assetId:saved.result.assetId}).result.data,png(raw).toString('base64'))
  assert.equal(e.call('render.preview',{assetId:a.id}).result.data,png(raw).toString('base64'))
 }finally{e.store.db.close()}
})
