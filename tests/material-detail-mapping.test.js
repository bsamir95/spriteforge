import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,decode,png} from '../core/raster.js'
import {rgbNumber,oklab} from '../core/adaptive-palette.js'
import {planToneMapping} from '../core/reference-style-adapt.js'
import {optimizeMaterialDetail} from '../core/material-detail-mapping.js'
const source=()=>decode(fs.readFileSync(new URL('../sample/reference-to-game-holdouts/crawl-tree.png',import.meta.url)))
const leaves=['#28483d','#3e6548','#58804d','#79a15a']
const bark=['#342a32','#503c42','#694936','#896047']
const detail=[...leaves,'#a9bc72','#203a31','#32573f','#496f4a','#689052'].sort((a,b)=>oklab(rgbNumber(a))[0]-oklab(rgbNumber(b))[0])
function maskFor(im,barkMask){
 const mask=new Uint8Array(im.w*im.h)
 for(let i=0;i<mask.length;i++){
  const x=i%im.w,y=Math.floor(i/im.w),opaque=im.data[i*4+3]===255,ink=im.data.readUIntBE(i*4,3)===0
  const trunk=y>=22||(y>=16&&y<22&&x>=14&&x<=19)
  if(opaque&&!ink&&trunk===barkMask)mask[i]=1
 }
 return mask
}
function maskPng(im,m){const o=bitmap(im.w,im.h);for(let i=0;i<m.length;i++)if(m[i])o.data.writeUInt32BE(0xffffffff,i*4);return png(o).toString('base64')}
function baseline(im,mask,ramp,mode='relative-lightness'){
 const s=new Set();for(let i=0;i<mask.length;i++)if(mask[i])s.add(im.data.readUIntBE(i*4,3))
 return planToneMapping([...s],ramp.map(rgbNumber),mode).mapping
}
test('actual credited mangrove canopy monotonic role palette restores strong edges without source changes',()=>{
 const im=source(),before=Buffer.from(im.data),mask=maskFor(im,false),base=baseline(im,mask,leaves)
 const r=optimizeMaterialDetail(im,mask,leaves.map(rgbNumber),detail.map(rgbNumber),base,'relative-lightness')
 assert.ok(r.contrast.proposed.strongEdges>100)
 assert.ok(r.contrast.proposed.collapsedStrongEdges<r.contrast.baseline.collapsedStrongEdges*.7)
 assert.equal(r.contrast.proposed.reversedStrongEdges,0)
 assert.ok(new Set(r.mapping.values()).size>4)
 const values=[...r.mapping].sort((a,b)=>oklab(a[0])[0]-oklab(b[0])[0])
 assert.ok(values.every((v,i)=>!i||oklab(v[1])[0]>=oklab(values[i-1][1])[0]))
 assert.ok(values.every(([,v])=>detail.map(rgbNumber).includes(v)))
 assert.deepEqual(im.data,before)
 assert.deepEqual(optimizeMaterialDetail(im,mask,leaves.map(rgbNumber),detail.map(rgbNumber),base,'relative-lightness'),r)
 assert.deepEqual(optimizeMaterialDetail({...im,data:new Uint8Array(im.data)},mask,leaves.map(rgbNumber),detail.map(rgbNumber),base,'relative-lightness'),r)
})
test('detail palette rejects missing anchors, order, nonopaque eligibility and 513 distinct RGB',()=>{
 const im=source(),mask=maskFor(im,false),base=baseline(im,mask,leaves),b=leaves.map(rgbNumber),d=detail.map(rgbNumber)
 assert.throws(()=>optimizeMaterialDetail(im,mask,b,[...d].reverse(),base,'relative-lightness'),/ordered/)
 assert.throws(()=>optimizeMaterialDetail(im,mask,b,d.filter(n=>n!==b[0]),base,'relative-lightness'),/anchors/)
 const partial={...im,data:Buffer.from(im.data)},i=mask.indexOf(1);partial.data[i*4+3]=128
 assert.throws(()=>optimizeMaterialDetail(partial,mask,b,d,base,'relative-lightness'),/opaque/)
 const big=bitmap(23,23),eligible=new Uint8Array(529).fill(1)
 for(let i=0;i<529;i++)big.data.writeUInt32BE(i*256+255,i*4)
 assert.throws(()=>optimizeMaterialDetail(big,eligible,b,d,new Map(),'absolute-lightness'),/512/)
})
test('registered opt-in adapter on actual mangrove layers uses existing profile colors only and preserves source',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const im=source(),png64=png(im).toString('base64')
 const assetId=call('image.import',{name:'Credited mangrove holdout',png:png64}).result.assetId
 const a=call('asset.inspect',{assetId}).result.asset,layerId=a.layers[0].id
 const parts=[{name:'Canopy mask',mask:maskPng(im,maskFor(im,false))},{name:'Bark mask',mask:maskPng(im,maskFor(im,true))}]
 const prep={assetId,layerId,parts,expectedVersion:call('workspace.inspect').version}
 const split=call('reference_component.multi_preview',prep).result
 const r=call('reference_component.multi_apply',{...prep,fingerprint:split.fingerprint}).result
 const splitId=r.assetId,palette=[...new Set([...detail,...bark])]
 call('style.update',{patch:{materials:{leaves,bark},palette,locked:true}})
 const options={assetId:splitId,parts:[{layerId:r.parts[0].layerId,projectMaterial:'leaves',detailPalette:detail},
  {layerId:r.parts[1].layerId,projectMaterial:'bark'}],expectedVersion:call('workspace.inspect').version}
 const original=e.store.load('woodland').p
 const preview=call('reference_style.adapt_preview',options).result
 const legacy=call('reference_style.adapt_preview',{...options,parts:options.parts.map(({detailPalette,...p})=>p)}).result
 assert.deepEqual(preview.parts[0].detailPalette,detail)
 assert.equal(preview.parts[1].detailPalette,undefined)
 assert.equal(legacy.parts[0].detailContrast,undefined)
 assert.ok(preview.parts[0].detailContrast.proposed.collapsedStrongEdges<preview.parts[0].detailContrast.baseline.collapsedStrongEdges*.7)
 assert.equal(preview.parts[0].detailContrast.proposed.reversedStrongEdges,0)
 const out=decode(Buffer.from(preview.after,'base64')),renderedSource=decode(Buffer.from(preview.before,'base64')),mask=maskFor(im,false),trunk=maskFor(im,true)
 for(let i=0;i<mask.length;i++){
  assert.equal(out.data[i*4+3],im.data[i*4+3])
  if(!mask[i]&&!trunk[i])assert.deepEqual(out.data.subarray(i*4,i*4+4),renderedSource.data.subarray(i*4,i*4+4))
 }
 assert.equal(e.call('reference_style.adapt_apply',{...options,fingerprint:preview.fingerprint,approved:false}).ok,false)
 const saved=call('reference_style.adapt_apply',{...options,fingerprint:preview.fingerprint,approved:true})
 assert.equal(saved.version,options.expectedVersion+1)
 assert.equal(call('render.preview',{assetId:saved.result.assetId}).result.data,preview.after)
 assert.deepEqual(e.store.load('woodland').p.assets[splitId],original.assets[splitId])
 call('history.undo');assert.deepEqual(e.store.load('woodland').p,original)
 // Even unlocked, a role detail palette must already be approved in project.
 call('style.update',{patch:{locked:false,palette:[...leaves,...bark]}})
 const bad=e.call('reference_style.adapt_preview',{...options,expectedVersion:call('workspace.inspect').version})
 assert.match(bad.error.message,/already belong/)
})

