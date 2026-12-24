import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,decode,png,set} from '../core/raster.js'
import {digest} from '../core/store.js'
const fixture=name=>fs.readFileSync(new URL('../sample/guided-shape-reconstruction/plane/'+name,import.meta.url))
function engine(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version
 return {e,call,ver}
}
function plaque(t){
 const ctx=engine(t),{call}=ctx,data=fixture('source.sfasset.zip').toString('base64')
 const p=call('editable_asset.preview',{data})
 const saved=call('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version}).result
 const asset=call('asset.inspect',{assetId:saved.assetId}).result.asset
 return {...ctx,assetId:saved.assetId,layerId:asset.layers[0].id}
}
const geometry={planar:true,sourceRect:{x:5,y:7,width:24,height:18},target:[[6,11],[28,6],[6,29]]}
test('actual original native plaque projects exact target PNG; no new colors, no missing color; one editable copy and Undo',t=>{
 const {e,call,ver,assetId,layerId}=plaque(t)
 const source=call('render.preview',{assetId}).result.data
 assert.deepEqual(decode(Buffer.from(source,'base64')),decode(fixture('source.png')))
 call('asset.update',{assetId,patch:{pivot:[.25,.8],anchor:[.5,1],collision:{x:5,y:7,width:24,height:18}}})
 const args={assetId,layerId,...geometry,expectedVersion:ver()},old=e.store.load('woodland').p
 const review=call('reference_plane.preview',args),p=review.result
 assert.equal(review.version,args.expectedVersion);assert.equal(p.before,source)
 assert.deepEqual(decode(Buffer.from(p.after,'base64')),decode(fixture('planar-nn.png')))
 assert.deepEqual(p.fourth,[28,24]);assert.equal(p.metadataNeedsReview,true)
 assert.equal(p.metrics.sourceTexels,432);assert.equal(p.metrics.projectedTexels,396)
 assert.equal(p.metrics.distinctSourceTexelsSampled,396);assert.equal(p.metrics.droppedSourceTexels,36)
 assert.equal(p.metrics.transparentHoles,0);assert.equal(p.metrics.sourceColors,8);assert.equal(p.metrics.projectedColors,8)
 assert.equal(p.metrics.entireColorsLost,0);assert.equal(p.metrics.rareColorTexelsLost,0)
 assert.equal(p.outputSha256,digest(decode(fixture('planar-nn.png')).data))
 assert.deepEqual(e.store.load('woodland').p,old)
 assert.equal(call('reference_plane.preview',args).result.fingerprint,p.fingerprint)
 assert.equal(e.call('reference_plane.apply',{...args,fingerprint:p.fingerprint,approved:false}).ok,false)
 assert.equal(e.call('reference_plane.apply',{...args,fingerprint:'0'.repeat(64),approved:true}).error.code,'CONFLICT')
 const saved=call('reference_plane.apply',{...args,fingerprint:p.fingerprint,approved:true})
 assert.equal(saved.version,args.expectedVersion+1)
 const copyId=saved.result.assetId,copy=e.store.load('woodland').p.assets[copyId]
 assert.equal(call('render.preview',{assetId:copyId}).result.data,p.after)
 assert.equal(call('render.preview',{assetId}).result.data,source)
 for(const k of ['pivot','anchor','collision','pixelScale','perspective','width','height'])assert.deepEqual(copy[k],old.assets[assetId][k])
 call('history.undo');assert.deepEqual(e.store.load('woodland').p,old)
 call('history.redo')
 const project=call('project.export_file').result.data,opened=call('project.import_file',{data:project}).result.id
 assert.equal(call('render.preview',{projectId:opened,assetId:copyId}).result.data,p.after)
})
test('explicit plane geometry declaration, clip, reflection, width/height, shear, partial source and protection are rejected atomically',t=>{
 const {e,call,ver,assetId,layerId}=plaque(t)
 const invoke=(override={})=>e.call('reference_plane.preview',{assetId,layerId,...geometry,expectedVersion:ver(),...override})
 for(const o of [{planar:false},{target:[[6,11],[5,6],[6,29]]},{target:[[6,11],[20,6],[6,29]]},
  {target:[[6,11],[28,6],[7,29]]},{target:[[6,11],[28,6],[6,28]]},{target:[[6,16],[28,11],[6,34]]},
  {target:[[6,11],[28,26],[6,29]]},{sourceRect:{x:5,y:6,width:24,height:18}},{sourceRect:{x:30,y:7,width:24,height:18}}]){
   const old=e.store.load('woodland').p;assert.equal(invoke(o).ok,false);assert.deepEqual(e.store.load('woodland').p,old)
 }
 call('selection.create_mask',{assetId,mode:'rectangle',x:6,y:11,width:1,height:1})
 call('protected_regions.save',{assetId,name:'Protected face'})
 assert.match(invoke().error.message,/protected/)
 call('history.undo')
 // Destination-only guard, outside original source rectangle but inside target.
 call('selection.create_mask',{assetId,mode:'rectangle',x:6,y:28,width:1,height:1})
 call('protected_regions.save',{assetId,name:'Protected destination'})
 assert.match(invoke().error.message,/protected/)
 call('history.undo')
 const approved=call('asset.inspect',{assetId}).result.asset
 assert.equal(approved.approved,false)
 call('selection.create_mask',{assetId,mode:'clear'})
 const l=call('layer.create',{assetId,name:'Overlap'}).result.layerId
 call('draw.stroke',{assetId,layerId:l,kind:'pencil',color:'#342a32',points:[[27,6]]})
 assert.match(invoke().error.message,/overlap/)
})
test('rare full color disappearance rejected; unrelated same-layer native pixels preserved and collision refuses overwrite',t=>{
 const {e,call,ver}=engine(t),im=bitmap(16,12)
 for(let y=2;y<8;y++)for(let x=2;x<12;x++)set(im,x,y,[70,80,90,255])
 // x=4 is the unsampled third column under 10→8 foreshortening.
 set(im,4,4,[220,40,60,255]);set(im,15,11,[5,90,40,255])
 const a=call('image.import',{name:'Controlled rare color',png:png(im).toString('base64')}).result.asset
 const args={assetId:a.id,layerId:a.layers[0].id,planar:true,sourceRect:{x:2,y:2,width:10,height:6},
  target:[[2,4],[10,2],[2,10]],expectedVersion:ver()}
 assert.match(e.call('reference_plane.preview',args).error.message,/entire source color/)
 call('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'pencil',color:'#46505a',points:[[4,4]]})
 args.expectedVersion=ver()
 const p=call('reference_plane.preview',args).result,out=decode(Buffer.from(p.after,'base64'))
 assert.deepEqual(out.data.subarray((11*16+15)*4,(11*16+15)*4+4),Buffer.from([5,90,40,255]))
 call('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'pencil',color:'#46505a',points:[[2,9]]})
 args.expectedVersion=ver()
 assert.match(e.call('reference_plane.preview',args).error.message,/outside the selected source/)
})
test('current review rejects metadata-only stale source and actual partially transparent rectangular texel',t=>{
 const {e,call,ver,assetId,layerId}=plaque(t)
 const args={assetId,layerId,...geometry,expectedVersion:ver()}
 const p=call('reference_plane.preview',args).result
 call('asset.update',{assetId,patch:{pivot:[.4,.7]}})
 assert.equal(e.call('reference_plane.apply',{...args,fingerprint:p.fingerprint,approved:true}).error.code,'CONFLICT')
 const im=bitmap(12,10)
 for(let y=2;y<8;y++)for(let x=2;x<10;x++)set(im,x,y,[60,80,90,255])
 set(im,4,5,[60,80,90,128])
 const a=call('image.import',{name:'Partial-alpha face',png:png(im).toString('base64')}).result.asset
 const bad=e.call('reference_plane.preview',{assetId:a.id,layerId:a.layers[0].id,planar:true,
  sourceRect:{x:2,y:2,width:8,height:6},target:[[2,3],[9,2],[2,9]],expectedVersion:ver()})
 assert.match(bad.error.message,/fully opaque/)
})

test('normal registered SDK projection, explicit rectangle independent of active selection, locked foreign source rejected',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const data=fixture('source.sfasset.zip').toString('base64')
 const p=await app.call('editable_asset.preview',{data})
 const restored=(await app.call('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})).result
 const assetId=restored.assetId,a=(await app.call('asset.inspect',{assetId})).result.asset,layerId=a.layers[0].id
 await app.call('style.update',{patch:{locked:true,palette:['#000000']}})
 await assert.rejects(app.call('reference_plane.preview',{assetId,layerId,...geometry,expectedVersion:(await app.call('workspace.inspect')).version}),/locked project palette/)
 await app.call('style.update',{patch:{locked:false}})
 await app.call('selection.create_mask',{assetId,mode:'rectangle',x:0,y:0,width:1,height:1})
 const args={assetId,layerId,...geometry,expectedVersion:(await app.call('workspace.inspect')).version}
 const review=(await app.call('reference_plane.preview',args)).result
 assert.equal(review.existingSelectionUnchanged,true);assert.equal(review.selectionScope,'explicit-source-rectangle')
 assert.deepEqual(decode(Buffer.from(review.after,'base64')),decode(fixture('planar-nn.png')))
 const saved=await app.call('reference_plane.apply',{...args,fingerprint:review.fingerprint,approved:true})
 assert.equal(saved.version,args.expectedVersion+1)
 assert.equal((await app.call('render.preview',{assetId:saved.result.assetId})).result.data,review.after)
 assert.equal((await app.call('asset.inspect',{assetId:saved.result.assetId})).result.asset.hasSelection,true)
})
