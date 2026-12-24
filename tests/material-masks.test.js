import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Engine} from '../core/index.js'
import {bitmap,color,decode,get,png,set} from '../core/raster.js'
import {digest} from '../core/store.js'

function fixture(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,o={})=>{const r=e.call(tool,o);assert.ok(r.ok,r.error?.message);return r}
 const {id:projectId}=call('project.create',{name:'Named masks fixture'}).result
 const run=(tool,o={})=>call(tool,{projectId,...o})
 const raw=(tool,o={})=>e.call(tool,{projectId,...o})
 const b=bitmap(16,12)
 for(let y=2;y<6;y++)for(let x=2;x<6;x++)set(b,x,y,color('#664432'))
 for(let y=7;y<9;y++)for(let x=8;x<12;x++)set(b,x,y,color('#664432'))
 const {assetId,asset}=run('image.import',{name:'Material',png:png(b).toString('base64')}).result
 const opts={assetId,layerIds:[asset.layers[0].id],colors:['#664432'],seeds:[[3,3]]}
 const select=(x,y,width,height)=>run('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
 return {call,run,raw,e,projectId,assetId,opts,select}
}
test('named material mask review, stale conflict, native painting selection and portable exact archive',t=>{
 const {call,run,raw,e,assetId,opts,select,projectId}=fixture(t)
 const before=run('render.preview',{assetId}).result.data
 select(2,2,1,4);run('protected_regions.save',{assetId,name:'Edge'})
 const original=run('render.preview',{assetId,selection:true}).result.data
 const head=e.store.row(projectId).head
 const review=run('material_masks.preview',opts)
 assert.equal(review.result.candidatePixels,12);assert.equal(review.result.selectedPixels,12)
 const b=decode(Buffer.from(review.result.mask,'base64'))
 assert.equal(b.data.filter((v,i)=>i%4===3&&v===255).length,12)
 assert.equal(e.store.row(projectId).head,head)
 const saved=run('material_masks.save',{...opts,name:'Wood',expectedVersion:review.version,fingerprint:review.result.fingerprint})
 const maskId=saved.result.maskId
 assert.equal(run('render.preview',{assetId,selection:true}).result.data,original)
 assert.equal(run('render.preview',{assetId}).result.data,before)
 assert.equal(raw('material_masks.save',{...opts,name:'Stale',expectedVersion:review.version,fingerprint:review.result.fingerprint}).ok,false)
 assert.equal(raw('transform.resize',{assetId,width:32,height:24}).ok,false)
 assert.equal(run('material_masks.activate',{assetId,maskId}).result.selectedPixels,12)
 run('draw.stroke',{assetId,layerId:opts.layerIds[0],kind:'rectangle',filled:true,color:'#935d34',points:[[0,0],[15,11]]})
 const painted=decode(Buffer.from(run('render.preview',{assetId}).result.data,'base64'))
 assert.deepEqual(get(painted,3,3),color('#935d34'))
 assert.deepEqual(get(painted,2,3),color('#664432'))
 assert.deepEqual(get(painted,8,7),color('#664432'))
 assert.deepEqual(get(painted,0,0),[0,0,0,0])
 run('history.undo')
 assert.equal(run('render.preview',{assetId}).result.data,before)
 run('history.undo')
 assert.equal(run('render.preview',{assetId,selection:true}).result.data,original)
 const port=run('project.export_file').result.data
 const {id:newId}=call('project.import_file',{data:port}).result
 assert.deepEqual(call('material_masks.list',{projectId:newId,assetId}).result.masks,saved.result.masks)
 const archive=run('editable_asset.export',{assetId}).result.data
 const prev=run('editable_asset.preview',{data:archive})
 const restored=run('editable_asset.restore',{data:archive,fingerprint:prev.result.fingerprint,expectedVersion:prev.version}).result.assetId
 assert.deepEqual(run('material_masks.list',{assetId:restored}).result.masks,saved.result.masks)
 assert.equal(run('material_masks.activate',{assetId:restored,maskId}).result.selectedPixels,12)
 assert.equal(run('render.preview',{assetId:restored}).result.data,before)
 run('material_masks.remove',{assetId,maskId});assert.equal(run('material_masks.list',{assetId}).result.masks.length,0)
 run('history.undo');assert.equal(run('material_masks.list',{assetId}).result.masks.length,1)
 const json=JSON.parse(Buffer.from(port,'base64')),bytes=Buffer.alloc(16*12*4);bytes[3]=12
 const key=digest(bytes);json.project.assets[assetId].materialMasks[0].mask=key;json.blobs[key]=bytes.toString('base64')
 assert.match(raw('project.import_file',{data:Buffer.from(JSON.stringify(json)).toString('base64')}).error.message,/Invalid named material mask/)
})
test('same-size recolor reuses canvas geometry; all-match and boolean operations are explicit',t=>{
 const {run,opts,assetId,select}=fixture(t)
 const all=run('material_masks.preview',{...opts,seeds:undefined})
 assert.equal(all.result.selectedPixels,24)
 select(0,0,4,4)
 const subtract=run('material_masks.preview',{...opts,combine:'subtract'})
 assert.equal(subtract.result.selectedPixels,12)
 const review=run('material_masks.preview',opts)
 const saved=run('material_masks.save',{...opts,name:'Wood',fingerprint:review.result.fingerprint,expectedVersion:review.version})
 run('palette.map_layers',{assetId,layerIds:opts.layerIds,mapping:[{from:'#664432',to:'#935d34'}]})
 assert.equal(run('material_masks.activate',{assetId,maskId:saved.result.maskId}).result.selectedPixels,16)
})

