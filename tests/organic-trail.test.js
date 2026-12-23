import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { trailGrid } from '../scripts/fixtures/terrain-variety.js'
test('organic soil uses opt-in revision nine, five seam-safe surfaces each, and replay through ZIP',async()=>{
  const app=studio({database:':memory:'})
  try {
    const call=async (name,args)=>(await app.call(name,args)).result
    const args={materialPair:'grass-soil-organic',seed:271,grid:trailGrid()}
    const a=await call('tileset.preview',args)
    assert.equal(a.tileset.recipe.rendererRevision,9)
    assert.ok(Number.isInteger(a.tileset.backgroundTileId))
    assert.equal(a.tileset.waterTileId,undefined)
    assert.equal(a.validation.status,'Passed')
    assert.equal(a.validation.combinations,256)
    assert.equal(a.validation.seams,0)
    assert.equal(a.validation.variants.seams,0)
    assert.equal(a.validation.variants.distinctGrass,5)
    assert.equal(a.validation.variants.distinctSoil,5)
    const replay=await call('tileset.preview',{recipe:a.tileset.recipe,grid:args.grid})
    assert.deepEqual(a.map.sha256,replay.map.sha256)
    const b=await call('tileset.preview',{...args,seed:272})
    assert.notEqual(a.map.sha256.rgba,b.map.sha256.rgba)
    assert.equal(b.validation.status,'Passed')
    const saved=await call('tileset.save',args)
    const reopened=await call('tileset.preview',{assetId:saved.assetId})
    assert.deepEqual(reopened.map.sha256,a.map.sha256)
    assert.deepEqual(reopened.tileset.recipe,a.tileset.recipe)
    const exported=await call('tileset.export',{assetId:saved.assetId})
    assert.deepEqual((await call('tileset.import',{data:exported.data})).map.sha256,a.map.sha256)
    assert.equal((await call('tileset.preview',{...args,materialPair:'grass-soil'})).tileset.recipe.rendererRevision,7)
  }finally{await app.close()}
})
