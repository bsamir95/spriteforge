import test from 'node:test'
import assert from 'node:assert/strict'
import { gif } from '../core/pack.js'
import { bitmap,set } from '../core/raster.js'
import { Engine } from '../core/index.js'

test('GIF encoding never reads bytes outside the native RGBA buffer view',()=>{
  const image=bitmap(8,8)
  for(let y=1;y<7;y++)for(let x=1;x<7;x++)set(image,x,y,(x+y)%2?[81,64,54,255]:[241,203,160,255])
  set(image,3,3,[35,41,50,127]);set(image,4,4,[35,41,50,128])
  const asset={frames:[{duration:90}]},encode=image=>gif([{image,asset,frame:0}],1)
  const expected=encode(image)
  for(const offset of [0,4,16]){
    // Deliberate unrelated opaque RGBA preceding/following the raster window:
    // identical raster pixels must produce identical GIF bytes.
    const backing=Buffer.alloc(image.data.length+64,0xff)
    image.data.copy(backing,offset)
    const data=backing.subarray(offset,offset+image.data.length)
    const before=Buffer.from(backing)
    assert.deepEqual(encode({...image,data}),expected)
    assert.deepEqual(backing,before,'read-only GIF export')
  }
})
test('actual export.asset native GIF stable with cached render and nonzero byte offsets',()=>{
  const e=new Engine(':memory:')
  const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
  try{
    const assetId=call('asset.create',{name:'GIF buffer regression',width:32,height:32,category:'Characters'}).assetId
    const layerId=call('asset.inspect',{assetId}).asset.layers[0].id
    for(const [x,y,c]of [[2,2,'#514036'],[3,2,'#f1cba0'],[5,4,'#232932']])call('draw.set_pixel',{assetId,layerId,x,y,color:c})
    call('timeline.frame',{assetId,index:0,action:'update',tag:'walk',duration:90})
    call('timeline.frame',{assetId,index:0,action:'insert'})
    call('timeline.frame',{assetId,index:1,action:'update',tag:'walk',duration:110})
    call('draw.set_pixel',{assetId,layerId,frame:1,x:3,y:3,color:'#ad7950'})
    call('timeline.clip',{assetId,tag:'walk',direction:'right',loop:true})
    const request={assetId,format:'gif',tag:'walk',scale:1}
    // Deterministic isolation of cached Buffer window even if Node's allocation
    // pool or render-cache budget varies across platforms.
    const original=e.store.render.bind(e.store)
    e.store.render=(...args)=>{const b=original(...args);return {...b,data:Uint8Array.from(b.data)}}
    const baseline=call('export.asset',request)
    e.store.render=original
    call('render.preview',{assetId,frame:0})
    call('render.preview',{assetId,frame:1})
    // Emulate a cache-returned pooled view deterministically. Real warm render
    // caches can return either an exact allocation or a pooled subarray.
    e.store.render=(...args)=>{const b=original(...args),backing=Buffer.alloc(b.data.length+64,0xff);backing.set(b.data,16);return {...b,data:backing.subarray(16,16+b.data.length)}}
    assert.equal(call('export.asset',request).data,baseline.data)
    assert.equal(call('export.asset',request).data,baseline.data)
    const before=call('export.asset',{...request,scale:4}).data
    assert.equal(call('export.asset',{...request,scale:4}).data,before)
  }finally{e.store.db.close()}
})