test('149 reviewed RGBs of a genuine external mangrove form one exact 384-pixel named mask; original limits and guards remain',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,o={})=>{const r=e.call(tool,o);assert.ok(r.ok,r.error?.message);return r}
 const read=name=>fs.readFileSync(new URL('../sample/reference-visible-surface/'+name,import.meta.url))
 const source=read('mangrove2.png'),native=decode(source),expected=decode(read('mangrove-reviewed-mask.png')),colors=new Set()
 let first
 for(let i=0;i<expected.data.length;i+=4)if(expected.data[i+3]){
  assert.equal(native.data[i+3],255)
  colors.add('#'+native.data.subarray(i,i+3).toString('hex'))
  first??=[(i/4)%native.w,Math.floor(i/(4*native.w))]
 }
 assert.equal(colors.size,149)
 assert.deepEqual([...colors],JSON.parse(read("organic-proof.json").toString("utf8")).reviewedColors)
 const {assetId,asset}=call('image.import',{name:'Reviewed CC0 mangrove',png:source.toString('base64')}).result
 const opts={assetId,layerIds:[asset.layers[0].id],colors:[...colors]},before=call('render.preview',{assetId}).result.data
 const oldHead=e.store.row('woodland').head
 const subset=opts.colors.slice(0,48),prior=call('material_masks.preview',{...opts,colors:subset}).result,priorMask=decode(Buffer.from(prior.mask,'base64'))
 let oldCount=0
 for(let i=0;i<native.data.length;i+=4){
  const match=native.data[i+3]===255&&subset.includes('#'+native.data.subarray(i,i+3).toString('hex'))
  assert.equal(priorMask.data[i+3],match?255:0)
  if(match)oldCount++
 }
 assert.equal(prior.selectedPixels,oldCount);assert.ok(oldCount<384)
 const review=call('material_masks.preview',opts)
 assert.equal(review.result.selectedPixels,384);assert.deepEqual(decode(Buffer.from(review.result.mask,'base64')),expected)
 assert.equal(e.store.row('woodland').head,oldHead)
 const overflow=Array.from({length:257},(_,i)=>'#'+i.toString(16).padStart(6,'0'))
 assert.equal(e.call('material_masks.preview',{...opts,colors:overflow}).ok,false)
 assert.equal(e.call('material_masks.save',{...opts,colors:overflow,name:'Too many',expectedVersion:review.version,fingerprint:review.result.fingerprint}).ok,false)
 assert.equal(e.store.row('woodland').head,oldHead)
 const saved=call('material_masks.save',{...opts,name:'Reviewed canopy',expectedVersion:review.version,fingerprint:review.result.fingerprint})
 assert.equal(saved.version,review.version+1);assert.equal(saved.result.masks.length,1);assert.equal(saved.result.masks[0].pixels,384)
 assert.equal(call('render.preview',{assetId}).result.data,before)
 assert.equal(e.call('material_masks.save',{...opts,name:'Stale',expectedVersion:review.version,fingerprint:review.result.fingerprint}).error.code,'CONFLICT')
 call('history.undo');assert.equal(call('material_masks.list',{assetId}).result.masks.length,0)
 call('selection.create_mask',{assetId,mode:'rectangle',x:first[0],y:first[1],width:1,height:1})
 call('protected_regions.save',{assetId,name:'Canopy highlight'})
 const guarded=call('material_masks.preview',opts)
 const mask=decode(Buffer.from(guarded.result.mask,'base64')),changed=Buffer.from(expected.data)
 changed.fill(0,(first[1]*native.w+first[0])*4,(first[1]*native.w+first[0])*4+4)
 assert.equal(guarded.result.selectedPixels,383);assert.deepEqual(mask.data,changed)
 assert.equal(call('render.preview',{assetId}).result.data,before)
})
