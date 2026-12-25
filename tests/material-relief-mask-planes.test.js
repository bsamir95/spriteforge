import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {bitmap,decode,get,color} from '../core/raster.js'
import {planeMembershipFromMasks} from '../core/material-relief.js'
import {runMaskPlaneProof} from '../scripts/blank-asset-benchmark/architecture-volume-mask-relief.js'
import {mkdtemp,rm,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
const W=12,H=8,ramp=['#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0']
const image=s=>decode(Buffer.from(s,'base64'))
const bmp=(w,h,fn)=>{const b=bitmap(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=fn(x,y);if(p)b.data.set(p,(y*w+x)*4)}return b}
const white=[255,255,255,255],heightPixel=n=>[n,n,n,255]
test('mask-to-plane contract fails closed on overlap anywhere, uncovered height, unused mask, duplicate, mixed or partial alpha',()=>{
 const guide=bmp(5,4,(x,y)=>y===1&&x>=1&&x<=3?heightPixel(100):null)
 const left=bmp(5,4,x=>x<3?white:null),right=bmp(5,4,x=>x>=3?white:null)
 const pair=[{id:'left',image:left},{id:'right',image:right}]
 const r=planeMembershipFromMasks(guide,pair)
 assert.equal(r.count,2);assert.deepEqual(r.ids,['left','right'])
 assert.equal(r.labels.filter(Boolean).length,3);assert.equal(r.labels[0],0)
 assert.deepEqual(planeMembershipFromMasks(guide,[...pair].reverse()),r)
 const replace=(image)=>[{...pair[0],image},pair[1]]
 // Overlap only in a point outside height support is still ambiguous.
 const overlap=bmp(5,4,(x,y)=>x<3||x===3&&y===0?white:null)
 assert.throws(()=>planeMembershipFromMasks(guide,replace(overlap)),/overlap/)
 const incomplete=bmp(5,4,x=>x<2?white:null)
 assert.throws(()=>planeMembershipFromMasks(guide,replace(incomplete)),/no named plane/)
 const extra=bmp(5,4,(x,y)=>x===4&&y===3?white:null)
 const isolatedLeft=bmp(5,4,(x,y)=>x<3?white:null),isolatedRight=bmp(5,4,(x,y)=>x>=3&&!(x===4&&y===3)?white:null)
 assert.throws(()=>planeMembershipFromMasks(guide,[{id:'left',image:isolatedLeft},{id:'right',image:isolatedRight},{id:'outside',image:extra}]),/contain an opaque height/)
 for(const p of [[255,255,255,128],[255,0,0,255],[255,255,255,0]]){
  const bad=bmp(5,4,(x,y)=>x===1&&y===1?p:x<3?white:null)
  assert.throws(()=>planeMembershipFromMasks(guide,replace(bad)),/Invalid named material mask/)
 }
 assert.throws(()=>planeMembershipFromMasks(guide,[pair[0],pair[0]]),/distinct/)
 assert.throws(()=>planeMembershipFromMasks(guide,replace(bitmap(4,4))),/match the height/)
 assert.throws(()=>planeMembershipFromMasks(guide,replace(bitmap(5,4))),/Empty named material mask/)
 const invalidGuide=bmp(5,4,(x,y)=>x===1&&y===1?[100,100,100,128]:null)
 assert.throws(()=>planeMembershipFromMasks(invalidGuide,pair),/fully opaque/)
})
async function fixture(t,database=':memory:'){
 const app=studio({database});t.after(()=>app.close())
 const run=(tool,args={})=>app.call(tool,args),go=async(tool,args={})=>(await run(tool,args)).result
 await go('style.update',{patch:{palette:ramp,locked:true}})
 const created=await go('asset.create',{name:'Reviewed local front and right planes',width:W,height:H}),assetId=created.assetId,layerId=created.asset.layers[0].id
 await go('draw.stroke',{assetId,layerId,kind:'rectangle',filled:true,points:[[0,0],[W-1,H-1]],color:ramp[2]})
 const select=(x=0,y=0,width=W,height=H)=>go('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
 const masks=[]
 for(const [name,x] of [['Reviewed front',0],['Reviewed right',6]]){
  await select(x,0,6,H)
  const req={assetId,layerIds:[layerId],colors:[ramp[2]],ownership:'topmost',combine:'intersect'}
  const q=await run('material_masks.preview',req)
  masks.push((await go('material_masks.save',{...req,name,expectedVersion:q.version,fingerprint:q.result.fingerprint})).maskId)
 }
 await select()
 const g=await go('asset.create',{name:'Sparse local height; no label layer',width:W,height:H}),guideLayerId=g.asset.layers[0].id
 const write=async(slope=false)=>{
  const b=bmp(W,H,(x,y)=>x===0||x===W-1||y===0||y===H-1?null:heightPixel(x<6?slope?30+x*25:40:210))
  await go('canvas.write_region',{assetId:g.assetId,layerId:guideLayerId,x:0,y:0,width:W,height:H,rgba:b.data.toString('base64')})
  return b
 }
 await write()
 const recipe={assetId,layerId,guideAssetId:g.assetId,guideLayerId,guidePlaneMaskIds:masks,baseColors:[ramp[2]],ramp,light:'left',depth:8,maxSteps:1,radius:1,threshold:8}
 return {app,run,go,select,recipe,masks,write,assetId,g,read:async()=>image((await go('render.preview',{assetId})).data),preview:args=>run('material_relief.preview',{...recipe,...args})}
}
test('native SDK named planes: protected pixels, stale outside-height mask changes, and mutual exclusion are enforced',async t=>{
 const f=await fixture(t),before=await f.read(),legacy=await f.preview({guidePlaneMaskIds:undefined}),safe=await f.preview()
 assert.ok(legacy.result.metrics.changedPixels>0)
 assert.equal(safe.result.metrics.changedPixels,0);assert.equal(safe.result.metrics.planeCount,2)
 assert.equal(safe.result.fingerprint,(await f.preview({guidePlaneMaskIds:[...f.masks].reverse()})).result.fingerprint)
 assert.equal((await f.go('asset.inspect',{assetId:f.g.assetId})).asset.layers.length,1)
 for(const [args,pattern] of [[{guidePlaneLayerId:f.recipe.guideLayerId},/either/],[{guidePlaneMaskIds:[f.masks[0],f.masks[0]]},/distinct/],[{guidePlaneMaskIds:[f.masks[0],'missing-mask']},/not found/]])await assert.rejects(f.preview(args),pattern)
 await f.write(true)
 await f.select(3,3,1,1);await f.go('protected_regions.save',{assetId:f.assetId,name:'Keep carved notch'});await f.select()
 const protectedPreview=await f.preview(),after=image(protectedPreview.result.after)
 assert.ok(protectedPreview.result.metrics.changedPixels>0)
 assert.equal(protectedPreview.result.metrics.protectedPixels,1)
 assert.deepEqual(get(after,3,3),get(before,3,3))
 assert.deepEqual(get(after,3,4),color(ramp[3]))
 const oldMasks=(await f.go('material_masks.list',{assetId:f.assetId})).masks
 // Change the saved mask outside the height coverage (remove y=0 from front).
 // Generated membership on the sparse guide stays the same, but the reviewed
 // mask hash is different, so old preview may never silently apply.
 await f.select(0,1,6,H-1)
 const update=await f.run('material_masks.update_preview',{assetId:f.assetId,maskId:f.masks[0],expectedVersion:(await f.run('workspace.inspect')).version})
 await f.go('material_masks.update_apply',{assetId:f.assetId,maskId:f.masks[0],expectedVersion:update.version,fingerprint:update.result.fingerprint})
 await f.select()
 const newer=await f.preview()
 assert.equal(newer.result.after,protectedPreview.result.after)
 assert.notEqual(newer.result.fingerprint,protectedPreview.result.fingerprint)
 await assert.rejects(()=>f.go('material_relief.apply',{...f.recipe,expectedVersion:newer.version,fingerprint:protectedPreview.result.fingerprint}),/changed; preview again/)
 const updatedMasks=(await f.go('material_masks.list',{assetId:f.assetId})).masks
 assert.notDeepEqual(updatedMasks,oldMasks)
 await f.go('material_relief.apply',{...f.recipe,expectedVersion:newer.version,fingerprint:newer.result.fingerprint})
 assert.deepEqual((await f.read()).data,after.data)
 assert.deepEqual((await f.go('material_masks.list',{assetId:f.assetId})).masks,updatedMasks)
 await f.go('history.undo');assert.deepEqual((await f.read()).data,before.data)
 // Incomplete and overlap created through actual existing material mask edits.
 await f.select(7,0,5,H)
 let q=await f.run('material_masks.update_preview',{assetId:f.assetId,maskId:f.masks[1],expectedVersion:(await f.run('workspace.inspect')).version})
 await f.go('material_masks.update_apply',{assetId:f.assetId,maskId:f.masks[1],expectedVersion:q.version,fingerprint:q.result.fingerprint});await f.select()
 await assert.rejects(f.preview(),/no named plane/)
 await f.select(5,0,7,H)
 q=await f.run('material_masks.update_preview',{assetId:f.assetId,maskId:f.masks[1],expectedVersion:(await f.run('workspace.inspect')).version})
 await f.go('material_masks.update_apply',{assetId:f.assetId,maskId:f.masks[1],expectedVersion:q.version,fingerprint:q.result.fingerprint});await f.select()
 await assert.rejects(f.preview(),/overlap/)
 assert.deepEqual((await f.read()).data,before.data)
})
test('native castle reused named front and right regions, false 30→0 and actual slope equal to explicit grayscale guide',async t=>{
 const d=await mkdtemp(join(tmpdir(),'mask-plane-native-'));t.after(()=>rm(d,{recursive:true,force:true}))
 const r=await runMaskPlaneProof(d)
 const expected=JSON.parse(await readFile(new URL('../sample/material-relief-mask-plane-pilot/report.json',import.meta.url),'utf8'))
 assert.deepEqual(r,expected)
 assert.equal(r.manualGrayscaleLabelLayers,0);assert.equal(r.namedFalseChanges,0);assert.equal(r.validSlopeChanges,75)
 for(const name of ['castle-source.png','castle-legacy-false-relief.png','castle-named-flat.png','castle-named-slope.png','front-mask.png','right-mask.png','comparison-1x.png','comparison-3x.png']){
  assert.deepEqual(await readFile(join(d,name)),await readFile(new URL('../sample/material-relief-mask-plane-pilot/'+name,import.meta.url)))
 }
})
test('named material planes SDK, CLI and compact MCP share exact preview and reviewed apply',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'mask-plane-parity-')),database=join(dir,'studio.sqlite')
 const f=await fixture(t,database);let client
 t.after(async()=>{try{await client?.close()}finally{await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})}})
 await f.write(true)
 const q=await f.preview(),recipe=f.recipe
 const cli=(tool,args)=>{const r=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env:{...process.env,SPRITEFORGE_DB:database}}));assert.ok(r.ok,r.error?.message);return r}
 const cp=cli('material_relief.preview',recipe)
 assert.equal(cp.result.fingerprint,q.result.fingerprint);assert.equal(cp.result.after,q.result.after)
 client=new Client({name:'named-plane-transport-test',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{PATH:process.env.PATH,SPRITEFORGE_DB:database}}))
 const invoke=async(tool,args,expectedVersion)=>{const r=await client.callTool({name:'system.invoke',arguments:{tool,args,...(expectedVersion===undefined?{}:{expectedVersion})}});assert.ok(r.structuredContent?.ok,r.structuredContent?.error?.message);return r}
 const mp=await invoke('material_relief.preview',recipe),p=mp.structuredContent.result
 assert.equal(p.fingerprint,q.result.fingerprint);assert.deepEqual(p.metrics,q.result.metrics)
 const images=mp.content.filter(c=>c.type==='image');assert.equal(p.after??images[1]?.data,q.result.after)
 await invoke('material_relief.apply',{...recipe,fingerprint:p.fingerprint},mp.structuredContent.version)
 assert.deepEqual((await f.read()).data,image(q.result.after).data)
})
