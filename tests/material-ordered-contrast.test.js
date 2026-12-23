import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,decode,png} from '../core/raster.js'
import {rgbNumber} from '../core/adaptive-palette.js'
const targets=['#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0']
const compressed=['#67646c','#69666e','#6b6870','#6d6a72','#6f6c74']
const base=[targets[0],targets[1],targets[2],targets[4]]
const read=data=>decode(Buffer.from(data,'base64'))
test('actual authored slate controlled narrow compression restores exact known role via SDK; source, other pixels and alpha unchanged',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const original=decode(fs.readFileSync(new URL('../sample/asset-production-pro/pilot3/slate.png',import.meta.url)))
 const src={...original,data:Buffer.from(original.data)},mask=new Uint8Array(src.w*src.h)
 const tones=new Map(targets.map((c,i)=>[rgbNumber(c),rgbNumber(compressed[i])]))
 for(let i=0;i<mask.length;i++){
  const at=i*4,n=src.data.readUIntBE(at,3)
  if(src.data[at+3]===255&&tones.has(n)){mask[i]=1;src.data.writeUIntBE(tones.get(n),at,3)}
 }
 assert.equal(mask.reduce((s,v)=>s+v,0),1113)
 await app.call('style.update',{patch:{palette:targets,materials:{stone:base},locked:true}})
 const {result:imported}=await app.call('image.import',{name:'Controlled compressed native slate',png:png(src).toString('base64')})
 const sourceId=imported.assetId,layerId=imported.asset.layers[0].id
 const before=(await app.call('render.preview',{assetId:sourceId})).result.data
 // Explicit row-span mask replay, not semantic recognition.
 let first=true
 for(let y=0;y<src.h;y++)for(let x=0;x<src.w;){
  if(!mask[y*src.w+x]){x++;continue}
  const start=x;while(x<src.w&&mask[y*src.w+x])x++
  await app.call('selection.create_mask',{assetId:sourceId,mode:'rectangle',combine:first?'replace':'add',x:start,y,width:x-start,height:1});first=false
 }
 const v=(await app.call('workspace.inspect')).version
 const cap=(await app.call('reference_component.capture_selection',{assetId:sourceId,layerId,expectedVersion:v})).result
 assert.equal(cap.pixels,1113)
 const rec=read(cap.data)
 assert.deepEqual(Uint8Array.from({length:mask.length},(_,i)=>rec.data[i*4+3]===255?1:0),mask)
 const req={assetId:sourceId,layerId,name:'Reviewed stone role',expectedVersion:v}
 const p=(await app.call('reference_component.preview',req)).result
 const split=(await app.call('reference_component.apply',{...req,fingerprint:p.fingerprint})).result
 const expectedVersion=(await app.call('workspace.inspect')).version
 const args={assetId:split.assetId,parts:[{layerId:split.layerId,projectMaterial:'stone',mode:'restore-ordered-contrast',contrastPalette:targets}],expectedVersion}
 const preview=(await app.call('reference_style.adapt_preview',args)).result
 const restored=read(preview.after),canonical=read(before),metric=preview.parts[0].contrastRestoration
 assert.equal(metric.sourceToneCount,5);assert.equal(metric.targetToneCount,5);assert.equal(metric.collapsedEligibleTones,0)
 assert.equal(metric.sourceLightnessSpan,.028);assert.ok(metric.targetLightnessSpan>.35)
 assert.equal(preview.changedPixels,1113)
 let exact=0,strong=0
 for(let i=0;i<mask.length;i++){
   const at=i*4
   assert.equal(restored.data[at+3],original.data[at+3])
   if(mask[i]){
     assert.deepEqual(restored.data.subarray(at,at+4),original.data.subarray(at,at+4));exact++
     for(const j of [i%src.w+1<src.w?i+1:-1,i+src.w<mask.length?i+src.w:-1])
       if(j>=0&&mask[j]&&original.data.readUIntBE(at,3)!==original.data.readUIntBE(j*4,3))strong++
   }else assert.deepEqual(restored.data.subarray(at,at+4),canonical.data.subarray(at,at+4))
 }
 assert.equal(exact,1113);assert.equal(strong,572)
 await assert.rejects(app.call('reference_style.adapt_apply',{...args,fingerprint:preview.fingerprint,approved:false}))
 const saved=await app.call('reference_style.adapt_apply',{...args,fingerprint:preview.fingerprint,approved:true})
 assert.equal(saved.version,expectedVersion+1)
 assert.equal((await app.call('render.preview',{assetId:saved.result.assetId})).result.data,preview.after)
 assert.equal((await app.call('render.preview',{assetId:sourceId})).result.data,before)
 assert.equal((await app.call('render.preview',{assetId:split.assetId})).result.data,before)
 await app.call('history.undo')
 await assert.rejects(app.call('asset.inspect',{assetId:saved.result.assetId}))
})
test('ordered contrast rejects flat, broad, noisy, unsupported palette, missing mode and insufficient shade adjacency',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
 call('style.update',{patch:{palette:targets,materials:{stone:base},locked:false}})
 function fixture(colors,isolated=false){
  const im=bitmap(24,6)
  colors.forEach((c,i)=>{
   for(let j=0;j<3;j++){
    const x=isolated?i*4+j:2+i*3+j,y=isolated?j*2:2
    if(x<im.w)im.data.writeUInt32BE(rgbNumber(c)*256+255,(y*im.w+x)*4)
   }
  })
  const a=call('image.import',{name:'Negative shade fixture',png:png(im).toString('base64')}).result.asset
  return {assetId:a.id,layerId:a.layers[0].id}
 }
 const good=fixture(compressed),bad=[fixture([compressed[0]]),fixture(targets),
  fixture(['#67646c','#67646d','#67646e','#67646f','#676470']),fixture(compressed,true)]
 function invoke(source,override={}){
  return e.call('reference_style.adapt_preview',{assetId:source.assetId,
   parts:[{layerId:source.layerId,projectMaterial:'stone',mode:'restore-ordered-contrast',contrastPalette:targets,...override}],
   expectedVersion:call('workspace.inspect').version})
 }
 assert.ok(invoke(good).ok)
 for(const a of bad)assert.equal(invoke(a).ok,false)
 assert.equal(invoke(good,{mode:'auto'}).ok,false)
 assert.equal(invoke(good,{contrastPalette:undefined}).ok,false)
 assert.equal(invoke(good,{detailPalette:targets}).ok,false)
 assert.equal(invoke(good,{contrastPalette:[...targets].reverse()}).ok,false)
 assert.equal(invoke(good,{contrastPalette:targets.map((c,i)=>i===2?'#ff0000':c)}).ok,false)
 assert.equal(invoke(good,{contrastPalette:targets.slice(0,4)}).ok,false)
 // Explicit pins are excluded from the source-tone evidence; mismatched rank
 // count must be rejected rather than assigning missing tones.
 assert.equal(invoke(good,{pinnedColors:[compressed[0]]}).ok,false)
})
