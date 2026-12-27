import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Engine} from '../core/index.js'
import {digest} from '../core/store.js'
import {bitmap,decode,png,set} from '../core/raster.js'
import {groupPaletteCopySteps} from '../public/adaptive-palette-panel.js'

const preview='pixel_refinement.palette_preview'
const go=(e,tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
const native=data=>decode(Buffer.from(data,'base64'))
const colors=b=>new Set(Array.from({length:b.w*b.h},(_,i)=>b.data[i*4+3]?'#'+b.data.subarray(i*4,i*4+3).toString('hex'):null).filter(Boolean))
const alpha=b=>b.data.filter((_,i)=>i%4===3)
function group(api,ids,maxColors,version,pins=[]){
 return ids.map(assetId=>api(preview,{assetId,companionAssetIds:ids.filter(id=>id!==assetId),maxColors,pinnedColors:pins,expectedVersion:version}).result)
}
function fixture(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const projectId=go(e,'project.create',{name:'Group palette copies'}).result.id
 const api=(tool,args={})=>go(e,tool,{projectId,...args})
 const read=()=>e.store.load(projectId)
 const imp=(b,name)=>api('image.import',{name,png:png(b).toString('base64')}).result.assetId
 const rejected=(tool,args)=>{const before=read(),r=e.call(tool,{projectId,...args});assert.equal(r.ok,false,JSON.stringify(args));const after=read();assert.deepEqual(after.p,before.p);assert.equal(after.row.version,before.row.version)}
 return {e,projectId,api,read,imp,rejected}
}
function copies(f,ids,review){
 const {api,read}=f,plan=review[0].groupCopyPlan,steps=groupPaletteCopySteps(plan),before=read()
 assert.ok(plan.mapping.length<=256);assert.equal(plan.mapping.length,review[0].metrics.changedSourceColors)
 for(const r of review)assert.deepEqual(r.groupCopyPlan,plan)
 assert.equal(before.row.version,plan.expectedVersion)
 const result=api('workflow.batch',{steps,expectedVersion:plan.expectedVersion})
 const created=result.result.steps.filter(s=>s.tool==='asset.duplicate').map(s=>s.assetId)
 assert.equal(created.length,ids.length);assert.equal(result.version,before.row.version+1)
 const copiesBySource=new Map(plan.targets.map((r,i)=>[r.assetId,created[i]]))
 const union=new Set()
 const final=read()
 assert.deepEqual(final.p.style,before.p.style)
 for(const id of Object.keys(before.p.assets))assert.deepEqual(final.p.assets[id],before.p.assets[id])
 for(const [i,id] of ids.entries()){
  const a=final.p.assets[copiesBySource.get(id)],old=before.p.assets[id],render=f.e.store.render(a),source=f.e.store.render(old)
  const row=plan.targets.find(r=>r.assetId===id)
  assert.equal(digest(render.data),row.afterRgbaSha256)
  assert.deepEqual(render,native(review[i].data))
  assert.deepEqual(alpha(render),alpha(source))
  assert.deepEqual(a.references,[id]);assert.equal(a.layers.length,1)
  assert.equal(a.layers[0].id,old.layers[0].id);assert.equal(a.approved,false)
  for(const key of ['width','height','anchor','pivot','collision','pixelScale','tileSize','worldScale','perspective','protectedRegions','materialMasks','selection','frames','nineSlice'])
   assert.deepEqual(a[key],old[key],key)
  for(const c of colors(render))union.add(c)
 }
 assert.deepEqual([...union].sort(),review[0].palette.slice().sort())
 api('history.undo');assert.deepEqual(read().p,before.p)
 api('history.redo');assert.deepEqual(read().p,final.p)
 const data=api('project.export_file').result.data,reopened=go(f.e,'project.import_file',{data}).result.id
 const reopen=f.e.store.load(reopened).p
 for(const id of created)assert.deepEqual(f.e.store.render(reopen.assets[id]),f.e.store.render(final.p.assets[id]))
 f.rejected('workflow.batch',{steps,expectedVersion:plan.expectedVersion})
 return {created,union}
}
test('actual mixed native PNG imports use complete shared palette mapping (not RGB normalize), atomic duplicate/map, originals and style untouched',t=>{
 const f=fixture(t)
 const files=['sample/night-vegetation-variations/weeping-willow.png','sample/night-vegetation-variations/storm-snag.png','sample/night-vegetation-variations/lombardy-poplar.png','sample/release-06-winter-props/ridge-lodge.png']
 const ids=files.map((file,i)=>f.imp(decode(readFileSync(file)),'Imported native '+i))
 // Geometry remains independent of art normalization.
 f.api('asset.update',{assetId:ids[0],patch:{pivot:[.17,.82],anchor:[.4,.91],collision:{x:2,y:3,width:7,height:4},pixelScale:1}})
 f.api('asset.approve',{assetId:ids[0],approved:true,confirm:true})
 assert.equal(f.read().p.assets[ids[0]].approved,true)
 const r=group(f.api,ids,16,f.read().row.version)
 assert.ok(r[0].metrics.changedSourceColors>16,'must exercise full mapping, not UI display summary')
 assert.equal(r[0].mapping.length,16)
 assert.equal(r[0].groupReview.readOnly,true)
 const result=copies(f,ids,r)
 assert.equal(result.union.size,16)
})
test('hard and partial alpha protected pixels, exact pins and locked profile are retained in copied editable assets',t=>{
 const f=fixture(t)
 const a=bitmap(7,5),b=bitmap(9,11)
 for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++)set(a,x,y,[100+x*2,70+y,40,255])
 for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++)set(b,x,y,[20+x,90+y*2,120,x===1?91:255])
 set(a,0,0,[0,0,0,0]);set(a,1,0,[17,34,51,255]);set(b,2,2,[204,221,238,255]);set(b,3,4,[68,85,102,1])
 const ids=[f.imp(a,'Warm'),f.imp(b,'Cool')]
 for(const [i,[x,y]] of [[1,0],[2,2]].entries()){
  f.api('selection.create_mask',{assetId:ids[i],mode:'rectangle',x,y,width:1,height:1})
  f.api('protected_regions.save',{assetId:ids[i],name:'Exact protected color'})
 }
 const locked=['#112233','#ccddee','#445566','#65472a','#215e78']
 f.api('style.update',{patch:{locked:true,palette:locked}})
 const r=group(f.api,ids,4,f.read().row.version,['#445566'])
 assert.ok(r[0].palette.every(c=>locked.includes(c)))
 assert.deepEqual(native(r[0].data).data.subarray(4,8),a.data.subarray(4,8))
 assert.deepEqual(native(r[1].data).data.subarray((2+2*b.w)*4,(3+2*b.w)*4),b.data.subarray((2+2*b.w)*4,(3+2*b.w)*4))
 assert.deepEqual(native(r[1].data).data.subarray((3+4*b.w)*4,(4+4*b.w)*4),b.data.subarray((3+4*b.w)*4,(4+4*b.w)*4))
 copies(f,ids,r)
})
test('layered, locked, archived, unchanged or over-256 changed-color groups remain review only; failed batch rolls back all copies',t=>{
 const f=fixture(t),a=bitmap(17,20),b=bitmap(18,21)
 for(let i=0;i<a.w*a.h;i++)a.data.set([i>>8,i&255,255,255],i*4)
 for(let i=0;i<b.w*b.h;i++)b.data.set([i>>8,i&255,10,255],i*4)
 const ids=[f.imp(a,'Many colors A'),f.imp(b,'Many colors B')]
 let r=group(f.api,ids,16,f.read().row.version)
 assert.ok(r[0].metrics.changedSourceColors>256)
 assert.ok(r.every(p=>!p.groupCopyPlan))
 const c=bitmap(3,4),d=bitmap(4,5)
 for(let y=0;y<c.h;y++)for(let x=0;x<c.w;x++)set(c,x,y,[x*21,y*15,30,255])
 for(let y=0;y<d.h;y++)for(let x=0;x<d.w;x++)set(d,x,y,[25+x,80+y,200,255])
 const simple=[f.imp(c,'Simple C'),f.imp(d,'Simple D')]
 r=group(f.api,simple,64,f.read().row.version)
 assert.equal(r[0].metrics.changedPixels,0);assert.ok(r.every(p=>!p.groupCopyPlan))
 r=group(f.api,simple,4,f.read().row.version)
 const steps=groupPaletteCopySteps(r[0].groupCopyPlan)
 f.rejected('workflow.batch',{steps:[...steps,{tool:'layer.update',args:{assetId:'missing',patch:{visible:false}}}],expectedVersion:r[0].groupCopyPlan.expectedVersion})
 const l=f.read().p.assets[simple[0]].layers[0].id
 f.api('layer.update',{assetId:simple[0],layerId:l,patch:{locked:true}})
 r=group(f.api,simple,4,f.read().row.version);assert.ok(r.every(p=>!p.groupCopyPlan))
 f.api('layer.update',{assetId:simple[0],layerId:l,patch:{locked:false}})
 f.api('asset.update',{assetId:simple[0],patch:{status:'Archived'}})
 r=group(f.api,simple,4,f.read().row.version);assert.ok(r.every(p=>!p.groupCopyPlan))
 f.api('layer.create',{assetId:simple[1],name:'Existing second layer'})
 r=group(f.api,simple,4,f.read().row.version);assert.ok(r.every(p=>!p.groupCopyPlan))
})

