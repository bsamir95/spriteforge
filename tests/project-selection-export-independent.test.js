import assert from 'node:assert/strict'
import test from 'node:test'
import {Engine} from '../core/index.js'

const call=(e,tool,args={})=>{
 const r=e.call(tool,args)
 assert.ok(r.ok,tool+': '+r.error?.message)
 return r.result
}
const unpack=r=>JSON.parse(Buffer.from(r.data,'base64').toString())
function fixture(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const projectId=call(e,'project.create',{name:'Closure adversarial fixtures'}).id
 const c=(name,args={})=>call(e,name,{...args,projectId})
 const change=fn=>{const {p,row}=e.store.load(projectId);fn(p);e.store.save(p,row,'adversarial fixture')}
 const state=()=>({
  ...e.store.load(projectId),
  tables:Object.fromEntries(['projects','revisions','blobs','audit'].map(k=>[k,e.store.db.prepare('SELECT count(*) AS n FROM '+k).get().n]))
 })
 const add=(id,color='#b48d5f')=>{
  const a=c('asset.create',{id,name:id,width:32,height:32}).asset
  c('draw.set_pixel',{assetId:a.id,layerId:a.layers[0].id,x:3,y:3,color})
  return a
 }
 const reject=assetIds=>{const before=state();const r=e.call('project.export_file',{projectId,assetIds});assert.equal(r.ok,false,JSON.stringify(assetIds));assert.deepEqual(state(),before);return r.error}
 return {e,c,change,state,add,reject,projectId}
}

test('selected editable scene closes implicit dependencies and global style, drops unrelated blobs/presets, and is read-only and deterministic',t=>{
 const {e,c,change,state,add,reject,projectId}=fixture(t)
 const prop=add('prop'),ref=add('style-reference','#ab8811'),master=add('master','#cd2481'),base=add('prop-source','#43c67a'),omitted=add('omitted-only','#abcd23')
 const settings={radius:24,requestedCount:4,minSpacing:20,seed:42,maxNeighborDistance:96,allowedTerrain:['0']}
 const materialSettings={baseColors:['#927454'],spacing:6,rotation:90,variation:'mirror-xy',seed:7,margin:1}
 const mat=(name,a)=>c('material_brush_preset.save',{name,sourceAssetId:a.id,sourceLayerId:a.layers[0].id,sourceRect:{x:2,y:2,width:3,height:3},settings:materialSettings}).preset
 const matKeep=mat('Keep material stale',prop),matDrop=mat('Drop material unrelated',omitted)
 const prem=(name,a)=>c('scene.prop_brush_preset.save',{name,members:[{assetId:a.id,anchor:[16,16]}],settings}).preset
 const keep=prem('Keep stale',prop),drop=prem('Drop unrelated',omitted)
 c('draw.set_pixel',{assetId:prop.id,layerId:prop.layers[0].id,x:4,y:3,color:'#ef7c26'})
 assert.equal(c('scene.prop_brush_preset.get',{presetId:keep.id}).preset.status,'stale')
 assert.equal(c('material_brush_preset.get',{presetId:matKeep.id}).preset.status,'stale')
 const map=c('tileset.save',{name:'Native map',materialPair:'grass-soil',grid:['0000','0110','0110','0000']})
 const scene=c('scene.stage.save',{name:'Scene',scene:{mapId:map.assetId,props:[{assetId:prop.id,x:40,y:60}],spawn:[0,0],blocked:[]}})
 change(p=>{
  p.assets[scene.assetId].references=[]
  p.assets[map.assetId].references=[]
  p.assets[prop.id].references=[base.id]
  p.assets[master.id].approved=true
  p.assets[master.id].status='Approved'
  p.style.references=[ref.id];p.style.masters=[master.id]
 })
 c('style.update',{patch:{rules:{nativeGrid:true,lighting:{direction:'upper-left'}}}})
 const full=c('project.export_file'),before=state()
 const selected=c('project.export_file',{assetIds:[scene.assetId,prop.id]})
 const reverse=c('project.export_file',{assetIds:[prop.id,scene.assetId]})
 assert.deepEqual(reverse,selected)
 assert.deepEqual(state(),before)
 const expected=[scene.assetId,map.assetId,map.atlasId,prop.id,base.id,ref.id,master.id].sort()
 assert.deepEqual(selected.selection.retainedAssetIds,expected)
 const pack=unpack(selected),original=unpack(full)
 assert.deepEqual(Object.keys(pack.project.assets).sort(),expected)
 assert.deepEqual(Object.keys(pack.project).sort(),Object.keys(original.project).sort())
 assert.deepEqual(pack.project.style,original.project.style)
 assert.deepEqual(pack.project.propBrushPresets,original.project.propBrushPresets.filter(p=>p.id===keep.id))
 assert.ok(!pack.project.propBrushPresets.some(p=>p.id===drop.id))
 assert.deepEqual(pack.project.materialBrushPresets,original.project.materialBrushPresets.filter(p=>p.id===matKeep.id))
 assert.ok(!pack.project.materialBrushPresets.some(p=>p.id===matDrop.id))
 assert.equal(selected.selection.omittedPropBrushPresetCount,1)
 assert.equal(selected.selection.omittedMaterialBrushPresetCount,1)
 assert.ok(!pack.blobs[original.project.assets[omitted.id].layers[0].pixels])
 assert.ok(selected.selection.portableBytes<Buffer.from(full.data,'base64').length)
 for(const id of expected)assert.deepEqual(pack.project.assets[id],original.project.assets[id])
 assert.deepEqual(c('project.export_file'),full)
 assert.equal(full.selection,undefined)
 const other=new Engine(':memory:');t.after(()=>other.store.db.close())
 const dest=call(other,'project.import_file',{data:selected.data}).id
 assert.equal(call(other,'scene.stage.preview',{projectId:dest,assetId:scene.assetId}).data,c('scene.stage.preview',{assetId:scene.assetId}).data)
 const reopened=call(other,'scene.prop_brush_preset.get',{projectId:dest,presetId:keep.id}).preset
 assert.equal(reopened.status,'stale')
 assert.deepEqual(reopened,c('scene.prop_brush_preset.get',{presetId:keep.id}).preset)
 const matReopened=call(other,'material_brush_preset.get',{projectId:dest,presetId:matKeep.id}).preset
 assert.equal(matReopened.status,'stale')
 assert.deepEqual(matReopened,c('material_brush_preset.get',{presetId:matKeep.id}).preset)
 assert.equal(c('workspace.inspect').id,projectId)
 change(p=>{p.assets[scene.assetId].sceneStage.props[0].assetId='missing-prop'})
 reject([scene.assetId])
 change(p=>{p.assets[scene.assetId].sceneStage.props[0].assetId=prop.id;p.assets[scene.assetId].sceneStage.futureSchema='unsupported'})
 reject([scene.assetId])
})

