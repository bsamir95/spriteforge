import test from 'node:test'
import assert from 'node:assert/strict'
import { renderElevation, elevationGraph, elevationExample, elevationRecipe } from '../core/elevation-pilot.js'
import { png, get } from '../core/raster.js'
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
