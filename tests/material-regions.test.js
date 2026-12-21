import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine } from '../core/index.js'
import { bitmap, color, decode, get, png, set } from '../core/raster.js'

function start(t) {
  const e=new Engine(':memory:')
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const seed=(name,art)=>call('image.import',{name,png:png(art).toString('base64')}).result.asset
  return {e,call,seed}
}
const read=data=>decode(Buffer.from(data,'base64'))
function paint(image,x,y,w,h,ink){
  for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++) set(image,i,j,color(ink))
}
test('same color disconnected objects stay distinct, diagonal contact is not a join',t=>{
  const {e,call,seed}=start(t)
  const art=bitmap(24,18)
  paint(art,2,2,5,4,'#4466ab')
  paint(art,7,6,5,4,'#4466ab')
  paint(art,16,9,2,1,'#4466ab')
  const a=seed('Anonymous import',art), args={assetId:a.id,layerId:a.layers[0].id}
  const head=e.store.row('woodland').head
  const preview=call('material_regions.preview',args)
  assert.equal(e.store.row('woodland').head,head)
  assert.equal(preview.result.omittedPixels,2)
  assert.deepEqual(preview.result.regions.map(r=>r.material),['unknown','unknown'])
  assert.deepEqual(preview.result.regions.map(r=>r.pixels),[20,20])
  const before=call('render.preview',{assetId:a.id}).result.data
  const props={...args,regionId:preview.result.regions[1].id,fingerprint:preview.result.fingerprint,expectedVersion:preview.version}
  assert.equal(e.call('material_regions.select',{...props,fingerprint:'0'.repeat(64)}).error.code,'CONFLICT')
  const selected=call('material_regions.select',props)
  assert.equal(selected.version,preview.version+1)
  assert.equal(call('render.preview',{assetId:a.id}).result.data,before)
  const mask=read(call('render.preview',{assetId:a.id,selection:true}).result.data)
  for(let y=0;y<18;y++) for(let x=0;x<24;x++)
    assert.equal(get(mask,x,y)[3],x>=7&&x<12&&y>=6&&y<10?255:0)
  call('history.undo')
  assert.equal(call('asset.inspect',{assetId:a.id}).result.asset.hasSelection,false)
})

test('named layer is evidence, not inferred classification; changed layer invalidates a review',t=>{
  const {e,call,seed}=start(t)
  const art=bitmap(16,20)
  paint(art,2,4,6,8,'#4466ab')
  paint(art,8,4,2,8,'#518ed1')
  const a=seed('Glass | Bottles',art), args={assetId:a.id,layerId:a.layers[0].id}
  const p=call('material_regions.preview',args)
  assert.equal(p.result.activeMode,'connected')
  assert.equal(p.result.regions.length,1)
  assert.equal(p.result.regions[0].material,'glass')
  assert.equal(p.result.regions[0].evidence,'layer-name')
  call('layer.update',{...args,patch:{name:'Blue cabinet'}})
  const q=call('material_regions.preview',args)
  assert.equal(q.result.regions[0].material,'unknown')
  assert.notEqual(q.result.fingerprint,p.result.fingerprint)
  const next={...args,regionId:p.result.regions[0].id,fingerprint:p.result.fingerprint,expectedVersion:q.version}
  assert.equal(e.call('material_regions.select',next).error.code,'CONFLICT')
})
test('opaque color families isolate two colors against a contiguous wall; alpha stays intact',t=>{
  const {call,seed}=start(t)
  const art=bitmap(28,20)
  paint(art,0,0,28,20,'#302014')
  paint(art,3,3,5,6,'#a89828')
  paint(art,12,3,6,8,'#244894')
  paint(art,12,8,6,3,'#445fbb')
  const a=seed('Opaque colored parts',art),args={assetId:a.id,layerId:a.layers[0].id}
  const p=call('material_regions.preview',args)
  assert.equal(p.result.regions.length,3)
  assert.deepEqual(p.result.regions.map(r=>r.colorFamily),['muted-orange','blue','yellow'])
  assert.deepEqual(p.result.regions.map(r=>r.pixels),[482,48,30])
  for(const r of p.result.regions) assert.equal(r.material,'unknown')
  const blue=p.result.regions[1]
  const one=call('material_regions.preview',{...args,regionId:blue.id}).result
  assert.notEqual(one.data,p.result.data)
  const selected=call('material_regions.select',{...args,regionId:blue.id,fingerprint:one.fingerprint,expectedVersion:p.version})
  assert.equal(selected.result.region.pixels,48)
  const edited=(call('material_finish.preview',{...args,material:'glass',strength:100})).result
  const b=read(edited.before),f=read(edited.after)
  assert.ok(edited.changedPixels)
  for(let y=0;y<f.h;y++) for(let x=0;x<f.w;x++){
    assert.equal(get(b,x,y)[3],get(f,x,y)[3])
    if(x<12||x>=18||y<3||y>=11) assert.deepEqual(get(b,x,y),get(f,x,y))
  }
})

