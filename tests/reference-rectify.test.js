import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Engine} from '../core/index.js'
import {bitmap,decode,png,set} from '../core/raster.js'
function context(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version
 const from=data=>{const a=call('image.import',{name:'Source',png:data.toString('base64')}).result.asset;return {assetId:a.id,layerId:a.layers[0].id}}
 return {e,call,ver,from}
}
const raw=data=>decode(Buffer.from(data,'base64'))
const fixture=name=>fs.readFileSync(new URL('../sample/guided-shape-reconstruction/plane/'+name,import.meta.url))
test('actual authored previously projected plaque rectifies into an editable new layer with exact original RGBs, one Undo and source untouched',t=>{
 const {e,call,ver,from}=context(t)
 const target=from(fixture('planar-nn.png')),args={...target,source:[[6,11],[28,6],[6,29]],output:{width:24,height:18},planar:true,expectedVersion:ver()}
 const old=e.store.load('woodland').p,p=call('reference_rectify.preview',args).result
 assert.equal(p.metrics.sourceTexels,396);assert.equal(p.metrics.projectedTexels,432);assert.equal(p.metrics.transparentHoles,0)
 assert.equal(p.metrics.sourceColors,p.metrics.projectedColors);assert.equal(p.metrics.newColors,0)
 assert.equal(p.metrics.duplicatedSourceTexels,432-p.metrics.distinctSourceTexelsSampled)
 assert.equal(p.metrics.droppedSourceTexels,396-p.metrics.distinctSourceTexelsSampled)
 assert.deepEqual(e.store.load('woodland').p,old);assert.equal(call('reference_rectify.preview',args).result.fingerprint,p.fingerprint)
 assert.equal(e.call('reference_rectify.apply',{...args,approved:false,fingerprint:p.fingerprint}).ok,false)
 assert.equal(e.call('reference_rectify.apply',{...args,approved:true,fingerprint:'0'.repeat(64)}).error.code,'CONFLICT')
 const r=call('reference_rectify.apply',{...args,approved:true,fingerprint:p.fingerprint}),a=r.result.asset
 assert.equal(r.version,args.expectedVersion+1);assert.equal(a.layers.length,1)
 assert.deepEqual(a.references,[target.assetId]);assert.equal(r.result.metadataNeedsReview,true)
 assert.deepEqual(e.store.load('woodland').p.assets[target.assetId],old.assets[target.assetId])
 assert.deepEqual(raw(call('render.preview',{assetId:a.id}).result.data),raw(p.after))
 call('history.undo');assert.deepEqual(e.store.load('woodland').p,old);call('history.redo')
 const data=call('project.export_file').result.data,projectId=call('project.import_file',{data}).result.id
 assert.deepEqual(raw(call('render.preview',{projectId,assetId:a.id}).result.data),raw(p.after))
})
test('bounds, invalid geometry, intentional omitted edge, source alpha/protection/palette and complete color loss reject safely',t=>{
 const {e,call,ver,from}=context(t),im=bitmap(12,12)
 for(let y=0;y<12;y++)for(let x=0;x<12;x++)set(im,x,y,[40,80,100,255])
 const target=from(png(im)),args={...target,source:[[2,2],[10,2],[2,10]],output:{width:4,height:4},planar:true}
 const preview=o=>e.call('reference_rectify.preview',{...args,expectedVersion:ver(),...o})
 for(const o of [{planar:false},{source:[[2,2],[10,2],[8,3]]},{source:[[2,2],[10,2],[5,11]]},{output:{width:3,height:4}}]){
  const v=ver();assert.equal(preview(o).ok,false);assert.equal(ver(),v)
 }
 const rare=bitmap(12,12);rare.data.set(im.data);set(rare,3,3,[200,50,50,255])
 assert.match(preview(from(png(rare))).error.message,/entire source color/)
 const partial=bitmap(12,12);partial.data.set(im.data);set(partial,2,2,[40,80,100,128])
 assert.match(preview(from(png(partial))).error.message,/fully opaque/)
 call('selection.create_mask',{assetId:target.assetId,mode:'rectangle',x:2,y:2,width:1,height:1});call('protected_regions.save',{assetId:target.assetId,name:'Guard'})
 assert.match(preview().error.message,/protected artwork/);call('history.undo')
 call('style.update',{patch:{locked:true,palette:['#000000']}});assert.match(preview().error.message,/locked project palette/)
 call('style.update',{patch:{locked:false}})
 const p=preview();assert.equal(p.ok,true);assert.equal(p.result.metrics.sourceTexels,64);assert.equal(p.result.metrics.droppedSourceTexels,48)
 call('asset.update',{assetId:target.assetId,patch:{pivot:[.4,.7]}})
 assert.equal(e.call('reference_rectify.apply',{...args,expectedVersion:p.version,approved:true,fingerprint:p.result.fingerprint}).error.code,'CONFLICT')
})
