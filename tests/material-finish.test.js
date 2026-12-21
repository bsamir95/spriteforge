import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { bitmap, decode, get, hex, png, set } from '../core/raster.js'

function fixture(t) {
  const e=new Engine(':memory:')
  t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{
    const r=e.call(tool,args)
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const art=bitmap(32,24)
  const ink=[68,102,171,255], partial=[68,102,171,128]
  for(let y=4;y<19;y++) for(let x=4;x<13;x++) {
    set(art,x,y,x===4?partial:ink)
    set(art,x+15,y,ink)
  }
  const {asset}=call('image.import',{name:'Two identical swatches',png:png(art).toString('base64')}).result
  const layerId=asset.layers[0].id
  const target={assetId:asset.id,layerId,material:'glass',light:'top-left',strength:100}
  const render=(assetId=asset.id)=> call('render.preview',{assetId}).result.data
  const select=()=>call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:3,y:3,width:11,height:17})
  return {e,call,target,render,select,asset}
}
const read=data=>decode(Buffer.from(data,'base64'))

test('review then copy: scope, partial alpha, locked palette, provenance and undo',t=>{
  const {e,call,target,render,select,asset}=fixture(t)
  const palette=['#202b50','#344579','#4466ab','#518ed1','#64bdeb','#74d7d4']
  call('style.update',{patch:{palette,locked:true}})
  assert.match(e.call('material_finish.preview',target).error.message,/Select/)
  const selection=select()
  const original=render()
  const beforeHead=e.store.row('woodland')
  const review=call('material_finish.preview',target)
  assert.equal(review.version,selection.version)
  assert.equal(e.store.row('woodland').head,beforeHead.head)
  assert.equal(review.result.before,original)
  assert.ok(review.result.changedPixels>0)
  assert.equal(e.call('material_finish.apply',{...target,fingerprint:review.result.fingerprint}).ok,false)
  assert.equal(e.call('material_finish.apply',{...target,fingerprint:'0'.repeat(64),expectedVersion:review.version}).error.code,'CONFLICT')
  const copy=call('material_finish.apply',{...target,fingerprint:review.result.fingerprint,expectedVersion:review.version})
  assert.equal(copy.version,review.version+1)
  assert.notEqual(copy.result.assetId,asset.id)
  assert.equal(copy.result.asset.materialFinish.material,'glass')
  assert.equal(render(copy.result.assetId),review.result.after)
  assert.equal(render(),original)
  const o=read(original), a=read(review.result.after)
  for(let y=0;y<a.h;y++) for(let x=0;x<a.w;x++){
    const was=get(o,x,y), is=get(a,x,y)
    assert.equal(is[3],was[3])
    if(x<3 || x>13 || y<3 || y>19) assert.deepEqual(is,was)
    else if(is[3]===255) assert.ok(palette.includes(hex(is)))
  }
  const portable=call('project.export_file').result.data
  const loaded=call('project.import_file',{data:portable}).result.id
  assert.equal(call('render.preview',{projectId:loaded,assetId:copy.result.assetId}).result.data,review.result.after)
  assert.equal(call('asset.inspect',{projectId:loaded,assetId:copy.result.assetId}).result.asset.materialFinish.material,'glass')
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId:copy.result.assetId}).ok,false)
  assert.equal(render(),original)
})
test('material profiles and direction differ; stale review cannot save',t=>{
  const {e,call,target,select,asset}=fixture(t)
  select()
  const proposals=['wood','metal','glass'].map(material=>call('material_finish.preview',{...target,material}))
  assert.equal(new Set(proposals.map(p=>p.result.after)).size,3)
  const right=call('material_finish.preview',{...target,light:'top-right'})
  assert.notEqual(right.result.after,proposals[2].result.after)
  call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:19,y:5,width:7,height:6})
  assert.equal(e.call('material_finish.apply',{...target,fingerprint:proposals[2].result.fingerprint,
    expectedVersion:proposals[2].version}).error.code,'CONFLICT')
  call('selection.create_mask',{assetId:asset.id,mode:'rectangle',x:0,y:0,width:2,height:2})
  assert.match(e.call('material_finish.preview',target).error.message,/No visible pixels/)
})
test('composite preview respects top layer occlusion and creates no invisible copy',t=>{
  const {e,call,target,select,asset}=fixture(t)
  select()
  const {layerId}=call('layer.create',{assetId:asset.id,name:'Opaque cover'}).result
  call('draw.stroke',{assetId:asset.id,layerId,kind:'rectangle',filled:true,color:'#33293d',points:[[3,3],[13,19]]})
  const review=call('material_finish.preview',target)
  assert.ok(review.result.changedLayerPixels>0)
  assert.equal(review.result.changedPixels,0)
  assert.equal(review.result.before,review.result.after)
  assert.match(e.call('material_finish.apply',{...target,expectedVersion:review.version,fingerprint:review.result.fingerprint}).error.message,/visibly/)
  assert.equal(e.store.row('woodland').version,review.version)
})