test('selection brush interpolates missing samples and only changes the mask',t=>{
  const {e,call,seed}=start(t)
  const art=bitmap(12,12)
  paint(art,0,0,12,12,'#4466ab')
  const a=seed('Selection brush',art), assetId=a.id
  call('selection.create_mask',{assetId,mode:'rectangle',x:2,y:2,width:4,height:4})
  const before=call('render.preview',{assetId}).result.data
  const selection=()=>read(call('render.preview',{assetId,selection:true}).result.data)
  call('selection.paint_mask',{assetId,mode:'subtract',points:[[2,3],[5,3]]})
  for(let x=2;x<=5;x++)assert.equal(get(selection(),x,3)[3],0)
  call('selection.paint_mask',{assetId,mode:'add',points:[[2,3],[5,3]]})
  for(let x=2;x<=5;x++)assert.equal(get(selection(),x,3)[3],255)
  assert.equal(e.call('selection.paint_mask',{assetId,mode:'add',points:[[100,100]]}).ok,false)
  assert.equal(call('render.preview',{assetId}).result.data,before)
})

test('muted blue-gray stone stays separate from blue water, and two reviewed regions can be added',t=>{
  const {call,seed}=start(t)
  const art=bitmap(24,20)
  paint(art,1,1,19,16,'#4b5062')
  paint(art,4,4,4,6,'#1f235f')
  paint(art,9,4,4,6,'#2a5fa8')
  const a=seed('Water and slate',art),args={assetId:a.id,layerId:a.layers[0].id}
  const p=call('material_regions.preview',args)
  assert.deepEqual(p.result.regions.map(r=>[r.colorFamily,r.pixels]),[['mid-neutral',256],['blue',24],['blue',24]])
  const choose=(proposal,index,combine)=>{
    const {regions,fingerprint}=proposal.result
    return call('material_regions.select',{...args,regionId:regions[index].id,combine,fingerprint,expectedVersion:proposal.version})
  }
  choose(p,1,'replace')
  const q=call('material_regions.preview',args)
  choose(q,2,'add')
  const mask=read(call('render.preview',{assetId:a.id,selection:true}).result.data)
  for(let y=0;y<20;y++) for(let x=0;x<24;x++)
    assert.equal(get(mask,x,y)[3],y>=4&&y<10&&((x>=4&&x<8)||(x>=9&&x<13))?255:0)
  call('history.undo')
  const undone=read(call('render.preview',{assetId:a.id,selection:true}).result.data)
  assert.equal(get(undone,5,5)[3],255)
  assert.equal(get(undone,10,5)[3],0)
})

test('vision packet validates reviewed labels by number without modifying project art',t=>{
  const {e,call,seed}=start(t)
  const art=bitmap(22,18)
  paint(art,2,2,6,6,'#4466ab')
  paint(art,13,5,4,7,'#a89828')
  const a=seed('Unlabelled external prop',art),args={assetId:a.id,layerId:a.layers[0].id}
  const before=call('render.preview',{assetId:a.id}).result.data
  const p=call('material_regions.analysis_packet',args)
  assert.ok(read(p.result.data).w>art.w)
  assert.deepEqual(p.result.regions.map(x=>x.number),[1,2])
  const review={...args,expectedVersion:p.version,fingerprint:p.result.fingerprint,
    labels:[{number:1,material:'water',component:'visible basin'}]}
  assert.equal(e.call('material_regions.review_labels',{...review,expectedVersion:undefined}).ok,false)
  assert.equal(e.call('material_regions.review_labels',{...review,labels:[{number:3,material:'water'}]}).ok,false)
  assert.equal(e.call('material_regions.review_labels',{...review,labels:[{number:1,material:'water'},{number:1,material:'glass'}]}).ok,false)
  assert.equal(e.call('material_regions.review_labels',{...review,fingerprint:'0'.repeat(64)}).error.code,'CONFLICT')
  const answer=call('material_regions.review_labels',review)
  assert.equal(answer.version,p.version)
  assert.equal(answer.result.assigned,1)
  assert.deepEqual(answer.result.regions.map(r=>r.material),['water','unknown'])
  assert.equal(answer.result.regions[0].evidence,'client-suggestion')
  assert.equal(call('render.preview',{assetId:a.id}).result.data,before)
  assert.ok(!call('asset.inspect',{assetId:a.id}).result.asset.hasSelection)
  call('selection.create_mask',{assetId:a.id,mode:'alpha'})
  assert.equal(e.call('material_regions.review_labels',review).error.code,'CONFLICT')
})

