import test from 'node:test'
import assert from 'node:assert/strict'
import { renderElevation, elevationGraph, elevationExample, elevationRecipe } from '../core/elevation-pilot.js'
import { png, get, decode } from '../core/raster.js'
import { studio } from '../sdk.js'

test('elevation recipe validates rectangle, levels and unique one-level south ramps',()=>{
  assert.throws(()=>elevationRecipe({...elevationExample,heights:['00','000']}))
  assert.throws(()=>elevationRecipe({...elevationExample,ramps:[[0,0]]}))
  assert.throws(()=>elevationRecipe({...elevationExample,ramps:[[6,4],[6,4]]}))
  assert.throws(()=>elevationRecipe({...elevationExample,heights:['00','20','00'],ramps:[[0,1]]}))
})
test('travel graph allows equal levels and only authored cardinal one-step ramps',()=>{
  const recipe={version:1,rise:18,seed:1,heights:['011','000'],ramps:[[1,0]]}
  const g=elevationGraph(recipe)
  const edges=g.links.map(JSON.stringify)
  assert.ok(edges.includes('[[1,0],[1,1]]'))
  assert.ok(edges.includes('[[1,0],[2,0]]'))
  assert.ok(!edges.includes('[[2,0],[2,1]]'))
  assert.ok(!edges.includes('[[0,0],[1,0]]'))
  assert.ok(!edges.includes('[[0,1],[1,0]]'))
})
test('projected face occupies the exposed elevation drop; ramp removes rock face',()=>{
  const r={version:1,rise:18,seed:7,heights:['11','00'],ramps:[]}
  const a=renderElevation(r), b=renderElevation({...r,ramps:[[0,0]]})
  assert.equal(a.image.w,64)
  assert.equal(a.image.h,118)
  const faceY=54-18+32+6
  assert.equal(get(a.image,16,faceY)[3],255)
  assert.notDeepEqual(get(a.image,16,faceY),get(b.image,16,faceY))
  assert.deepEqual(get(a.image,48,faceY),get(b.image,48,faceY))
  assert.deepEqual(a.metadata.anchors[0].pixel,[16,52])
  assert.deepEqual(b.metadata.anchors[0].pixel,[16,61])
})
test('native output is deterministic and SDK preview is byte-identical',async()=>{
  const a=renderElevation(elevationExample)
  assert.deepEqual(png(a.image),png(renderElevation(elevationExample).image))
  assert.notDeepEqual(png(a.image),png(renderElevation({...elevationExample,rock:'sandstone'}).image))
  const client=studio({database:':memory:'})
  try {
    const {result}=await client.call('terrain.elevation.preview',{recipe:elevationExample})
    assert.deepEqual(Buffer.from(result.data,'base64'),png(a.image))
    assert.deepEqual(result.metadata.links,a.metadata.links)
  } finally {client.close()}
})

