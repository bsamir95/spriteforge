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
import {testServer} from '../scripts/test-server.js'
import {decode,get} from '../core/raster.js'
const W=32,H=32,A='#896341',B='#c69d67',C='#63462f',D='#839761',RAMP=['#302c34','#5b493e','#896341','#c69d67','#e1c493']
const idx=(x,y)=>y*W+x
const pixel=(s,a=255)=>[...Buffer.from(s.slice(1),'hex'),a]
const area=(x,y,w,h)=>{const result=new Set();for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)result.add(idx(i,j));return result}
const union=(...sets)=>new Set(sets.flatMap(s=>[...s]))
const diff=(a,b)=>new Set([...a].filter(v=>!b.has(v)))
const intersect=(a,b)=>new Set([...a].filter(v=>b.has(v)))
function setOf(data){const out=new Set();for(let i=0;i<W*H;i++){
 const value=data.readUInt32BE(i*4);assert.ok(value===0||value===0xffffffff,'mask must be strictly binary canonical white or transparent')
 if(value)out.add(i)
}return out}
function maskPng(data){const im=decode(Buffer.from(data,'base64'));assert.deepEqual([im.w,im.h],[W,H]);return setOf(im.data)}
const put=(data,which,color,alpha=255)=>{for(const i of which)data.set(pixel(color,alpha),i*4)}
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version
 const asset=(name,width=W,height=H)=>call('asset.create',{name,width,height}).result.asset
 const append=(a,name)=>call('layer.create',{assetId:a.id,name}).result.layerId
 const write=(a,layerId,raw)=>call('canvas.write_region',{assetId:a.id,layerId,x:0,y:0,width:a.width,height:a.height,rgba:raw.toString('base64')})
 const doc=(assetId,projectId='woodland')=>e.store.load(projectId).p.assets[assetId]
 const raw=(assetId,layerId,projectId='woodland')=>{const a=doc(assetId,projectId);return Buffer.from(e.store.pixels(a,a.layers.find(l=>l.id===layerId).pixels).data)}
 const selection=(assetId,projectId='woodland')=>{const a=doc(assetId,projectId);return a.selection?setOf(e.store.pixels(a,a.selection).data):new Set()}
 const maskRaw=(assetId,maskId,projectId='woodland')=>{const a=doc(assetId,projectId),m=a.materialMasks.find(m=>m.id===maskId);return setOf(e.store.pixels(a,m.mask).data)}
 const image=(assetId,projectId='woodland')=>call('render.preview',{assetId,projectId}).result.data
 const select=(assetId,x,y,width,height,combine='replace')=>call('selection.create_mask',{assetId,mode:'rectangle',combine,x,y,width,height})
 return {e,call,ver,asset,append,write,doc,raw,selection,maskRaw,image,select}
}
function savedMask(f,a,layer,color,name){
 const req={assetId:a.id,layerIds:[layer],colors:[color]},v=f.ver(),p=f.call('material_masks.preview',{...req,expectedVersion:v}).result
 return f.call('material_masks.save',{...req,name,fingerprint:p.fingerprint,expectedVersion:v}).result.maskId
}
function maskFixture(f){
 const a=f.asset('Previously unseen ceramic and bronze regions'),layer=a.layers[0].id,raw=Buffer.alloc(W*H*4)
 const old=area(4,4,12,11),other=area(23,5,4,6)
 put(raw,old,A);put(raw,other,B);f.write(a,layer,raw)
 const maskId=savedMask(f,a,layer,A,'Original editable region'),otherMaskId=savedMask(f,a,layer,B,'Adjacent unchanged region')
 const oldGuard=new Set([idx(5,5)]),newGuard=new Set([idx(20,20)]),guard=union(oldGuard,newGuard)
 f.select(a.id,5,5,1,1);f.call('protected_regions.save',{assetId:a.id,name:'Retain old protected membership'})
 f.select(a.id,20,20,1,1);f.call('protected_regions.save',{assetId:a.id,name:'Exclude new protected membership'})
 const desired=union(area(10,9,13,13),area(2,18,3,3))
 f.select(a.id,10,9,13,13);f.select(a.id,2,18,3,3,'add')
 const proposed=union(diff(desired,guard),intersect(old,guard))
 return {a,layer,raw,old,other,maskId,otherMaskId,oldGuard,newGuard,guard,desired,proposed}
}
test('named material mask update preserves identity, guarded old and new membership, prior selection and all art; exact Undo and archive',t=>{
 const f=fixture(t),s=maskFixture(f),before=f.image(s.a.id),v=f.ver(),q={assetId:s.a.id,maskId:s.maskId}
 const p=f.call('material_masks.update_preview',{...q,expectedVersion:v}).result
 assert.deepEqual(maskPng(p.mask),s.proposed);assert.equal(p.maskId,s.maskId)
 assert.equal(p.selectedPixels,s.proposed.size);assert.equal(p.addedPixels,diff(s.proposed,s.old).size);assert.equal(p.removedPixels,diff(s.old,s.proposed).size)
 assert.equal(p.retainedPixels,intersect(s.proposed,s.old).size);assert.equal(p.blockedPixels,2);assert.equal(p.protectedRetainedPixels,1)
 assert.equal(f.ver(),v);assert.deepEqual(f.maskRaw(s.a.id,s.maskId),s.old);assert.deepEqual(f.selection(s.a.id),s.desired)
 assert.deepEqual(f.maskRaw(s.a.id,s.otherMaskId),s.other);assert.equal(f.image(s.a.id),before)
 assert.deepEqual(f.call('material_masks.update_preview',{...q,expectedVersion:v}).result,p)
 f.select(s.a.id,10,9,12,13);const staleVersion=f.ver()
 assert.equal(f.e.call('material_masks.update_apply',{...q,expectedVersion:staleVersion,fingerprint:p.fingerprint}).ok,false)
 assert.equal(f.ver(),staleVersion);assert.deepEqual(f.maskRaw(s.a.id,s.maskId),s.old);assert.equal(f.image(s.a.id),before)
 f.select(s.a.id,10,9,13,13);f.select(s.a.id,2,18,3,3,'add')
 const vv=f.ver(),review=f.call('material_masks.update_preview',{...q,expectedVersion:vv}).result
 const applied=f.call('material_masks.update_apply',{...q,expectedVersion:vv,fingerprint:review.fingerprint})
 assert.equal(applied.version,vv+1);assert.deepEqual(f.maskRaw(s.a.id,s.maskId),s.proposed)
 const listed=f.call('material_masks.list',{assetId:s.a.id}).result.masks
 assert.equal(listed.length,2);assert.equal(listed.find(m=>m.id===s.maskId).name,'Original editable region')
 assert.deepEqual(f.maskRaw(s.a.id,s.otherMaskId),s.other);assert.deepEqual(f.selection(s.a.id),s.desired)
 assert.deepEqual(f.raw(s.a.id,s.layer),s.raw);assert.equal(f.image(s.a.id),before)
 f.call('history.undo');assert.deepEqual(f.maskRaw(s.a.id,s.maskId),s.old);assert.deepEqual(f.selection(s.a.id),s.desired)
 f.call('history.redo');assert.deepEqual(f.maskRaw(s.a.id,s.maskId),s.proposed)
 const afterVersion=f.ver(),same=f.call('material_masks.update_preview',{...q,expectedVersion:afterVersion}).result
 assert.equal(same.addedPixels+same.removedPixels,0)
 assert.equal(f.e.call('material_masks.update_apply',{...q,expectedVersion:afterVersion,fingerprint:same.fingerprint}).ok,false)
 assert.equal(f.ver(),afterVersion)
 f.call('material_masks.activate',{...q});assert.deepEqual(f.selection(s.a.id),diff(s.proposed,s.guard))
 const zip=f.call('editable_asset.export',{assetId:s.a.id}).result,reviewZip=f.call('editable_asset.preview',{data:zip.data}).result
 const imported=f.call('editable_asset.restore',{data:zip.data,fingerprint:reviewZip.fingerprint,expectedVersion:f.ver()}).result
 const ids=f.call('material_masks.list',{assetId:imported.assetId}).result.masks
 const im=ids.find(m=>m.name==='Original editable region').id
 assert.deepEqual(f.maskRaw(imported.assetId,im),s.proposed)
 assert.deepEqual(f.selection(imported.assetId),diff(s.proposed,s.guard));assert.equal(f.image(imported.assetId),before)
 const project=f.call('project.export_file').result,portable=f.call('project.import_file',{data:project.data}).result.id
 assert.deepEqual(f.maskRaw(s.a.id,s.maskId,portable),s.proposed);assert.equal(f.image(s.a.id,portable),before)
})
function reliefFixture(f){
 const a=f.asset('Unseen layered stone plate'),layer=a.layers[0].id,top=f.append(a,'Independent detail'),raw=Buffer.alloc(W*H*4),upper=Buffer.alloc(W*H*4)
 const occupied=area(3,3,25,25)
 put(raw,occupied,A)
 const otherColor=new Set([idx(13,8)]),rampNeighbor=new Set([idx(14,15)]),partialTarget=new Set([idx(14,10)]),targetHole=new Set([idx(13,16)])
 put(raw,otherColor,D);put(raw,rampNeighbor,B);put(raw,partialTarget,A,128)
 for(const i of targetHole)raw.fill(0,i*4,i*4+4)
 const hidden=new Set([idx(13,12),idx(14,12)]),sameColorOccluder=new Set([idx(13,13)]),partialOccluder=new Set([idx(14,13)])
 put(upper,hidden,C);put(upper,sameColorOccluder,A);put(upper,partialOccluder,A,128)
 f.write(a,layer,raw);f.write(a,top,upper)
 const guide=f.asset('Explicit authored grayscale step',W,H),guideLayer=guide.layers[0].id,heights=Buffer.alloc(W*H*4)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const h=x<14?40:220;heights.set([h,h,h,255],idx(x,y)*4)
 }
 const guideHole=new Set([idx(14,7)])
 for(const i of guideHole)heights.fill(0,i*4,i*4+4)
 f.write(guide,guideLayer,heights)
 const guard=new Set([idx(13,14)]);f.select(a.id,13,14,1,1);f.call('protected_regions.save',{assetId:a.id,name:'Protected original relief detail'})
 const selected=area(8,5,16,20);f.select(a.id,8,5,16,20)
 const eligible=diff(intersect(occupied,selected),union(otherColor,rampNeighbor,partialTarget,targetHole,hidden,sameColorOccluder,partialOccluder,guideHole,guard))
 return {a,layer,top,raw,upper,guide,guideLayer,heights,occupied,eligible,selected,guard,otherColor,partialTarget,targetHole,hidden,guideHole}
}
const reliefRequest=(s,light='left')=>({assetId:s.a.id,layerId:s.layer,guideAssetId:s.guide.id,guideLayerId:s.guideLayer,baseColors:[A],ramp:RAMP,lightSource:'manual',light,depth:8,radius:1,maxSteps:1,threshold:8})
function changedSet(before,after){const result=new Set();for(let i=0;i<before.length;i+=4)if(before.readUInt32BE(i)!==after.readUInt32BE(i))result.add(i/4);return result}
test('explicit authored height step has physically opposite left/right relief, zero flat response and strict original native eligibility',t=>{
 const f=fixture(t),s=reliefFixture(f),v=f.ver(),before=f.image(s.a.id),guideBefore=f.image(s.guide.id),q=reliefRequest(s,'left')
 const l=f.call('material_relief.preview',{...q,expectedVersion:v}).result
 const r=f.call('material_relief.preview',{...q,light:'right',expectedVersion:v}).result
 assert.equal(f.ver(),v);assert.equal(f.image(s.a.id),before);assert.equal(f.image(s.guide.id),guideBefore)
 assert.deepEqual(f.call('material_relief.preview',{...q,expectedVersion:v}).result,l)
 assert.notEqual(l.after,r.after)
 const li=decode(Buffer.from(l.after,'base64')),ri=decode(Buffer.from(r.after,'base64'))
 // Height rises rightwards. The normal is left-facing, so illumination
 // from left increases one ramp step; from right decreases exactly one.
 for(const y of [5,6,18,19,20,21,22,23,24])for(const x of [13,14]){
  assert.deepEqual(get(li,x,y),pixel(RAMP[3]),'step must face light from left')
  assert.deepEqual(get(ri,x,y),pixel(RAMP[1]),'step must darken from right')
 }
 for(const y of [5,8,18,24])for(const x of [9,11,17,22]){
  assert.deepEqual(get(li,x,y),pixel(A),'flat regions cannot get invented texture')
  assert.deepEqual(get(ri,x,y),pixel(A))
 }
 const mask=maskPng(l.changedMask)
 assert.ok(mask.size>0)
 for(const i of mask)assert.ok(s.eligible.has(i),'relief leaked outside target eligibility: '+i)
 const guarded=idx(13,14);assert.ok(!mask.has(guarded));assert.deepEqual(get(li,13,14),pixel(A))
 const applied=f.call('material_relief.apply',{...q,expectedVersion:v,fingerprint:l.fingerprint})
 assert.equal(applied.version,v+1);assert.equal(f.image(s.a.id),l.after)
 const drawn=f.raw(s.a.id,s.layer)
 assert.deepEqual(changedSet(s.raw,drawn),mask);assert.deepEqual(f.raw(s.a.id,s.top),s.upper)
 assert.deepEqual(f.raw(s.guide.id,s.guideLayer),s.heights)
 for(let i=3;i<drawn.length;i+=4)assert.equal(drawn[i],s.raw[i],'alpha must be byte identical')
 assert.equal(f.image(s.guide.id),guideBefore)
 f.call('history.undo');assert.deepEqual(f.raw(s.a.id,s.layer),s.raw);assert.equal(f.image(s.a.id),before)
 f.call('history.redo');assert.equal(f.image(s.a.id),l.after)
 // Editable archive roundtrip preserves actual artwork, untouched top layer.
 const archive=f.call('editable_asset.export',{assetId:s.a.id}).result,p=f.call('editable_asset.preview',{data:archive.data}).result
 assert.equal(p.data,l.after)
 const restored=f.call('editable_asset.restore',{data:archive.data,fingerprint:p.fingerprint,expectedVersion:f.ver()}).result
 assert.equal(f.image(restored.assetId),l.after)
})
test('invalid guide, off-ramp project palette, stale guide and geometry mismatch reject atomically',t=>{
 const f=fixture(t),s=reliefFixture(f),q=reliefRequest(s,'right'),v=f.ver(),before=f.image(s.a.id)
 const p=f.call('material_relief.preview',{...q,expectedVersion:v}).result
 f.call('style.update',{patch:{locked:true,palette:[A,B]}})
 const vv=f.ver()
 assert.equal(f.e.call('material_relief.preview',{...q,expectedVersion:vv}).ok,false);assert.equal(f.ver(),vv)
 f.call('style.update',{patch:{locked:true,palette:RAMP}})
 const v2=f.ver(),review=f.call('material_relief.preview',{...q,expectedVersion:v2}).result
 for(const i of maskPng(review.changedMask)){
  const im=decode(Buffer.from(review.after,'base64'))
  assert.ok(RAMP.includes('#'+im.data.subarray(i*4,i*4+3).toString('hex')))
 }
 const wrong=f.asset('Wrong size guide',31,32),z=f.ver(),qWrong={...q,guideAssetId:wrong.id,guideLayerId:wrong.layers[0].id}
 assert.equal(f.e.call('material_relief.preview',{...qWrong,expectedVersion:z}).ok,false)
 assert.equal(f.e.call('material_relief.apply',{...q,expectedVersion:z,fingerprint:p.fingerprint}).ok,false)
 assert.equal(f.ver(),z);assert.equal(f.image(s.a.id),before)
 f.call('style.update',{patch:{locked:false}})
 const guideValid=Buffer.from(s.heights),guideBad=Buffer.from(s.heights)
 guideBad.set([128,127,128,255],idx(12,10)*4);f.write(s.guide,s.guideLayer,guideBad)
 const badRgb=f.ver();assert.equal(f.e.call('material_relief.preview',{...q,expectedVersion:badRgb}).ok,false);assert.equal(f.ver(),badRgb)
 const partial=Buffer.from(guideValid);partial[idx(11,10)*4+3]=127;f.write(s.guide,s.guideLayer,partial)
 const badAlpha=f.ver();assert.equal(f.e.call('material_relief.preview',{...q,expectedVersion:badAlpha}).ok,false);assert.equal(f.ver(),badAlpha)
 f.write(s.guide,s.guideLayer,guideValid)
 const vr=f.ver(),p2=f.call('material_relief.preview',{...q,expectedVersion:vr}).result
 const changedGuide=Buffer.from(guideValid);changedGuide.set([99,99,99,255],idx(13,18)*4)
 f.write(s.guide,s.guideLayer,changedGuide);const v3=f.ver()
 assert.equal(f.e.call('material_relief.apply',{...q,expectedVersion:v3,fingerprint:p2.fingerprint}).ok,false)
 assert.equal(f.ver(),v3);assert.equal(f.image(s.a.id),before)
 assert.deepEqual(f.raw(s.a.id,s.layer),s.raw)
})
function remapFixture(f){
 const source=f.asset('Authored source to recolor',4,3),layer=source.layers[0].id,raw=Buffer.alloc(4*3*4)
 for(const [x,y,c] of [[0,0,B],[2,0,C],[1,1,B],[3,2,C]])raw.set(pixel(c),(y*4+x)*4)
 f.write(source,layer,raw)
 const settings={baseColors:[A,B],spacing:3,rotation:0,variation:'fixed',seed:7,margin:0}
 const s=f.call('material_brush_preset.save',{name:'Original two-tone crop',sourceAssetId:source.id,sourceLayerId:layer,sourceRect:{x:0,y:0,width:4,height:3},settings,expectedVersion:f.ver()}).result.preset
 const data=f.call('material_brush_preset.export',{presetId:s.id}).result.data,E='#415648'
 f.call('style.update',{patch:{locked:true,palette:[D,E]}})
 const mapping=[{from:A,to:D},{from:B,to:D},{from:C,to:E}]
 return {source,layer,raw,s,data,E,mapping,name:'Adapted two-tone crop'}
}
test('portable brush adaptation is explicit full palette remapping, non-destructive and reviewed; exact mapped crop and deduped base colors',t=>{
 const f=fixture(t),s=remapFixture(f),v=f.ver(),count=f.call('workspace.inspect').result.assets.length
 assert.equal(f.e.call('material_brush_preset.import',{data:s.data,name:s.name,expectedVersion:v}).ok,false,'no silent palette fallback')
 const q={data:s.data,name:s.name,mapping:s.mapping}
 const p=f.call('material_brush_preset.remap_preview',{...q,expectedVersion:v}).result
 const before=decode(Buffer.from(p.before,'base64')),after=decode(Buffer.from(p.after,'base64'))
 assert.deepEqual([before.w,before.h],[4,3]);assert.deepEqual(before.data,s.raw)
 const expected=Buffer.from(s.raw)
 for(let i=0;i<expected.length;i+=4)if(expected[i+3]){
  const old='#'+expected.subarray(i,i+3).toString('hex');expected.set(pixel(old===B?D:s.E),i)
 }
 assert.deepEqual(after.data,expected);assert.equal(p.metrics.changedPixels,4)
 assert.equal(p.metrics.baseColorsBefore,2);assert.equal(p.metrics.baseColorsAfter,1)
 assert.deepEqual(p.settings.baseColors,[D])
 assert.deepEqual(new Set(p.sourceColors.map(c=>c.color)),new Set([A,B,C]))
 const sourceFlags=Object.fromEntries(p.sourceColors.map(c=>[c.color,[c.usedInSource,c.usedInBase]]))
 assert.deepEqual(sourceFlags,{[A]:[false,true],[B]:[true,true],[C]:[true,false]})
 assert.equal(f.ver(),v);assert.equal(f.call('workspace.inspect').result.assets.length,count)
 assert.deepEqual(f.raw(s.source.id,s.layer),s.raw)
 for(const mapping of [s.mapping.slice(1),[...s.mapping,s.mapping[0]],[...s.mapping,{from:'#112233',to:D}],s.mapping.map(m=>({...m,to:'#ff0000'}))]){
  assert.equal(f.e.call('material_brush_preset.remap_preview',{...q,mapping,expectedVersion:v}).ok,false)
  assert.equal(f.e.call('material_brush_preset.remap_import',{...q,mapping,expectedVersion:v,fingerprint:p.fingerprint}).ok,false)
  assert.equal(f.ver(),v);assert.equal(f.call('workspace.inspect').result.assets.length,count)
 }
 const changed=s.mapping.map((m,i)=>i===2?{...m,to:D}:m)
 assert.equal(f.e.call('material_brush_preset.remap_import',{...q,mapping:changed,expectedVersion:v,fingerprint:p.fingerprint}).ok,false)
 assert.equal(f.ver(),v)
 const saved=f.call('material_brush_preset.remap_import',{...q,expectedVersion:v,fingerprint:p.fingerprint})
 assert.equal(saved.version,v+1);const r=saved.result
 assert.notEqual(r.assetId,s.source.id);assert.notEqual(r.preset.id,s.s.id)
 assert.deepEqual(f.raw(r.assetId,r.layerId),expected);assert.deepEqual(f.raw(s.source.id,s.layer),s.raw)
 assert.deepEqual(r.preset.settings.baseColors,[D])
 // Re-export original from ready pinned crop still byte-identical, even if its
 // colors are currently incompatible with locked target palette.
 assert.equal(f.call('material_brush_preset.export',{presetId:s.s.id}).result.data,s.data)
 const mappedPackage=f.call('material_brush_preset.export',{presetId:r.preset.id}).result.data
 assert.deepEqual(Buffer.from(JSON.parse(Buffer.from(mappedPackage,'base64')).source.rgba,'base64'),expected)
 f.call('history.undo');assert.equal(f.e.call('asset.inspect',{assetId:r.assetId}).ok,false);assert.deepEqual(f.raw(s.source.id,s.layer),s.raw)
 f.call('history.redo');assert.deepEqual(f.raw(r.assetId,r.layerId),expected)
})
test('hidden same-asset height guide, project material/light and radius crossing no holes; flat guide no-op',t=>{
 const f=fixture(t),s=reliefFixture(f),q=reliefRequest(s,'top-left')
 const hiddenGuide=f.append(s.a,'Explicit hidden height guide')
 f.write(s.a,hiddenGuide,s.heights)
 f.call('layer.update',{assetId:s.a.id,layerId:hiddenGuide,patch:{visible:false}})
 const ramp=RAMP.slice(0,4)
 f.call('style.update',{patch:{lighting:'Upper left',materials:{stone:ramp}}})
 const v=f.ver(),explicit={...q,ramp,radius:2}
 const manual=f.call('material_relief.preview',{...explicit,expectedVersion:v}).result
 const local={...q,guideAssetId:s.a.id,guideLayerId:hiddenGuide,radius:2,projectMaterial:'stone',lightSource:'project'}
 delete local.ramp;delete local.light
 const p=f.call('material_relief.preview',{...local,expectedVersion:v}).result
 assert.equal(p.after,manual.after);assert.equal(p.effectiveLight,'top-left');assert.deepEqual(p.resolvedRamp,ramp)
 // At x13,y7, the valid endpoints of a radius-2 x derivative flank
 // transparent intermediate guide x14. Must not manufacture a slope across it.
 const im=decode(Buffer.from(p.after,'base64'));assert.deepEqual(get(im,13,7),pixel(A))
 const before=f.image(s.a.id)
 f.call('layer.update',{assetId:s.a.id,layerId:hiddenGuide,patch:{visible:true}})
 const show=f.ver();assert.equal(f.e.call('material_relief.preview',{...local,expectedVersion:show}).ok,false);assert.equal(f.ver(),show)
 f.call('layer.update',{assetId:s.a.id,layerId:hiddenGuide,patch:{visible:false}})
 assert.equal(f.image(s.a.id),before)
 const flat=Buffer.alloc(W*H*4)
 for(let i=0;i<flat.length;i+=4)flat.set([128,128,128,255],i)
 f.write(s.a,hiddenGuide,flat);const version=f.ver()
 const noop=f.call('material_relief.preview',{...local,expectedVersion:version}).result
 assert.equal(noop.metrics.changedPixels,0);assert.equal(noop.changed,false);assert.equal(noop.before,noop.after)
 assert.equal(f.e.call('material_relief.apply',{...local,expectedVersion:version,fingerprint:noop.fingerprint}).ok,false)
 assert.equal(f.ver(),version);assert.equal(f.image(s.a.id),before)
})