test('packet numbers stay inside each tile even on a one-pixel-wide reference', t=>{
  const {call,seed}=start(t)
  const art=bitmap(1,19)
  paint(art,0,0,1,19,'#4466ab')
  const a=seed('Extremely narrow prop',art)
  const r=call('material_regions.analysis_packet',{assetId:a.id,layerId:a.layers[0].id}).result
  const sheet=read(r.data),cell=sheet.w/4
  assert.ok(cell>=30)
  for(let y=4;y<=17;y++) for(let x=0;x<sheet.w;x++){
    const [red,green,blue]=get(sheet,x,y)
    if(red===245&&green===240&&blue===229)assert.ok(x%cell>=3&&x%cell<=cell-4)
  }
})

test('reviewed expansion only reaches adjacent approved visible pixels, and is undone in one step',t=>{
  const {e,call,seed}=start(t),art=bitmap(16,16)
  const bark='#371712',light='#4f2c1c',leaf='#028034'
  paint(art,2,4,2,2,bark)
  paint(art,4,5,2,1,light)
  paint(art,6,5,1,1,leaf)
  paint(art,7,5,1,1,bark)
  paint(art,6,6,1,1,bark)
  paint(art,4,6,1,1,bark)
  set(art,5,6,[79,44,28,190])
  paint(art,10,5,2,1,bark)
  const a=seed('Anonymous tree',art),assetId=a.id
  const mask=()=>read(call('render.preview',{assetId,selection:true}).result.data)
  const source=call('render.preview',{assetId}).result.data
  const args={assetId,layerId:a.layers[0].id,swatches:[bark,light]}
  assert.equal(e.call('material_regions.expand_preview',args).ok,false)
  call('selection.create_mask',{assetId,mode:'rectangle',x:2,y:4,width:2,height:2})
  const startMask=mask()
  const trial=call('material_regions.expand_preview',{...args,maxAddedPixels:1})
  assert.equal(trial.result.exceedsLimit,true)
  assert.equal(trial.result.addedPixels,0)
  assert.deepEqual(mask().data,startMask.data)
  assert.equal(e.call('material_regions.expand_select',{...args,maxAddedPixels:1,
    fingerprint:trial.result.fingerprint,expectedVersion:trial.version}).ok,false)
  const p=call('material_regions.expand_preview',args)
  assert.deepEqual([p.result.selectedBefore,p.result.seedPixels,p.result.addedPixels,p.result.selectedAfter],[4,4,3,7])
  assert.equal(p.version,trial.version)
  assert.equal(e.call('material_regions.expand_select',{...args,fingerprint:p.result.fingerprint}).ok,false)
  assert.equal(e.call('material_regions.expand_select',{...args,fingerprint:'0'.repeat(64),expectedVersion:p.version}).error.code,'CONFLICT')
  const commit=call('material_regions.expand_select',{...args,fingerprint:p.result.fingerprint,expectedVersion:p.version})
  assert.equal(commit.version,p.version+1)
  const expanded=mask()
  for(const [x,y,want] of [[2,4,255],[4,5,255],[5,5,255],[4,6,255],[5,6,0],[6,5,0],[6,6,0],[7,5,0],[10,5,0]])
    assert.equal(get(expanded,x,y)[3],want)
  assert.equal(call('render.preview',{assetId}).result.data,source)
  assert.equal(e.call('material_regions.expand_select',{...args,fingerprint:p.result.fingerprint,expectedVersion:p.version}).error.code,'CONFLICT')
  call('history.undo')
  assert.deepEqual(mask().data,startMask.data)
  assert.equal(call('render.preview',{assetId}).result.data,source)
})
