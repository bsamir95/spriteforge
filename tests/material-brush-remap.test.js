import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {decode} from '../core/raster.js'
import {Engine} from '../core/index.js'
function fixture(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(id,tool,args={})=>{const r=e.call(tool,{projectId:id,...args});assert.ok(r.ok,r.error?.message);return r}
 const pid=call('woodland','project.create',{name:'Portable source'}).result.id
 const target=call('woodland','project.create',{name:'Remap target'}).result.id
 const {assetId,asset}=call(pid,'asset.create',{name:'Two color stamp',width:8,height:6}).result
 const layerId=asset.layers[0].id
 call(pid,'draw.stroke',{assetId,layerId,points:[[2,2],[4,2]],kind:'pencil',color:'#79563f'})
 call(pid,'draw.stroke',{assetId,layerId,points:[[4,3],[5,3]],kind:'pencil',color:'#b58c5e'})
 const preset=call(pid,'material_brush_preset.save',{name:'Native oak brush',sourceAssetId:assetId,sourceLayerId:layerId,sourceRect:{x:1,y:1,width:6,height:4},settings:{baseColors:['#8d6849','#79563f'],spacing:4}}).result.preset
 const data=call(pid,'material_brush_preset.export',{presetId:preset.id}).result.data
 call(target,'style.update',{patch:{palette:['#84584b','#b29b81','#55746d'],locked:true}})
 const mapping=[{from:'#79563f',to:'#84584b'},{from:'#b58c5e',to:'#b29b81'},{from:'#8d6849',to:'#55746d'}]
 return {e,call,pid,target,data,mapping,assetId,preset}
}
test('explicit remap portable brush is reviewed, native alpha exact, source unchanged and round-trips',t=>{
 const f=fixture(t),{e,call,pid,target,data,mapping,preset}=f
 const i=call(target,'material_brush_preset.inspect_file',{data}).result
 assert.equal(i.width,6);assert.equal(i.height,4);assert.equal(i.sourceColors.length,3)
 assert.equal(e.call('material_brush_preset.import',{projectId:target,data}).ok,false)
 const old=e.store.row(target).head
 const input={data,name:'Muted oak brush',mapping}
 const p=call(target,'material_brush_preset.remap_preview',input)
 assert.equal(e.store.row(target).head,old)
 assert.equal(p.result.metrics.changedPixels,5)
 const b=decode(Buffer.from(p.result.before,'base64')),a=decode(Buffer.from(p.result.after,'base64'))
 assert.equal(b.w,a.w);assert.equal(b.h,a.h)
 for(let at=0;at<b.data.length;at+=4){
  assert.equal(b.data[at+3],a.data[at+3])
  if(b.data[at+3]){const src='#'+b.data.subarray(at,at+3).toString('hex');assert.equal('#'+a.data.subarray(at,at+3).toString('hex'),mapping.find(m=>m.from===src).to)}
 }
 const result=call(target,'material_brush_preset.remap_import',{...input,expectedVersion:p.version,fingerprint:p.result.fingerprint})
 const row=result.result.preset,source=result.result.assetId
 assert.equal(row.status,'ready');assert.deepEqual(row.settings.baseColors,['#55746d','#84584b'])
 assert.equal(call(target,'render.preview',{assetId:source}).result.data,p.result.after)
 assert.equal(call(pid,'material_brush_preset.export',{presetId:preset.id}).result.data,data)
 const saved=call(target,'project.export_file').result.data
 const reopened=call('woodland','project.import_file',{data:saved}).result.id
 assert.equal(call(reopened,'material_brush_preset.get',{presetId:row.id}).result.preset.status,'ready')
 const exported=call(target,'material_brush_preset.export',{presetId:row.id}).result.data
 const doc=JSON.parse(Buffer.from(exported,'base64'))
 assert.deepEqual(doc.settings.baseColors,row.settings.baseColors);assert.equal(doc.source.width,6)
 call(target,'history.undo');assert.equal(call(target,'material_brush_preset.list').result.total,0)
 assert.equal(e.call('asset.inspect',{projectId:target,assetId:source}).ok,false)
})
test('incomplete, duplicate, unused, unauthorized palette, malformed or stale review is atomic',t=>{
 const {e,call,target,data,mapping}=fixture(t)
 const head=e.store.row(target).head
 for(const m of [mapping.slice(0,2),[...mapping,mapping[0]],[...mapping,{from:'#ffffff',to:'#84584b'}],mapping.map((r,i)=>i? r:{...r,to:'#ffffff'})]){
  const r=e.call('material_brush_preset.remap_preview',{projectId:target,data,mapping:m})
  assert.equal(r.ok,false);assert.equal(e.store.row(target).head,head)
 }
 const p=call(target,'material_brush_preset.remap_preview',{data,mapping})
 const changed=mapping.map((r,i)=>i===0?{...r,to:'#b29b81'}:r)
 assert.equal(e.call('material_brush_preset.remap_import',{projectId:target,data,mapping:changed,expectedVersion:p.version,fingerprint:p.result.fingerprint}).ok,false)
 assert.equal(e.store.row(target).head,head)
 assert.equal(e.call('material_brush_preset.remap_import',{projectId:target,data,mapping,fingerprint:p.result.fingerprint}).ok,false)
 assert.equal(e.store.row(target).head,head)
 call(target,'project.update',{name:'Other revision'})
 assert.equal(e.call('material_brush_preset.remap_import',{projectId:target,data,mapping,expectedVersion:p.version,fingerprint:p.result.fingerprint}).ok,false)
 assert.equal(call(target,'material_brush_preset.list').result.total,0)
 const invalid=JSON.parse(Buffer.from(data,'base64'));invalid.source.fingerprint='0'.repeat(64)
 assert.equal(e.call('material_brush_preset.inspect_file',{projectId:target,data:Buffer.from(JSON.stringify(invalid)).toString('base64')}).ok,false)
})