import { createHash } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { organicElevationField } from '../core/elevation-pilot.js'
test('organic mode rounds boundaries, protects connector cells and retains exact legacy output',()=>{
  const legacy=renderElevation(elevationExample)
  assert.equal(createHash('sha256').update(png(legacy.image)).digest('hex'),'fd1d22024e7313bb3b4bf4c5cab35b6f9e3e32ff3333ec80ae383bbfdac06850')
  const recipe={...elevationExample,relief:'organic'}
  const f=organicElevationField(recipe), a=renderElevation(recipe)
  assert.deepEqual(a.metadata.links,legacy.metadata.links)
  assert.deepEqual(png(a.image),png(renderElevation(recipe).image))
  let edges=0,off=0
  for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++){
    const v=f.levels[y*f.width+x]
    if(x&&v!==f.levels[y*f.width+x-1]){edges++;if(x%32)off++}
    if(y&&v!==f.levels[(y-1)*f.width+x]){edges++;if(y%32)off++}
    if(x%32===16&&y%32===16) assert.equal(v,+recipe.heights[y>>5][x>>5])
    if(recipe.ramps.some(([cx,cy])=>x>>5===cx&&(y>>5===cy||y>>5===cy+1))) assert.equal(v,+recipe.heights[y>>5][x>>5])
  }
  assert.ok(off/edges>.75)
  for(let x=0;x<a.image.w;x++){
    let found=false
    for(let y=0;y<a.image.h;y++){
      const alpha=get(a.image,x,y)[3]
      if(alpha)found=true
      if(found)assert.equal(alpha,255,'No interior projected raster holes')
    }
  }
})
test('organic preview can be saved as separate editable raster with source metadata',async()=>{
  const database=join(mkdtempSync(join(tmpdir(),'elevation-save-')),'studio.sqlite')
  let client=studio({database})
  const recipe={...elevationExample,relief:'organic'}
  try{
    const preview=await client.call('terrain.elevation.preview',{recipe})
    await assert.rejects(client.call('terrain.elevation.save',{recipe,fingerprint:'0'.repeat(64),expectedVersion:preview.version}))
    const saved=await client.call('terrain.elevation.save',{recipe,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
    assert.equal(saved.result.asset.elevationSource.fingerprint,preview.result.fingerprint)
    assert.deepEqual(saved.result.asset.elevationSource.recipe,recipe)
    assert.equal(saved.result.asset.layers.length,1)
    assert.equal(saved.result.asset.width,448)
    assert.equal(saved.result.asset.height,456)
    const assetId=saved.result.assetId
    client.close()
    client=studio({database})
    const exported=await client.call('export.asset',{assetId,format:'png'})
    assert.deepEqual(decode(Buffer.from(exported.result.data,'base64')).data,decode(Buffer.from(preview.result.data,'base64')).data)
    const inspected=await client.call('asset.inspect',{assetId})
    assert.deepEqual(inspected.result.asset.elevationSource.recipe,recipe)
  } finally{client.close()}
})

import { editElevationStroke } from '../core/elevation-pilot.js'
test('brush interpolates and deduplicates cells, radius clips at map edges, erase and fill respect connectivity',()=>{
  const r={version:1,rise:18,seed:4,heights:['00000','00000','00000','00000','00000'],ramps:[]}
  const line=editElevationStroke(r,{kind:'height',height:1,points:[[0,0],[4,0],[0,0]]})
  assert.deepEqual(line.recipe.heights,['11111','00000','00000','00000','00000'])
  assert.equal(line.selectedCells,5)
  assert.equal(line.changedCells,5)
  const disk=editElevationStroke(r,{kind:'height',height:2,points:[[0,0]],radius:2})
  assert.deepEqual(disk.recipe.heights,['22200','22000','20000','00000','00000'])
  assert.equal(disk.selectedCells,6)
  const split={...r,heights:['11011','11011','00000','11011','11011']}
  const fill=editElevationStroke(split,{kind:'height',height:3,points:[[0,0]],selection:'fill'})
  assert.deepEqual(fill.recipe.heights,['33011','33011','00000','11011','11011'])
  const erase=editElevationStroke(fill.recipe,{kind:'erase',points:[[0,0]],selection:'fill'})
  assert.deepEqual(erase.recipe.heights,['00011','00011','00000','11011','11011'])
  assert.deepEqual(r.heights,['00000','00000','00000','00000','00000'])
})
test('brush invalidating a ramp rejects atomically, explicit removal allows repaint',()=>{
  const r={version:1,rise:18,seed:4,heights:['110','000','000'],ramps:[[0,0]]}
  const original=JSON.stringify(r)
  assert.throws(()=>editElevationStroke(r,{kind:'height',height:2,points:[[0,0],[1,0]]}),/exactly one level/)
  assert.equal(JSON.stringify(r),original)
  assert.throws(()=>editElevationStroke(r,{kind:'ramp',points:[[1,0],[2,0]]}),/exactly one level/)
  assert.throws(()=>editElevationStroke(r,{kind:'erase',points:[[3,0]]}),/outside/)
  assert.throws(()=>editElevationStroke(r,{kind:'erase',points:[[0,0],[1,0]],selection:'fill'}),/one point/)
  const removed=editElevationStroke(r,{kind:'remove-ramp',points:[[0,0]]})
  assert.equal(removed.recipe.ramps.length,0)
  const added=editElevationStroke(removed.recipe,{kind:'ramp',points:[[1,0]]})
  assert.deepEqual(added.recipe.ramps,[[1,0]])
})
test('SDK brush preview leaves project version untouched and save advances exactly one revision',async()=>{
  const client=studio({database:':memory:'})
  const recipe={...elevationExample,relief:'organic'}
  try{
    const original=await client.call('terrain.elevation.preview',{recipe})
    await assert.rejects(client.call('terrain.elevation.stroke',{recipe,stroke:{kind:'height',height:3,points:[[6,6],[7,6]]}}))
    const stroke=await client.call('terrain.elevation.stroke',{recipe,stroke:{kind:'height',height:1,points:[[0,2],[0,4]],radius:1}})
    assert.equal(stroke.version,original.version)
    assert.ok(stroke.result.changedCells>0)
    const replay=await client.call('terrain.elevation.preview',{recipe:stroke.result.recipe})
    assert.equal(replay.result.data,stroke.result.data)
    const save=await client.call('terrain.elevation.save',{recipe:stroke.result.recipe,fingerprint:stroke.result.fingerprint,expectedVersion:stroke.version})
    assert.equal(save.version,stroke.version+1)
    assert.deepEqual(save.result.asset.elevationSource.recipe,stroke.result.recipe)
  }finally{client.close()}
})

test('organic art revision 2 preserves graph, projection and legacy opacity exactly',()=>{
  const old=renderElevation({...elevationExample,relief:'organic'})
  const explicit=renderElevation({...elevationExample,relief:'organic',artRevision:1})
  const next=renderElevation({...elevationExample,relief:'organic',artRevision:2})
  assert.deepEqual(old.image.data,explicit.image.data)
  assert.notDeepEqual(old.image.data,next.image.data)
  assert.deepEqual(next.metadata,old.metadata)
  assert.deepEqual(next.image.data,renderElevation({...elevationExample,relief:'organic',artRevision:2}).image.data)
  for(let i=3;i<old.image.data.length;i+=4)assert.equal(next.image.data[i],old.image.data[i])
  assert.throws(()=>renderElevation({...elevationExample,artRevision:2}))
})
