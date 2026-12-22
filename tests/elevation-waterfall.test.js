import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {prepareWaterfall,waterfallFrame,waterfallAtlas} from '../core/elevation-waterfall.js'
import {waterfallExample} from '../core/elevation-waterfall-tools.js'
import {digest} from '../core/store.js'
import {region,png,decode} from '../core/raster.js'
import {unzipSync} from 'fflate'
test('validated waterfall uses actual projected cliff face and wet source and basin; exact outside-mask preservation',()=>{
 for(const levels of [1,2]){
  const r=structuredClone(waterfallExample)
  r.elevation.heights[1]='0'+String(levels).repeat(3)+'0'
  const p=prepareWaterfall(r)
  assert.equal(p.drop,levels)
  assert.equal(p.faceBottom-p.faceTop,levels*r.elevation.rise)
  assert.equal(p.faceTop,64+r.elevation.rise*3-levels*r.elevation.rise)
  assert.equal(p.faceBottom,64+r.elevation.rise*3)
  const {frames,atlas}=waterfallAtlas(p)
  assert.equal(new Set(frames.map(f=>digest(f.data))).size,6)
  assert.deepEqual(waterfallFrame(p,6).data,frames[0].data)
  for(const [j,f] of frames.entries()){
   let n=0
   assert.deepEqual(region(atlas,j%3*f.w,Math.floor(j/3)*f.h,f.w,f.h).data,f.data)
   for(let i=0;i<f.data.length;i+=4){
    if(p.mask.data[i]===0)assert.equal(f.data.readUInt32BE(i),p.base.data.readUInt32BE(i))
    if(p.fallMask.data[i]===255){assert.equal(p.mask.data[i],255);n++}
   }
   assert.equal(n,p.connected.length*levels*r.elevation.rise)
  }
 }
})
test('reject flat terrain, wrong direction, ramp overlap, missing basin, unsupported relief, mismatched world dimensions and occlusion',()=>{
 const patch=(elevation={},water={},upperCell=[2,1])=>({...waterfallExample,elevation:{...waterfallExample.elevation,...elevation},water:{...waterfallExample.water,...water},upperCell})
 for(const r of [
   patch({heights:['00000','00000','00000','00000','00000']}),
   patch({heights:['00000','03330','00000','00000','00000']}),
   patch({ramps:[[2,1]]}),
   patch({}, {rivers:[[[80,43,16],[80,46,16]]]}),
   patch({relief:'organic'}),
   patch({}, {width:192}),
   patch({heights:['00000','01110','00000','00200','00000']}),
   patch({}, {}, [1,1])
 ]) assert.throws(()=>prepareWaterfall(r))
})
test('SDK preview/export exact atlas frame and masks, no project revision',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const version=(await app.call('workspace.inspect')).version
 const preview=(await app.call('terrain.elevation.waterfall_preview',{frame:4})).result
 const exp=(await app.call('terrain.elevation.waterfall_export',{})).result
 const files=unzipSync(Buffer.from(exp.data,'base64')),m=JSON.parse(Buffer.from(files['waterfall.json']))
 const f=m.frames[4],sheet=decode(Buffer.from(files['waterfall.png']))
 assert.equal(png(region(sheet,f.x,f.y,f.width,f.height)).toString('base64'),preview.data)
 assert.equal(digest(Buffer.from(files['fall-mask.png'])),m.fallMaskSha256)
 assert.equal(digest(Buffer.from(files['projected-water-mask.png'])),m.maskSha256)
 assert.equal((await app.call('workspace.inspect')).version,version)
})