test('actual SDK CLI REST compact lean MCP return exact reviewed material mask edit, height relief and portable palette remap previews',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-pilot19-independent-')),database=join(dir,'test.sqlite'),f=fixture(t,database)
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'material-independent-v19',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const rest=async(tool,args)=>{const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool,args})});assert.equal(r.status,200);return (await r.json()).result}
  const invoke=async(tool,args,expectedVersion)=>{const r=await client.callTool({name:'system.invoke',arguments:{tool,args,expectedVersion}});assert.ok(!r.isError,JSON.stringify(r.structuredContent));return r}
  const cases=[
   ()=>{const s=maskFixture(f);return {tool:'material_masks.update_preview',apply:'material_masks.update_apply',q:{assetId:s.a.id,maskId:s.maskId},keys:['data','mask'],verify:local=>assert.deepEqual(f.maskRaw(s.a.id,s.maskId),maskPng(local.mask))}},
   ()=>{const s=reliefFixture(f);return {tool:'material_relief.preview',apply:'material_relief.apply',q:reliefRequest(s,'left'),keys:['before','after','changedMask'],verify:local=>assert.equal(f.image(s.a.id),local.after)}},
   ()=>{const s=remapFixture(f);return {tool:'material_brush_preset.remap_preview',apply:'material_brush_preset.remap_import',q:{data:s.data,name:s.name,mapping:s.mapping},keys:['before','after'],verify:(local,r)=>assert.deepEqual(f.raw(r.assetId,r.layerId),decode(Buffer.from(local.after,'base64')).data)}}
  ]
  for(const factory of cases){
   const {tool,apply,q,keys,verify}=factory(),v=f.ver(),args={...q,expectedVersion:v},local=f.call(tool,args).result
   assert.deepEqual((await sdk.call(tool,args)).result,local);assert.deepEqual(await rest(tool,args),local)
   const cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000})
   assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,local)
   const remote=await invoke(tool,q,v),images=remote.content.filter(c=>c.type==='image')
   assert.equal(images.length,keys.length,'MCP native review images missing for '+tool)
   const merged={...remote.structuredContent.result}
   for(const [i,key] of keys.entries()){assert.equal(typeof merged[key],'undefined','MCP duplicated image data');merged[key]=images[i].data}
   assert.deepEqual(merged,local);assert.equal(f.ver(),v)
   const applied=await invoke(apply,{...q,fingerprint:local.fingerprint},v)
   assert.equal(applied.structuredContent.version,v+1);assert.equal(f.ver(),v+1);verify(local,applied.structuredContent.result)
  }
 }finally{await client.close();await server.stop();sdk.close()}
})
