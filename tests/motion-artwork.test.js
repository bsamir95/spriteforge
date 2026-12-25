import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {decode,region} from '../core/raster.js'
import {unzipSync} from 'fflate'

const call=(e,t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result}
function character(e,name,ink){
 const {assetId,asset}=call(e,'asset.create',{name,width:24,height:24})
 const body=asset.layers[0].id,prop=call(e,'layer.create',{assetId,name:'Object'}).layerId
 const go=(t,x)=>call(e,t,{assetId,...x})
 go('draw.stroke',{layerId:body,kind:'line',points:[[8,12],[11,12]],color:ink})
 go('draw.stroke',{layerId:prop,kind:'line',points:[[13,12],[15,12]],color:ink})
 go('skeleton.add_bone',{boneId:'root',offset:[8,12]})
 go('skeleton.bind_layer',{layerId:body,boneId:'root',pivot:[8,12]})
 go('timeline.clip',{tag:'Idle',direction:'right',loop:true})
 return {assetId,body,prop,go}
}
function fixture(e){
 const s=character(e,'Donor','#ab834b'),t=character(e,'Target','#446699')
 for(let i=1;i<=3;i++){
  s.go('timeline.frame',{index:i-1,action:'insert'})
  s.go('timeline.frame',{index:i,action:'update',tag:'action',duration:60+i*30,event:'step-'+i})
  s.go('skeleton.pose',{index:i,boneId:'root',x:i-1})
 }
 s.go('draw.set_pixel',{layerId:s.prop,frame:1,x:15,y:11,color:'#eeca56'})
 s.go('timeline.keyframe',{layerId:s.prop,index:1,x:2,y:-1,opacity:.75})
 s.go('timeline.cel',{layerId:s.prop,index:2,from:1,op:'link'})
 s.go('timeline.layer_order',{index:1,layerId:s.body,referenceId:s.prop,position:'front'})
 s.go('timeline.clip',{tag:'action',direction:'right',loop:false,order:[2,1,2,3]})
 t.go('draw.set_pixel',{layerId:t.body,frame:0,x:10,y:11,color:'#c45ab7'})
 t.go('draw.set_pixel',{layerId:t.prop,frame:0,x:14,y:11,color:'#c45ab7'})
 t.go('timeline.keyframe',{layerId:t.prop,index:0,x:-1,opacity:.4})
 const args={assetId:t.assetId,sourceAssetId:s.assetId,tags:['action'],targetFrame:0}
 const layerPairs=[{sourceLayerId:s.body,targetLayerId:t.body},{sourceLayerId:s.prop,targetLayerId:t.prop}]
 return {s,t,args,layerPairs}
}