test('actual local SDK workflow saves only reviewed flat copies without inventing a new tool or changing project style',async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs')
 const {tmpdir}=await import('node:os')
 const {join}=await import('node:path')
 const {studio}=await import('../sdk.js')
 const dir=mkdtempSync(join(tmpdir(),'group-palette-copy-sdk-')),sdk=studio({database:join(dir,'db.sqlite')})
 try{
  const api=async(tool,args={})=>{const r=await sdk.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
  const ids=[]
  for(const file of ['sample/night-vegetation-variations/weeping-willow.png','sample/release-06-winter-props/ridge-lodge.png']){
   ids.push((await api('image.import',{name:'Native input '+ids.length,png:readFileSync(file).toString('base64')})).result.assetId)
  }
  const state=await api('workspace.inspect')
  const p=(await api(preview,{assetId:ids[0],companionAssetIds:ids.slice(1),maxColors:16,expectedVersion:state.version})).result
  const plan=p.groupCopyPlan
  const result=await api('workflow.batch',{steps:groupPaletteCopySteps(plan),expectedVersion:plan.expectedVersion})
  assert.equal(result.version,state.version+1)
  for(const [i,row] of plan.targets.entries()){
   const copyId=result.result.steps.filter(s=>s.tool==='asset.duplicate')[i].assetId
   assert.equal(digest(native((await api('render.preview',{assetId:copyId})).result.data).data),row.afterRgbaSha256)
   assert.equal(digest(native((await api('render.preview',{assetId:row.assetId})).result.data).data),row.beforeRgbaSha256)
  }
  assert.deepEqual((await api('workspace.inspect')).result.style,state.result.style)
  await api('history.undo')
  const undone=(await api('workspace.inspect')).result
  assert.deepEqual(undone.assets,state.result.assets);assert.deepEqual(undone.style,state.result.style);assert.equal(undone.head,state.result.head)
 }finally{await sdk.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
