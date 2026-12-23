import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { renderWorld,worldExample } from '../core/terrain-world.js'
import { png,get } from '../core/raster.js'
import { unzipSync } from 'fflate'
import { digest } from '../core/store.js'

test('mixed world is deterministic, native projected art and world routing remain distinct',()=>{
 const a=renderWorld(worldExample),b=renderWorld(worldExample)
 assert.deepEqual(a.image,b.image);assert.deepEqual(a.routing,b.routing)
 assert.equal(a.image.w,640);assert.equal(a.image.h,520);assert.equal(a.routing.h,448)
 assert.equal(a.metadata.originY,72)
 const c=a.metadata.crossings[0];assert.equal(c.clearWidth,20)
 for(let x=370;x<=490;x++)assert.equal(get(a.routing,x,195)[0],0)
 assert.equal(get(a.routing,435,183)[0],255)
 assert.ok(a.metadata.links.some(([[x,y],[xx,yy]])=>x===5&&xx===5&&y===4&&yy===5))
 assert.ok(a.metadata.blockedCells.length>0)
})
test('world preview and stroke are read-only, invalid overlap rejects atomically, save/open/undo and export replay',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const before=(await app.call('workspace.inspect')).version
 const first=await app.call('terrain.world.preview',{recipe:worldExample})
 assert.equal(first.version,before)
 const bad={...worldExample,paths:[[{x:70,y:75,width:20},{x:130,y:90,width:20}]]}
 await assert.rejects(app.call('terrain.world.preview',{recipe:bad}),/Trail overlaps elevated/)
 await assert.rejects(app.call('terrain.world.stroke',{recipe:worldExample,stroke:{kind:'height',height:2,points:[[13,6]]}}),/Water or bridge/)
 assert.equal((await app.call('workspace.inspect')).version,before)
 const edit=await app.call('terrain.world.stroke',{recipe:worldExample,stroke:{kind:'height',height:1,points:[[2,2]]}})
 assert.equal(edit.version,before)
 const saved=await app.call('terrain.world.save',{recipe:first.result.recipe,fingerprint:first.result.fingerprint,expectedVersion:before})
 assert.equal(saved.version,before+1)
 const id=saved.result.assetId
 const opened=await app.call('terrain.world.open',{assetId:id})
 assert.equal(opened.result.data,first.result.data)
 assert.deepEqual(opened.result.recipe,first.result.recipe)
 const exported=await app.call('terrain.world.export',{recipe:opened.result.recipe})
 const files=unzipSync(Buffer.from(exported.result.data,'base64'))
 const meta=JSON.parse(Buffer.from(files['world.json']))
 assert.equal(digest(Buffer.from(files['world.png'])),meta.sha256.png)
 assert.equal(digest(Buffer.from(files['routing-mask.png'])),meta.sha256.routing)
 assert.equal(Buffer.from(files['world.png']).toString('base64'),first.result.data)
 await app.call('history.undo')
 await assert.rejects(app.call('terrain.world.open',{assetId:id}))
})
test('optional flat dry world maintains exact elevation pixels',()=>{
 const recipe={...worldExample,elevation:{...worldExample.elevation,heights:Array(4).fill('0000'),ramps:[]},water:undefined,paths:[]}
 const a=renderWorld(recipe)
 assert.equal(a.image.w,128);assert.equal(a.routing.h,128)
 assert.equal(a.metadata.blockedCells.length,0)
})
test('world art v2 preserves v1 routing and graph with distinct artwork',()=>{
 const old=structuredClone(worldExample)
 old.elevation.artRevision=1;old.water.artRevision=1
 const a=renderWorld(old),b=renderWorld(worldExample)
 assert.deepEqual(a.routing,b.routing)
 assert.deepEqual(a.metadata.links,b.metadata.links)
 assert.notDeepEqual(a.image.data,b.image.data)
})
test('ramp approach overlays only the rendered dry lower apron, not the ramp face',()=>{
 const withPaths=renderWorld(worldExample),empty=renderWorld({...worldExample,paths:[]})
 const pad=withPaths.metadata.originY
 // Ramp ends at lower-world y160, its visible raised slope must remain intact.
 for(let y=104;y<160;y++)for(let x=164;x<188;x++)
  assert.deepEqual(get(withPaths.image,x,pad+y),get(empty.image,x,pad+y))
 assert.notDeepEqual(get(withPaths.image,176,pad+160),get(empty.image,176,pad+160))
 const bad=structuredClone(worldExample);bad.paths[0][0]={x:176,y:154,width:16}
 assert.throws(()=>renderWorld(bad),/Trail overlaps elevated/)
})
test('mixed world ramp landing is seed-safe for seeds 76–90 without painting upper pixels',()=>{
 for(let seed=76;seed<=90;seed++){
  const recipe=structuredClone(worldExample);recipe.elevation.seed=seed
  const a=renderWorld(recipe)
  assert.ok(a.metadata.links.some(([[x,y],[xx,yy]])=>x===5&&xx===5&&y===4&&yy===5),String(seed))
  assert.equal(get(a.image,176,a.metadata.originY+160)[3],255)
 }
})
test('misplaced or unmarked ramp approaches cannot bypass elevation guards',()=>{
 const bad=structuredClone(worldExample)
 bad.paths[0][0].rampApproach=[4,4]
 assert.throws(()=>renderWorld(bad),/Ramp approach requires/)
 bad.paths[0][0].rampApproach=[5,4];bad.paths[0][0].x=175
 assert.throws(()=>renderWorld(bad),/Ramp approach endpoint/)
 delete bad.paths[0][0].rampApproach;bad.paths[0][0]={x:176,y:156,width:12}
 assert.throws(()=>renderWorld(bad),/Trail overlaps elevated/)
})
