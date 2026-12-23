import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {bitmap,color,decode,get,png,set} from '../core/raster.js'
import {digest} from '../core/store.js'

function fixture(t){
  const e=new Engine(':memory:');t.after(()=>e.store.db.close())
  const call=(tool,o={})=>{const r=e.call(tool,o);assert.ok(r.ok,r.error?.message);return r}
  const {id:projectId}=call('project.create',{name:'Refined named masks'}).result
  const run=(tool,o={})=>call(tool,{projectId,...o})
  const raw=(tool,o={})=>e.call(tool,{projectId,...o})
  const b=bitmap(16,12)
  for(let y=2;y<6;y++)for(let x=2;x<6;x++)set(b,x,y,color('#664432'))
  for(let y=7;y<9;y++)for(let x=8;x<12;x++)set(b,x,y,color('#664432'))
  const {assetId,asset}=run('image.import',{name:'Refinement fixture',png:png(b).toString('base64')}).result
  const ver=()=>run('workspace.inspect').version
  const getMasks=()=>run('material_masks.list',{assetId}).result.masks
  const draw=(mode,points)=>run('selection.paint_mask',{assetId,mode,points})
  const select=(x,y,width,height)=>run('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
  const save=(name,seed)=>{
    const o={assetId,layerIds:[asset.layers[0].id],colors:['#664432'],seeds:[seed]}
    const p=run('material_masks.preview',o)
    return run('material_masks.save',{...o,name,expectedVersion:p.version,fingerprint:p.result.fingerprint}).result.maskId
  }
  const maskId=save('Wood',[3,3]),otherId=save('Detached wood',[9,7])
  const preview=()=>run('material_masks.update_preview',{assetId,maskId,expectedVersion:ver()})
  const apply=p=>run('material_masks.update_apply',{assetId,maskId,expectedVersion:p.version,fingerprint:p.result.fingerprint})
  const render=(selection=false)=>run('render.preview',{assetId,selection}).result.data
  const activate=()=>run('material_masks.activate',{assetId,maskId})
  return {e,call,run,raw,ver,projectId,assetId,maskId,otherId,getMasks,draw,select,preview,apply,render,activate}
}
test('reviewed pixel refinement updates same named mask atomically, preserves protected old membership and other mask',t=>{
 const {e,call,run,raw,ver,projectId,assetId,maskId,otherId,getMasks,draw,select,preview,apply,render,activate}=fixture(t)
 const before=render(),initial=getMasks()
 select(2,2,1,1);run('protected_regions.save',{assetId,name:'Old protected'})
 select(1,1,1,1);run('protected_regions.save',{assetId,name:'New protected'})
 assert.equal(activate().result.selectedPixels,15)
 draw('subtract',[[3,3],[4,3]])
 draw('add',[[8,7]])
 draw('add',[[1,1]])
 const draft=render(true),head=e.store.row(projectId).head,v=ver()
 const p=preview(),m=p.result
 assert.deepEqual([m.selectedPixels,m.addedPixels,m.removedPixels,m.retainedPixels,m.blockedPixels,m.protectedRetainedPixels],[15,1,2,14,2,1])
 assert.equal(ver(),v);assert.equal(e.store.row(projectId).head,head)
 assert.equal(render(true),draft);assert.equal(render(),before);assert.deepEqual(getMasks(),initial)
 const b=decode(Buffer.from(m.mask,'base64'))
 assert.deepEqual(get(b,2,2),[255,255,255,255])
 assert.deepEqual(get(b,1,1),[0,0,0,0])
 assert.deepEqual(get(b,3,3),[0,0,0,0]);assert.deepEqual(get(b,4,3),[0,0,0,0])
 assert.deepEqual(get(b,8,7),[255,255,255,255])
 assert.equal(raw('material_masks.update_apply',{assetId,maskId,expectedVersion:p.version,fingerprint:'0'.repeat(64)}).ok,false)
 const result=apply(p)
 assert.equal(result.version,v+1)
 assert.equal(result.result.maskId,maskId)
 const final=getMasks()
 assert.equal(final[0].name,initial[0].name);assert.equal(final[0].id,maskId)
 assert.equal(final[0].pixels,15)
 assert.deepEqual(final.find(x=>x.id===otherId),initial.find(x=>x.id===otherId))
 assert.equal(render(true),draft);assert.equal(render(),before)
 run('history.undo');assert.deepEqual(getMasks(),initial);assert.equal(render(true),draft)
 run('history.redo');assert.deepEqual(getMasks(),final)
 assert.equal(activate().result.selectedPixels,14)
 const port=run('project.export_file').result.data
 const imported=call('project.import_file',{data:port}).result.id
 assert.deepEqual(call('material_masks.list',{projectId:imported,assetId}).result.masks,final)
 assert.equal(call('material_masks.activate',{projectId:imported,assetId,maskId}).result.selectedPixels,14)
 const zip=run('editable_asset.export',{assetId}).result.data,review=run('editable_asset.preview',{data:zip})
 const restored=run('editable_asset.restore',{data:zip,fingerprint:review.result.fingerprint,expectedVersion:review.version}).result.assetId
 assert.deepEqual(run('material_masks.list',{assetId:restored}).result.masks,final)
 assert.equal(run('material_masks.activate',{assetId:restored,maskId}).result.selectedPixels,14)
 assert.equal(render(),before)
})
test('stale, missing, empty, non-binary and protected-only/no-op updates fail closed',t=>{
 const {raw,run,ver,assetId,maskId,preview,apply,activate,select,draw,getMasks}=fixture(t)
 const initial=getMasks()
 assert.equal(raw('material_masks.update_preview',{assetId,maskId,expectedVersion:ver()}).ok,false)
 activate()
 const unchanged=preview()
 assert.equal(unchanged.result.addedPixels+unchanged.result.removedPixels,0)
 assert.equal(raw('material_masks.update_apply',{assetId,maskId,expectedVersion:unchanged.version,fingerprint:unchanged.result.fingerprint}).ok,false)
 select(1,1,1,1);run('protected_regions.save',{assetId,name:'Protected attempt'})
 activate();draw('add',[[1,1]])
 const blocked=preview()
 assert.equal(blocked.result.blockedPixels,1)
 assert.equal(blocked.result.addedPixels+blocked.result.removedPixels,0)
 assert.equal(raw('material_masks.update_apply',{assetId,maskId,expectedVersion:blocked.version,fingerprint:blocked.result.fingerprint}).ok,false)
 activate()
 draw('add',[[8,7]])
 const stale=preview()
 draw('add',[[9,7]])
 assert.equal(raw('material_masks.update_apply',{assetId,maskId,expectedVersion:stale.version,fingerprint:stale.result.fingerprint}).ok,false)
 select(0,0,1,1);draw('subtract',[[0,0]])
 assert.match(raw('material_masks.update_preview',{assetId,maskId,expectedVersion:ver()}).error.message,/empty mask/)
 assert.deepEqual(getMasks(),initial)
 // Old project format accepts a partial-alpha selection; update refuses it.
 const project=JSON.parse(Buffer.from(run('project.export_file').result.data,'base64'))
 const bytes=Buffer.alloc(16*12*4);bytes[3]=127
 const key=digest(bytes);project.project.assets[assetId].selection=key;project.blobs[key]=bytes.toString('base64')
 const imported=run('project.import_file',{data:Buffer.from(JSON.stringify(project)).toString('base64')}).result.id
 const version=raw('workspace.inspect',{projectId:imported}).version
 assert.match(raw('material_masks.update_preview',{projectId:imported,assetId,maskId,expectedVersion:version}).error.message,/binary selection/)
})
