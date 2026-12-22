import test from 'node:test'
import assert from 'node:assert/strict'
import { renderWorld,worldExample } from '../core/terrain-world.js'
import { studio } from '../sdk.js'
import { get } from '../core/raster.js'
const safe={...worldExample,elevation:{...worldExample.elevation,heights:Array(4).fill('0000'),ramps:[]},water:undefined,paths:[]}
test('legacy absent/empty materials produce exact same native pixels; materials deterministic and routing unchanged',()=>{
 const a=renderWorld(safe),b=renderWorld({...safe,materials:Array(4).fill('gggg')})
 assert.deepEqual(a.image,b.image)
 const r={...safe,materials:['ssgg','ssvg','ffvg','ggvg']}
 const c=renderWorld(r); assert.deepEqual(c.image,renderWorld(r).image);assert.notDeepEqual(c.image,a.image);assert.deepEqual(c.routing,a.routing)
 for(let y=0;y<128;y++)for(let x=0;x<128;x++)if(r.materials[y>>5][x>>5]==='g')assert.deepEqual(get(a.image,x,y+a.metadata.originY),get(c.image,x,y+c.metadata.originY))
})
test('material stroke and fill preview, invalid atomic rejection, save/open replay, erase restores legacy',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const before=(await app.call('workspace.inspect')).version
 const first=await app.call('terrain.world.preview',{recipe:safe})
 const {result:filled,version}=await app.call('terrain.world.material_stroke',{recipe:safe,stroke:{kind:'soil',points:[[0,0]],selection:'fill'}})
 assert.equal(version,before);assert.equal(filled.changedCells,16)
 assert.ok(filled.recipe.materials.every(r=>r==='ssss'))
 const {result:edt}=await app.call('terrain.world.material_stroke',{recipe:filled.recipe,stroke:{kind:'flagstone',points:[[1,1],[1,3]]}})
 assert.equal(edt.changedCells,3)
 const saved=await app.call('terrain.world.save',{recipe:edt.recipe,fingerprint:edt.fingerprint,expectedVersion:before})
 const opened=await app.call('terrain.world.open',{assetId:saved.result.assetId})
 assert.equal(opened.result.data,edt.data);assert.deepEqual(opened.result.recipe,JSON.parse(JSON.stringify(edt.recipe)))
 const {result:erased}=await app.call('terrain.world.material_stroke',{recipe:filled.recipe,stroke:{kind:'grass',points:[[0,0]],selection:'fill'}})
 assert.equal(erased.data,first.result.data)
 assert.ok(!erased.recipe.materials)
 const current=(await app.call('workspace.inspect')).version
 await assert.rejects(app.call('terrain.world.material_stroke',{recipe:worldExample,stroke:{kind:'gravel',points:[[3,2],[12,6]]}}),/overlaps/)
 assert.equal((await app.call('workspace.inspect')).version,current)
})
test('painted material cannot be moved beneath new terrain or water',()=>{
 const rows=worldExample.elevation.heights.map(r=>'g'.repeat(r.length));rows[2]='ggsggggggggggggggggg'
 assert.throws(()=>renderWorld({...worldExample,materials:rows}),/overlaps/)
})