test('direction sets require distinct canonical reciprocal membership, with proven detached duplicate lineage',t=>{
 const {c,add,change,reject}=fixture(t)
 const views=['down','left','right','up'].map(x=>add(x).id)
 const group={id:'four-view',members:Object.fromEntries(views.map(x=>[x,x]))}
 change(p=>{for(const id of views)p.assets[id].directionSet=structuredClone(group)})
 const d=c('asset.duplicate',{assetId:'down'}).assetId
 const dd=c('asset.duplicate',{assetId:d}).assetId
 assert.deepEqual(c('project.export_file',{assetIds:[dd]}).selection.retainedAssetIds,[...views,d,dd].sort())
 change(p=>{p.assets[dd].source='Manual'})
 reject([dd])
 change(p=>{p.assets[dd].source='Duplicate';p.assets[dd].references=[dd]})
 reject([dd])
 change(p=>{p.assets[dd].references=[d];p.assets.left.directionSet.members.up='right'})
 reject(['down'])
 change(p=>{p.assets.left.directionSet=structuredClone(group);p.assets.right.directionSet.id='different'})
 reject(['down'])
 change(p=>{p.assets.right.directionSet=structuredClone(group);delete p.assets.up})
 reject(['down'])
})

test('unknown selected schema, stale dependency IDs and duplicate/unknown roots fail closed; omitted asset extensions are ignored',t=>{
 const {c,add,change,reject}=fixture(t)
 add('root');add('unknown')
 reject([]);reject(['root','root']);reject(['nonexistent'])
 change(p=>{p.assets.unknown.futureMetadata={assetId:'missing'}})
 assert.deepEqual(c('project.export_file',{assetIds:['root']}).selection.retainedAssetIds,['root'])
 reject(['unknown'])
 change(p=>{p.assets.root.references=['missing']})
 reject(['root'])
 change(p=>{p.assets.root.references=[];p.assets.root.generator={nested:{assetId:'missing'}}})
 reject(['root'])
 change(p=>{delete p.assets.root.generator;p.assets.root.atlasId='missing'})
 reject(['root'])
 change(p=>{delete p.assets.root.atlasId;p.assets.root.frames[0].futureMetadata={foo:'bar'}})
 reject(['root'])
 change(p=>{delete p.assets.root.frames[0].futureMetadata;p.style.references=['missing']})
 reject(['root'])
 change(p=>{p.style.references=[];let nested={leaf:true};for(let i=0;i<100;i++)nested={next:nested};p.assets.root.generator=nested})
 reject(['root'])
 change(p=>{delete p.assets.root.generator;p.futureProjectMetadata={dependency:'missing'}})
 reject(['root'])
})
