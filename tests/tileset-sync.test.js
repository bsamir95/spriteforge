import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { decode, get } from '../core/raster.js'
import { makeTextures } from '../scripts/fixtures/editable-terrain-scene/materials.js'

const bytes = value=>Buffer.from(value,'base64')
const json = bytes=>JSON.parse(Buffer.from(bytes))
const mapGrid = ['000000','011110','011110','000000']
const newGrid = [...mapGrid].reverse().map(row=>row.slice(0,5))

test('Authored atlas recolor refreshes two independently saved maps and scenes in one reversible revision', async t=>{
  const app = studio({ database:':memory:' })
  t.after(()=>app.close())
  const call = async (name,args)=> (await app.call(name,args)).result
  const material = makeTextures()
  const saved = await call('tileset.save',{ name:'Terracotta', grid:mapGrid, baseTiles:{
    foregroundPng:material.foreground.toString('base64'),backgroundPng:material.background.toString('base64'),
  } })
  const { assetId:mapId,atlasId } = saved
  const second = (await call('tilemap.create',{assetId:atlasId,grid:newGrid,name:'Second court'})).assetId
  const tree = (await call('image.import',{ name:'Court tree', png:material.prop.toString('base64') })).assetId
  const scene1 = { mapId,spawn:[2,1], props:[{assetId:tree,x:136,y:112,collision:{width:12,height:8}}],blocked:[[0,0]] }
  const scene2 = { ...scene1,mapId:second,spawn:[0,1],blocked:[[1,0]] }
  const scenes = await Promise.all([scene1,scene2].map(scene=>call('scene.stage.save',{scene})))
  const checks = scenes.map(a=>({assetId:a.assetId}))
  const open = ()=>Promise.all(checks.map(args=>call('scene.stage.preview',args)))
  const images = ()=>Promise.all(checks.map(args=>call('render.preview',args)))
  const originals = await open()
  const snapshots = await images()
  const originalTiles = await call('tileset.preview',{assetId:mapId})
  const initial = await app.call('workspace.inspect')
  const recolor = {assetId:atlasId,from:'#526269',to:'#675044',sourceTile:48}
  const reviewed = await app.call('tileset.preview_recolor_linked',recolor)
  assert.equal(reviewed.version,initial.version)
  assert.ok(reviewed.result.changedPixels > 100)
  assert.deepEqual(reviewed.result.updatedMaps.map(m=>m.id),[mapId,second])
  assert.deepEqual(reviewed.result.updatedScenes.map(s=>s.id),checks.map(s=>s.assetId))
  assert.deepEqual(await open(), originals)
  await assert.rejects(app.call('tileset.recolor_linked',{...recolor,to:'#886052',
    expectedVersion:reviewed.version,review:reviewed.result.reviewedVersion}),/preview the current recolor/i)
  await call('tileset.recolor_linked',{...recolor,expectedVersion:reviewed.version,review:reviewed.result.reviewedVersion})
  assert.equal((await app.call('workspace.inspect')).version, initial.version+1)
  const after = await open()
  const afterSaved = await images()
  assert.deepEqual(after.map(a=>a.scene),originals.map(a=>a.scene))
  for (let i=0;i<2;i++) {
    assert.notEqual(after[i].data,originals[i].data)
    assert.equal(after[i].data,afterSaved[i].data)
  }
  const current = await call('tileset.preview',{assetId:mapId})
  assert.deepEqual(current.map.cells,originalTiles.map.cells)
  assert.deepEqual(current.map.grid,mapGrid)
  assert.equal(current.validation.seams,0)
  const beforeAtlas = decode(bytes(originalTiles.atlasData)), afterAtlas = decode(bytes(current.atlasData))
  assert.deepEqual(get(beforeAtlas,0,192),get(afterAtlas,0,192))
  assert.notDeepEqual(get(beforeAtlas,1,193),get(afterAtlas,1,193))
  const godot = unzipSync(bytes((await call('scene.stage.export',checks[0])).data))
  assert.deepEqual(json(godot['map.json']).cells,originalTiles.map.cells)
  assert.deepEqual(Buffer.from(godot['atlas.png']),bytes(current.atlasData))
  assert.deepEqual(Buffer.from(godot['preview.png']),bytes(after[0].data))
  await call('history.undo')
  assert.deepEqual(await open(),originals)
  assert.deepEqual((await images()).map(a=>a.data),snapshots.map(a=>a.data))
  assert.equal((await call('tileset.preview',{assetId:mapId})).atlasData,originalTiles.atlasData)
  await call('asset.approve',{...checks[1],approved:true,confirm:true})
  const beforeBlocked = await app.call('workspace.inspect')
  await assert.rejects(app.call('tileset.preview_recolor_linked',recolor),/approved/i)
  assert.equal((await app.call('workspace.inspect')).version,beforeBlocked.version)
  assert.deepEqual(await open(),originals)
})