test('actual frozen fountain through SDK selection capture and single-part adaptation retains style detail and other pixels',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const readFixture=name=>decode(fs.readFileSync(new URL('../sample/reconstruction-holdouts/'+name,import.meta.url)))
 const im=readFixture('fountain.png'),frozen=readFixture('fountain-stone-mask.png')
 const mask=Uint8Array.from({length:im.w*im.h},(_,i)=>frozen.data[i*4+3]===255?1:0)
 const {result:created}=await app.call('image.import',{name:'CC0 fountain holdout',png:png(im).toString('base64')})
 const sourceId=created.assetId,layerId=created.asset.layers[0].id
 const sourcePng=(await app.call('render.preview',{assetId:sourceId})).result.data
 // Replay the frozen manually reviewed binary mask as native row-span
 // selections, not automatic semantic segmentation.
 let first=true
 for(let y=0;y<im.h;y++)for(let x=0;x<im.w;){
  if(!mask[y*im.w+x]){x++;continue}
  const start=x;while(x<im.w&&mask[y*im.w+x])x++
  await app.call('selection.create_mask',{assetId:sourceId,mode:'rectangle',combine:first?'replace':'add',x:start,y,width:x-start,height:1});first=false
 }
 const v=(await app.call('workspace.inspect')).version
 const capture=(await app.call('reference_component.capture_selection',{assetId:sourceId,layerId,expectedVersion:v})).result
 assert.equal(capture.pixels,318)
 const captured=decode(Buffer.from(capture.data,'base64'))
 assert.deepEqual(Uint8Array.from({length:mask.length},(_,i)=>captured.data[i*4+3]===255?1:0),mask)
 const req={assetId:sourceId,layerId,name:'Frozen stone role',expectedVersion:v}
 const p=(await app.call('reference_component.preview',req)).result
 const split=(await app.call('reference_component.apply',{...req,fingerprint:p.fingerprint})).result
 const stone=['#51505b','#6b6870','#8a8580','#d1c5b0']
 const d=[...stone,'#ada49a','#5e5b65','#79777a','#9b928b','#bfb3a5'].sort((a,b)=>oklab(rgbNumber(a))[0]-oklab(rgbNumber(b))[0])
 await app.call('style.update',{patch:{materials:{stone},palette:d,locked:true}})
 const expectedVersion=(await app.call('workspace.inspect')).version
 const args={assetId:split.assetId,parts:[{layerId:split.layerId,projectMaterial:'stone',detailPalette:d}],expectedVersion}
 const adapted=(await app.call('reference_style.adapt_preview',args)).result
 const m=adapted.parts[0].detailContrast
 assert.equal(m.baseline.strongEdges,432)
 assert.equal(m.baseline.collapsedStrongEdges,155)
 assert.equal(m.proposed.collapsedStrongEdges,8)
 assert.equal(m.proposed.reversedStrongEdges,0)
 const out=decode(Buffer.from(adapted.after,'base64')),before=decode(Buffer.from(sourcePng,'base64'))
 for(let i=0;i<mask.length;i++){
  assert.equal(out.data[i*4+3],before.data[i*4+3])
  if(!mask[i])assert.deepEqual(out.data.subarray(i*4,i*4+4),before.data.subarray(i*4,i*4+4))
 }
 const saved=await app.call('reference_style.adapt_apply',{...args,approved:true,fingerprint:adapted.fingerprint})
 assert.equal(saved.version,expectedVersion+1)
 assert.equal((await app.call('render.preview',{assetId:saved.result.assetId})).result.data,adapted.after)
 assert.equal((await app.call('render.preview',{assetId:sourceId})).result.data,sourcePng)
 assert.equal((await app.call('render.preview',{assetId:split.assetId})).result.data,sourcePng)
})
