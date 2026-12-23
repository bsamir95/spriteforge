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
test('organic material is opt-in, deterministic, protects unpainted, avoids internal cell seams and preserves flagstone',()=>{
 const recipe={...safe,materials:['ssgg','ssvg','ffvg','ggvg']}
 const a=renderWorld(recipe),b=renderWorld({...recipe,materialArt:'classic'}),c=renderWorld({...recipe,materialArt:'organic'}),d=renderWorld({...recipe,materialArt:'organic'})
 const untouched=renderWorld(safe)
 assert.deepEqual(a.image,b.image);assert.deepEqual(c.image,d.image);assert.notDeepEqual(a.image,c.image);assert.deepEqual(a.routing,c.routing)
 const pad=a.metadata.originY
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  if(recipe.materials[y>>5][x>>5]==='g')assert.deepEqual(get(c.image,x,y+pad),get(untouched.image,x,y+pad))
  if(recipe.materials[y>>5][x>>5]==='f')assert.deepEqual(get(c.image,x,y+pad),get(a.image,x,y+pad))
 }
 // Two cells of soil share a boundary with no grass seam in the interior.
 for(let y=12;y<52;y++)for(const x of [31,32])assert.notDeepEqual(get(c.image,x,y+pad),get(untouched.image,x,y+pad))
})

test('landscape revision joins different materials without grass seams, keeps all rendering within painted cells',()=>{
 const recipe={...safe,elevation:{...safe.elevation,heights:Array(6).fill('000000')},materials:['gggggg','gssvvg','gssvvg','gffvvg','gffggg','gggggg'],materialArt:'landscape'}
 const a=renderWorld(recipe),b=renderWorld(recipe),base=renderWorld({...recipe,materials:undefined}),old=renderWorld({...recipe,materialArt:'organic'})
 assert.deepEqual(a.image,b.image);assert.deepEqual(a.routing,base.routing)
 assert.notDeepEqual(a.image,old.image)
 assert.notDeepEqual(a.image,renderWorld({...recipe,elevation:{...recipe.elevation,seed:recipe.elevation.seed+1}}).image)
 const pad=a.metadata.originY
 for(let y=0;y<192;y++)for(let x=0;x<192;x++)if(recipe.materials[y>>5][x>>5]==='g')assert.deepEqual(get(a.image,x,y+pad),get(base.image,x,y+pad))
 for(let y=48;y<80;y++) for(const x of [94,95,96,97])assert.notDeepEqual(get(a.image,x,y+pad),get(base.image,x,y+pad),'transition between soil and gravel should not show grass')
 for(let x=48;x<80;x++)for(const y of [94,95,96,97])assert.notDeepEqual(get(a.image,x,y+pad),get(base.image,x,y+pad),'transition between soil and paving should not show grass')
})

test('landscape material recipe round-trips through SDK and keeps the selected mode',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const recipe={...safe,materials:['ssvv','ssvv','ffgg','gggg'],materialArt:'landscape'}
 const p=await app.call('terrain.world.preview',{recipe})
 const saved=await app.call('terrain.world.save',{recipe,fingerprint:p.result.fingerprint,expectedVersion:p.version})
 const opened=await app.call('terrain.world.open',{assetId:saved.result.assetId})
 assert.equal(opened.result.data,p.result.data);assert.equal(opened.result.recipe.materialArt,'landscape')
})

test('tilled soil is a distinct field brush with world-space furrows and bounded native pixels',async t=>{
 const materials=['gggggg','gttttg','gttttg','gttttg','gggggg','gggggg']
 const recipe={...safe,elevation:{...safe.elevation,heights:Array(6).fill('000000')},materials,materialArt:'landscape'}
 const a=renderWorld(recipe),base=renderWorld({...recipe,materials:undefined}),other=renderWorld({...recipe,elevation:{...recipe.elevation,seed:recipe.elevation.seed+1}})
 assert.deepEqual(a.image,renderWorld(recipe).image);assert.notDeepEqual(a.image,other.image);assert.deepEqual(a.routing,base.routing)
 const pad=a.metadata.originY
 for(let y=0;y<192;y++)for(let x=0;x<192;x++)if(materials[y>>5][x>>5]!=='t')assert.deepEqual(get(a.image,x,y+pad),get(base.image,x,y+pad))
 // Horizontal furrow periodicity crosses 32px cell boundaries without grass seams.
 for(let x=40;x<150;x++)for(const y of [63,64,95,96])assert.notDeepEqual(get(a.image,x,y+pad),get(base.image,x,y+pad))
 for(const x of [49,63,64,96,127,128,145]){
  const ridge=get(a.image,x,67+pad),groove=get(a.image,x,64+pad)
  assert.ok(ridge[0]>groove[0]+20)
 }
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {result:edit}=await app.call('terrain.world.material_stroke',{recipe:safe,stroke:{kind:'tilled',points:[[1,1],[2,1]]}})
 assert.deepEqual(edit.recipe.materials,['gggg','gttg','gggg','gggg'])
 const saved=await app.call('terrain.world.save',{recipe:edit.recipe,fingerprint:edit.fingerprint,expectedVersion:(await app.call('workspace.inspect')).version})
 const opened=await app.call('terrain.world.open',{assetId:saved.result.assetId});assert.equal(opened.result.data,edit.data)
 await assert.rejects(app.call('terrain.world.material_stroke',{recipe:worldExample,stroke:{kind:'tilled',points:[[3,2],[12,6]]}}),/overlaps/)
})