test('explicit hybrid pack transfers local chosen raster, placement, base fallback and detached links only; old artwork remains editable and independent',()=>{
 const e=new Engine(':memory:')
 try{
  const {s,t,args,layerPairs}=fixture(e),read=()=>e.store.load('woodland'),get=id=>read().p.assets[id],before=get(t.assetId),donor=get(s.assetId),version=read().row.version
  const artwork={layerPairs:layerPairs.slice(1)}
  const defaultPreview=call(e,'timeline.preview_motion_pack',{...args,artwork})
  assert.equal(defaultPreview.eventReview.blocked,true);assert.equal(defaultPreview.eventReview.affectedEventOccurrences,4)
  assert.equal(e.call('timeline.apply_motion_pack',{...args,artwork,reviewToken:defaultPreview.reviewToken,expectedVersion:version}).ok,false)
  const p=call(e,'timeline.preview_motion_pack',{...args,artwork,eventPolicy:'strip-affected'})
  assert.equal(p.eventReview.strippedOccurrences,4)
  assert.equal(p.artwork.explicitFrameCels,2);assert.equal(p.artwork.baseFallbackCels,1);assert.equal(p.artwork.detachedSourceCelLinks,2)
  assert.equal(p.donorArtworkTransferred,true);assert.ok(p.rows[0].warnings.includes('partial-artwork-transfer'));assert.ok(p.rows[0].warnings.includes('donor-layer-order-not-copied'))
  const bad=[
   {...args,artwork:{layerPairs:[...layerPairs,layerPairs[0]]}},
   {...args,artwork:{layerPairs:artwork.layerPairs,copyLayerOrder:true}},
   {...args,artwork:{layerPairs:[{sourceLayerId:s.body,targetLayerId:t.prop}]}},
   {...args,artwork:{layerPairs:[{sourceLayerId:'missing',targetLayerId:t.prop}]}},
   {...args,artwork,retarget:{boneMap:[{sourceBoneId:'root',targetBoneId:'root'}]}},
  ]
  for(const a of bad){assert.equal(e.call('timeline.preview_motion_pack',a).ok,false);assert.equal(read().row.version,version)}
  const checked={...args,artwork,eventPolicy:'strip-affected',reviewToken:p.reviewToken,expectedVersion:version}
  assert.equal(e.call('timeline.apply_motion_pack',{...checked,artwork:{layerPairs}}).error.code,'CONFLICT')
  assert.equal(read().row.version,version)
  call(e,'timeline.apply_motion_pack',checked)
  const a=get(t.assetId)
  assert.deepEqual(get(s.assetId),donor);assert.deepEqual(a.frames[0],before.frames[0]);assert.deepEqual(a.skeleton,before.skeleton);assert.deepEqual(a.layers,before.layers)
  const row=p.rows[0];assert.equal(row.destinationOrder[0],row.destinationOrder[2])
  for(const f of row.frames){
   const d=donor.frames[f.sourceIndex].overrides[s.prop]??{},actual=a.frames[f.index].overrides[t.prop]
   assert.equal(a.frames[f.index].event,undefined)
   assert.equal(actual.pixels,d.pixels??donor.layers.find(l=>l.id===s.prop).pixels);assert.equal(actual.celLink,undefined)
   for(const k of ['x','y','opacity'])assert.equal(actual[k],d[k])
   assert.deepEqual(a.frames[f.index].overrides[t.body],before.frames[0].overrides[t.body])
   assert.deepEqual(e.store.render(a,f.index,t.prop),e.store.render(donor,f.sourceIndex,s.prop))
  }
  const sourceHash=get(s.assetId).frames[1].overrides[s.prop].pixels
  t.go('draw.set_pixel',{layerId:t.prop,frame:row.frames[0].index,x:15,y:9,color:'#ff0000'})
  assert.deepEqual(get(s.assetId),donor);assert.equal(get(s.assetId).frames[1].overrides[s.prop].pixels,sourceHash)
  assert.deepEqual(get(t.assetId).frames[0],before.frames[0])
 }finally{e.store.db.close()}
})
test('complete mapping copies effective full layer order; portable and both engine output pixels exactly match donor for copied frames',()=>{
 const e=new Engine(':memory:')
 try{
  const {s,t,args,layerPairs}=fixture(e),get=id=>e.store.load('woodland').p.assets[id],source=get(s.assetId),before=get(t.assetId)
  const artwork={layerPairs,copyLayerOrder:true},p=call(e,'timeline.preview_motion_pack',{...args,artwork})
  assert.equal(p.artwork.completeMapping,true);assert.ok(!p.rows[0].warnings.includes('donor-layer-order-not-copied'));assert.equal(p.eventReview.affectedEventOccurrences,0);assert.equal(p.eventReview.blocked,false)
  call(e,'timeline.apply_motion_pack',{...args,artwork,reviewToken:p.reviewToken,expectedVersion:p.reviewedVersion})
  const target=get(t.assetId);assert.deepEqual(target.frames[0],before.frames[0])
  for(const f of p.rows[0].frames){assert.deepEqual(e.store.render(target,f.index),e.store.render(source,f.sourceIndex));assert.equal(target.frames[f.index].event,source.frames[f.sourceIndex].event)}
  const archive=call(e,'project.export_file',{assetIds:[t.assetId]})
  const pid=call(e,'project.import_file',{data:archive.data}).id,reopened=e.store.load(pid).p.assets[t.assetId]
  assert.deepEqual({...reopened,projectId:target.projectId},target)
  for(const engine of ['godot','phaser']){
   const pack=unzipSync(Buffer.from(call(e,'export.engine',{ids:[t.assetId],engine}).data,'base64')),atlas=decode(Buffer.from(pack['atlas.png']))
   for(const c of JSON.parse(Buffer.from(pack['animations.json'])))for(const f of c.frames)
     assert.deepEqual(region(atlas,...f.rect),e.store.render(target,f.index))
  }
 }finally{e.store.db.close()}
})
test('hybrid preview refuses protected layers, incompatible placement/pivots, attachments and stale approvals',()=>{
 const e=new Engine(':memory:')
 try{
  const {s,t,args,layerPairs}=fixture(e),read=()=>e.store.load('woodland'),artwork={layerPairs,copyLayerOrder:true}
  const blocked=(regex)=>{const head=read().row.version,old=structuredClone(read().p)
    const p=e.call('timeline.preview_motion_pack',{...args,artwork});assert.equal(p.ok,false);assert.match(p.error.message,regex)
    assert.equal(read().row.version,head);assert.deepEqual(read().p,old)}
  t.go('layer.update',{layerId:t.prop,patch:{locked:true}});blocked(/Unlock the layer/)
  t.go('layer.update',{layerId:t.prop,patch:{locked:false}});t.go('layer.update',{layerId:t.prop,patch:{x:1}});blocked(/identical base placement/)
  t.go('layer.update',{layerId:t.prop,patch:{x:0}})
  t.go('skeleton.bind_layer',{layerId:t.body,boneId:'root',pivot:[9,12]});blocked(/identical rigid binding/)
  t.go('skeleton.bind_layer',{layerId:t.body,boneId:'root',pivot:[8,12]})
  t.go('layer.attach',{layerId:t.prop,parentId:t.body,socket:[7,9],grip:[9,9]});blocked(/without meshes, legacy joints, native contours or sockets/)
  t.go('layer.detach',{layerId:t.prop})
  const p=call(e,'timeline.preview_motion_pack',{...args,artwork})
  t.go('draw.set_pixel',{layerId:t.body,frame:0,x:9,y:11,color:'#553399'})
  assert.equal(e.call('timeline.apply_motion_pack',{...args,artwork,expectedVersion:p.reviewedVersion,reviewToken:p.reviewToken}).error.code,'CONFLICT')
 }finally{e.store.db.close()}
})
