import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { decode, get, region } from '../core/raster.js'
test('transition preview has exact endpoints, interpolates poses and does not save', (t)=>{
  const e=new Engine(':memory:')
  t.after(()=>e.store.db.close())
  const call=(name,args)=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r.result}
  const {assetId}=call('asset.create',{name:'Transition',width:16,height:16})
  const {layerId}=call('layer.create',{assetId,name:'Sleeve'})
  call('draw.set_pixel',{assetId,layerId,x:3,y:5,color:'#ff0000'})
  call('skeleton.add_bone',{assetId,boneId:'root',offset:[8,8]})
  call('skeleton.bind_layer',{assetId,layerId,boneId:'root',pivot:[8,8]})
  call('timeline.frame',{assetId,index:0,action:'duplicate'})
  call('skeleton.pose',{assetId,index:1,boneId:'root',x:4})
  const before=e.store.load('woodland').p.assets[assetId]
  const version=e.store.row('woodland').version
  const a=call('timeline.preview_transition',{assetId,from:0,to:1,count:3})
  const strip=decode(Buffer.from(a.data,'base64'))
  assert.deepEqual(region(strip,0,0,16,16),e.store.render(before,0))
  assert.deepEqual(region(strip,32,0,16,16),e.store.render(before,1))
  assert.deepEqual(get(strip,21,5),[255,0,0,255])
  const fade=decode(Buffer.from(call('timeline.preview_transition',{assetId,from:0,to:1,count:3,mode:'crossfade'}).data,'base64'))
  assert.deepEqual(get(fade,19,5),[255,0,0,128])
  assert.equal(e.store.row('woodland').version,version)
  assert.deepEqual(e.store.load('woodland').p.assets[assetId],before)
})
