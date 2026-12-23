import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {renderWorld} from '../core/terrain-world.js'
import {studio} from '../sdk.js'
import {prepareWorldWaterMotion,worldWaterMotionFrame,worldWaterMotionAtlas} from '../core/world-water-motion.js'
import {digest} from '../core/store.js'
import {png,decode,region} from '../core/raster.js'
import {unzipSync} from 'fflate'
const mixed=JSON.parse(readFileSync(new URL('../scripts/fixtures/world-waterfall-recipe.json',import.meta.url))).recipe
test('integrated fall has deterministic projection, reserved source/basin and exact six-frame mask-bound motion',()=>{
 const w=renderWorld(mixed),p=prepareWorldWaterMotion(mixed),{frames}=worldWaterMotionAtlas(p)
 assert.deepEqual(renderWorld(w.recipe).image.data,w.image.data)
 assert.equal(w.metadata.waterfall.dropPixels,24)
 for(const y of [1,2])for(let i=y*32;i<(y+1)*32;i++)for(let x=64;x<96;x++)assert.equal(w.routing.data[(i*w.routing.w+x)*4],255)
 assert.ok(!w.metadata.links.some(edge=>edge.some(([x,y])=>x===2&&(y===1||y===2))))
 assert.equal(new Set(frames.map(f=>digest(f.data))).size,6)
 assert.deepEqual(worldWaterMotionFrame(p,6).data,frames[0].data)
 let changed=0
 for(const f of frames)for(let i=0;i<f.data.length;i+=4){
  if(!p.mask.data[i])assert.equal(f.data.readUInt32BE(i),w.image.data.readUInt32BE(i))
  else if(w.waterfall.prepared.fallMask.data[i]&&f.data.readUInt32BE(i)!==w.image.data.readUInt32BE(i))changed++
 }
 assert.ok(changed>0)
 assert.deepEqual(w.routing.data,p.world.routing.data)
})
test('fall only, invalid grid/drop, material/path and regular wet overlap',()=>{
 const only={...mixed,water:undefined}
 assert.equal(new Set(worldWaterMotionAtlas(prepareWorldWaterMotion(only)).frames.map(f=>digest(f.data))).size,6)
 assert.throws(()=>renderWorld({...mixed,elevation:{...mixed.elevation,relief:'organic'}}))
 assert.throws(()=>renderWorld({...mixed,waterfall:{...mixed.waterfall,upperCell:[3,1]}}))
 assert.throws(()=>renderWorld({...mixed,paths:[[{x:78,y:74,width:8},{x:85,y:85,width:8}]]}))
 assert.throws(()=>renderWorld({...mixed,materials:mixed.elevation.heights.map((r,i)=>i===2?'ggsggggggg':'g'.repeat(r.length))}))
 assert.throws(()=>renderWorld({...mixed,water:{rivers:[[[80,45,20],[80,100,20]]],lakes:[]}}))
})
test('SDK world preview motion/export share static bytes and exact projected masks without mutation',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const v=(await app.call('workspace.inspect')).version
 const a=(await app.call('terrain.world.preview',{recipe:mixed})).result
 const x=(await app.call('terrain.world.export',{recipe:mixed})).result
 const files=unzipSync(Buffer.from(x.data,'base64'));assert.equal(Buffer.from(files['world.png']).toString('base64'),a.data)
 assert.ok(files['waterfall-mask.png']&&files['fall-face-mask.png'])
 const b=(await app.call('terrain.world.motion_export',{recipe:mixed})).result
 const mf=unzipSync(Buffer.from(b.data,'base64'));assert.deepEqual(mf['routing-mask.png'],files['routing-mask.png'])
 const frame=(await app.call('terrain.world.motion_preview',{recipe:mixed,frame:3})).result
 const atlas=decode(Buffer.from(mf['world-motion.png'])),meta=JSON.parse(Buffer.from(mf['world-motion.json'])),f=meta.frames[3]
 assert.equal(png(region(atlas,f.x,f.y,f.width,f.height)).toString('base64'),frame.data)
 assert.equal((await app.call('workspace.inspect')).version,v)
})
test('optional waterfall art revision changes only projected water, retaining exact geometry and motion',()=>{
 const r=JSON.parse(readFileSync(new URL('../scripts/fixtures/world-waterfall-refined.json',import.meta.url))).recipe
 const old=renderWorld({...r,waterfall:{...r.waterfall,artRevision:1}}),p=prepareWorldWaterMotion(r),a=p.world
 assert.equal(a.metadata.waterfall.dropPixels,48)
 assert.ok(a.waterfall.prepared.connected.length>=20)
 assert.deepEqual(a.waterfall.prepared.mask.data,old.waterfall.prepared.mask.data)
 assert.deepEqual(a.routing.data,old.routing.data)
 assert.deepEqual(a.metadata.links,old.metadata.links)
 const {frames}=worldWaterMotionAtlas(p)
 assert.equal(new Set(frames.map(f=>digest(f.data))).size,6)
 assert.deepEqual(worldWaterMotionFrame(p,6).data,frames[0].data)
 let n=0
 for(let i=0;i<a.image.data.length;i+=4){
  if(a.waterfall.prepared.mask.data[i]===0)assert.equal(a.image.data.readUInt32BE(i),old.image.data.readUInt32BE(i))
  else if(a.image.data.readUInt32BE(i)!==old.image.data.readUInt32BE(i))n++
  for(const f of frames)if(!p.mask.data[i])assert.equal(f.data.readUInt32BE(i),a.image.data.readUInt32BE(i))
 }
 assert.ok(n>300)
 const implicit=renderWorld({...r,waterfall:{...r.waterfall,artRevision:undefined}})
 assert.deepEqual(implicit.image.data,old.image.data)
})
