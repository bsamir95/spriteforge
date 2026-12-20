import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { digest } from '../core/store.js'
import { bounds, decode, get, png, bitmap, set } from '../core/raster.js'
import { courtGrid, makeTextures } from '../scripts/fixtures/editable-terrain-scene/materials.js'
import { makeSceneDemo } from '../scripts/fixtures/scene-editor/demo.js'

const unpack=r=>unzipSync(Buffer.from(r.data,'base64'))
const blob=(r,k)=>Buffer.from(unpack(r)[k])
const absent=(ctx,o,pattern)=>assert.rejects(ctx.call('scene.stage.save',o),pattern)
const data=r=>Buffer.from(r.data,'base64')

test('Scene Stage saves linked terrain, three editable props and footprints without touching sources, and exports a reproducible Godot package', async t=>{
  const app=studio({database:':memory:'})
  t.after(()=>app.close())
  const {call,scene}=await makeSceneDemo(app)
  const before=await app.call('workspace.inspect')
  const result=await call('scene.stage.preview',{scene})
  assert.equal(result.width,640)
  assert.equal(result.height,384)
  assert.deepEqual(result.scene,scene)
  const afterPreview=await app.call('workspace.inspect')
  assert.equal(afterPreview.version,before.version)
  const saved=await app.call('scene.stage.save',{scene,name:'Crossroads QA',expectedVersion:before.version})
  assert.equal(saved.version,before.version+1)
  const assetId=saved.result.assetId
  assert.deepEqual(await call('scene.stage.preview',{assetId}),result)
  const inspected=await call('asset.inspect',{assetId})
  assert.deepEqual(inspected.asset.sceneStage,scene)
  assert.deepEqual(inspected.asset.references,[scene.mapId,...scene.props.map(p=>p.assetId)])
  const exported=await call('scene.stage.export',{assetId})
  assert.deepEqual(data(exported),data(await call('scene.stage.export',{scene})))
  const files=unpack(exported)
  const meta=JSON.parse(Buffer.from(files['scene.json']))
  assert.equal(meta.schemaVersion,1)
  assert.deepEqual(meta.blocked,scene.blocked)
  assert.deepEqual(meta.spawn,scene.spawn)
  assert.equal(meta.props.length,3)
  assert.deepEqual(meta.props.map(p=>p.collision),scene.props.map(p=>p.collision))
  assert.equal(digest(files['terrain.png']),meta.terrainSha256)
  assert.deepEqual(Buffer.from(files['preview.png']),data(result))
  for(const [i,p] of meta.props.entries()){
    assert.equal(p.image,'prop-'+i+'.png')
    assert.equal(digest(files[p.image]),p.sha256)
  }
  assert.notDeepEqual(files['preview.png'],files['terrain.png'])
  assert.ok(files['project.godot']?.length && files['scene-main.tscn']?.length)
})

test('Scene stage verifies bounds, independent blockers and spawn without writing invalid scenes',async t=>{
  const app=studio({database:':memory:'})
  t.after(()=>app.close())
  const {call,scene}=await makeSceneDemo(app)
  const before=await app.call('workspace.inspect')
  await absent(app,{scene:{...scene,spawn:[31,0]}},/outside/)
  await absent(app,{scene:{...scene,spawn:scene.blocked[0]}},/blocked/)
  await absent(app,{scene:{...scene,blocked:[scene.blocked[0],scene.blocked[0]]}},/duplicate/i)
  await absent(app,{scene:{...scene,props:[{...scene.props[0],x:48,y:176}]}},/start overlaps/)
  await absent(app,{scene:{...scene,props:[{...scene.props[0],x:0}]}},/footprint extends/)
  await absent(app,{scene:{...scene,mapId:scene.props[0].assetId}},/tilemap/)
  await absent(app,{scene,assetId:scene.mapId},/choose a scene/i)
  const after=await app.call('workspace.inspect')
  assert.equal(after.version,before.version)
  assert.deepEqual(after.result,before.result)
  const saved=await call('scene.stage.save',{scene})
  assert.deepEqual((await call('scene.stage.preview',{assetId:saved.assetId})).scene,scene)
})

test('Scene preview sorts prop pixels by foot Y, not by input order',async t=>{
  const app=studio({database:':memory:'})
  t.after(()=>app.close())
  const {call,scene}=await makeSceneDemo(app)
  const solid=async(name,ink)=>{
    const raster=bitmap(16,24)
    for(let y=0;y<24;y++)for(let x=0;x<16;x++)set(raster,x,y,ink)
    return (await call('image.import',{name,png:png(raster).toString('base64')})).assetId
  }
  const front=await solid('Front props',[200,73,61,255])
  const back=await solid('Back props',[24,101,165,255])
  const result=await call('scene.stage.preview',{scene:{...scene,props:[
    {assetId:front,x:200,y:125},{assetId:back,x:200,y:115},
  ]}})
  assert.deepEqual(get(decode(data(result)),200,112),[200,73,61,255])
  assert.deepEqual(blob(await call('scene.stage.export',{scene:result.scene}),'preview.png'),data(result))
})

test('Two user-painted base tiles export as a native scene without losing map edits, props, or collision', async t => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const call = async (tool, args) => (await app.call(tool, args)).result
  const { foreground, background, prop } = makeTextures()
  const baseTiles = { foregroundPng: foreground.toString('base64'), backgroundPng: background.toString('base64'), variants: true }
  const map = await call('tileset.save', { baseTiles, grid: courtGrid })
  await call('tilemap.paint', { assetId: map.assetId, points: [[7,3],[7,4]], terrain: 1 })
  const updated = await call('tileset.preview', { assetId: map.assetId })
  assert.equal(updated.tileset.authored.assignments.length, 47)
  assert.equal(updated.validation.seams, 0)
  const scenery = await call('image.import', { png: prop.toString('base64'), name: 'Harbor shade' })
  const scene = { mapId: map.assetId, spawn: [2,5], blocked: [[15,4],[15,5]], props: [
    { assetId: scenery.assetId, x: 224, y: 144, collision: { width: 14, height: 12 } },
  ] }
  const saved = await call('scene.stage.save', { scene })
  const before = await app.call('workspace.inspect')
  const exported = await call('scene.stage.export', { assetId: saved.assetId })
  assert.equal(exported.terrainMode, 'tilemap')
  assert.deepEqual(exported.scene, scene)
  const files = unpack(exported)
  const parse = name => JSON.parse(Buffer.from(files[name]))
  const meta = parse('scene.json')
  assert.equal(meta.terrainMode, 'tilemap')
  assert.deepEqual(meta.spawn, scene.spawn)
  assert.deepEqual(meta.blocked, scene.blocked)
  assert.deepEqual(meta.props[0].collision, scene.props[0].collision)
  assert.deepEqual([meta.props[0].x, meta.props[0].y], [224,144])
  assert.deepEqual(parse('map.json'), updated.map)
  assert.deepEqual(parse('tileset.json'), updated.tileset)
  assert.equal(Buffer.from(files['terrain.png']).toString('base64'), updated.data)
  assert.equal(Buffer.from(files['atlas.png']).toString('base64'), updated.atlasData)
  assert.match(Buffer.from(files['scene-main.tscn']).toString(), /terrain-editable\.tscn/)
  assert.match(Buffer.from(files['terrain-editable.tscn']).toString(), /type="TileMapLayer"/)
  assert.match(Buffer.from(files['terrain-editable.tres']).toString(), /terrains_peering_bit/)
  assert.equal((await app.call('workspace.inspect')).version, before.version)

  const phaserArgs = { assetId: saved.assetId, target: 'phaser' }
  const phaser = await call('scene.stage.export', phaserArgs)
  assert.equal(phaser.target, 'phaser')
  assert.equal(phaser.fileName, 'playable-scene-phaser.zip')
  assert.equal(phaser.terrainMode, 'tilemap')
  assert.deepEqual(phaser.scene, scene)
  const phaserFiles = unpack(phaser)
  for (const path of ['index.html','game.js','serve.mjs','README.md','vendor/phaser.min.js','vendor/PHASER-LICENSE.md'])
    assert.ok(phaserFiles[path]?.length, 'Missing standalone Phaser file: ' + path)
  for (const name of ['scene.json','tileset.json','map.json','atlas.png','prop-0.png'])
    assert.deepEqual(phaserFiles['assets/' + name], files[name])
  for (const name of ['project.godot','terrain.png','assets/terrain.png'])
    assert.equal(phaserFiles[name], undefined)
  assert.doesNotMatch(Buffer.from(phaserFiles['index.html']).toString(), /(?:src|href)=["']https?:/)
  assert.deepEqual(data(await call('scene.stage.export', phaserArgs)),data(phaser))
  assert.equal((await app.call('workspace.inspect')).version, before.version)

  await call('canvas.write_region', { assetId: map.assetId, x: 0, y: 0, width: 1, height: 1,
    rgba: Buffer.from([252,0,128,255]).toString('base64') })
  await assert.rejects(app.call('scene.stage.export', { assetId: saved.assetId }), /pixels differ|grid/i)
})

test('Legacy low-level atlas scenes still export an image-mode standalone project', async t => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const call = async (tool, args) => (await app.call(tool, args)).result
  const atlas = await call('autotile.build_blob47', { tileSize: 32, name: 'Legacy atlas', seed: 8 })
  const map = await call('tilemap.create', { assetId: atlas.assetId, grid: ['000','110','000'] })
  const { data, terrainMode } = await call('scene.stage.export', { scene: { mapId: map.assetId, spawn:[0,0], blocked:[], props:[] } })
  assert.equal(terrainMode, 'image')
  const files = unzipSync(Buffer.from(data, 'base64'))
  assert.equal(files['terrain-editable.tscn'], undefined)
  assert.ok(files['terrain.png'] && files['scene-main.tscn'])
  await assert.rejects(app.call('scene.stage.export', { target:'phaser',
    scene: { mapId:map.assetId, spawn:[0,0], blocked:[], props:[] } }), /needs a map saved in Tileset Creator/)
})

test('Chosen player keeps the original Idle and Walk artwork, order and durations in both engines', async t => {
  const app = studio({ database: ':memory:' })
  t.after(()=>app.close())
  const { call, scene } = await makeSceneDemo(app)
  const keeper = await call('generator.create_character', {
    name: 'Harbor keeper', character:'orchard-keeper', motion:'modular-study', facing:'down',
  })
  const playerId = keeper.assetId
  const order = [6,5,4,7,8,9,10,11]
  await call('timeline.clip',{assetId:playerId,tag:'walk',direction:'down',loop:true,order})
  await call('timeline.frame',{assetId:playerId,index:6,action:'update',duration:231})
  const draft = { ...scene, player:{assetId:playerId} }
  const preview = await call('scene.stage.preview',{scene:draft})
  const noPlayer = await call('scene.stage.preview',{scene})
  assert.notEqual(preview.data,noPlayer.data)
  const saved = await call('scene.stage.save',{scene:draft})
  assert.deepEqual((await call('scene.stage.preview',{assetId:saved.assetId})).scene,draft)
  const savedAsset = await call('asset.inspect',{assetId:saved.assetId})
  assert.ok(savedAsset.asset.references.includes(playerId))
  const before = await app.call('workspace.inspect')
  const godot = unpack(await call('scene.stage.export',{assetId:saved.assetId}))
  const phaser = unpack(await call('scene.stage.export',{assetId:saved.assetId,target:'phaser'}))
  assert.deepEqual(phaser['assets/scene.json'],godot['scene.json'])
  const {player,spawn,blocked} = JSON.parse(Buffer.from(godot['scene.json']))
  assert.deepEqual(spawn,scene.spawn)
  assert.deepEqual(blocked,scene.blocked)
  assert.deepEqual([player.width,player.height],[32,32])
  assert.deepEqual(Object.keys(player.clips),['idle','walk'])
  assert.equal(player.clips.idle.length,4)
  assert.deepEqual(player.clips.walk.map(f=>f.image),order.map(i=>'player-'+i+'.png'))
  assert.equal(player.clips.walk[0].duration,231)
  const first = decode(Buffer.from(godot[player.clips.idle[0].image]))
  const box = bounds(first)
  assert.deepEqual(player.anchor,[16,box.y+box.h])
  const all = [...player.clips.idle,...player.clips.walk]
  for (const {image} of all) {
    const source = await call('render.preview',{assetId:playerId,frame:Number(image.match(/[0-9]+/)[0])})
    assert.deepEqual(godot[image],phaser['assets/'+image])
    assert.equal(Buffer.from(godot[image]).toString('base64'),source.data)
  }
  assert.ok(new Set(player.clips.walk.map(f=>digest(godot[f.image]))).size>1)
  assert.equal((await app.call('workspace.inspect')).version,before.version)
})

test('A linked player exports four independent views and an authored Dig event after a wardrobe edit', async t=>{
  const app=studio({database:':memory:'})
  t.after(()=>app.close())
  const {scene,call}=await makeSceneDemo(app)
  const options={motion:'modular-study',facing:'all',actionPack:'extended'}
  const farmer=await call('generator.create_character',{...options,archetype:'farmer'})
  const knight=await call('generator.create_character',{...options,archetype:'temple-knight'})
  const members=farmer.directionSet.members
  const saved=await call('scene.stage.save',{scene:{...scene,player:{assetId:members.left}}})
  const stage=await call('asset.inspect',{assetId:saved.assetId})
  for(const id of Object.values(members)) assert.ok(stage.asset.references.includes(id))
  const earlier=unpack(await call('scene.stage.export',{assetId:saved.assetId}))
  for(const [view,assetId] of Object.entries(members))
    await call('character.swap_attachment',{assetId,sourceAssetId:knight.directionSet.members[view],slot:'headwear'})
  const godot=unpack(await call('scene.stage.export',{assetId:saved.assetId}))
  const phaser=unpack(await call('scene.stage.export',{assetId:saved.assetId,target:'phaser'}))
  const readPlayer=files=>JSON.parse(Buffer.from(files['scene.json'])).player
  const player=readPlayer(godot)
  assert.deepEqual(readPlayer(earlier),player,'Wardrobe edit keeps scene clip names, frame numbers, timing and events')
  assert.deepEqual(phaser['assets/scene.json'],godot['scene.json'])
  assert.deepEqual(Object.keys(player.views),['down','left','right','up'])
  assert.deepEqual(player.clips,{idle:player.views.down.idle,walk:player.views.down.walk})
  const names=new Set()
  for(const [view,clips] of Object.entries(player.views)){
    assert.ok(clips.dig.some(f=>f.event),'Dig needs an authored contact event')
    assert.notDeepEqual(godot[clips.idle[0].image],earlier[clips.idle[0].image],'A different helmet must change the selected appearance')
    for(const [tag,frames] of Object.entries(clips)){
      const source=(await call('asset.inspect',{assetId:members[view]})).asset
      const order=source.clips.find(c=>c.tag===tag).order ?? source.frames.flatMap((f,i)=>f.tag===tag?[i]:[])
      assert.equal(order.length,frames.length)
      for(const [i,{image,duration,event}] of frames.entries()){
        assert.ok(!names.has(image),'Distinct views must not overwrite image entries')
        names.add(image)
        assert.deepEqual(godot[image],phaser['assets/'+image])
        assert.equal(duration,source.frames[order[i]].duration)
        assert.equal(event,source.frames[order[i]].event || undefined)
        if(i===0) {
          const pixels=await call('render.preview',{assetId:members[view],frame:order[i]})
          assert.equal(Buffer.from(godot[image]).toString('base64'),pixels.data)
        }
      }
    }
  }
})

test('An ineligible scene player is rejected without creating anything', async t=>{
  const app = studio({database:':memory:'})
  t.after(()=>app.close())
  const { scene } = await makeSceneDemo(app)
  const before=await app.call('workspace.inspect')
  await absent(app,{scene:{...scene,player:{assetId:scene.props[0].assetId}}},/Idle clip and a Walk clip/)
  assert.equal((await app.call('workspace.inspect')).version,before.version)
})

test('explicit scene updates preserve identity and source assets; undo and copies are independent',async t=>{
  const app=studio({database:':memory:'})
  t.after(()=>app.close())
  const {scene,call}=await makeSceneDemo(app)
  const {assetId}=await call('scene.stage.save',{scene,name:'Working map'})
  const before=await call('asset.inspect',{assetId})
  const oldPreview=await call('scene.stage.preview',{assetId})
  const mapBefore=await call('asset.inspect',{assetId:scene.mapId})
  const revision=await app.call('workspace.inspect')
  const modified={...scene,blocked:[[15,4]],props:scene.props.slice(0,2)}
  const update=await app.call('scene.stage.save',{scene:modified,name:'Working map updated',replaceAssetId:assetId,expectedVersion:revision.version})
  assert.equal(update.version,revision.version+1)
  assert.equal(update.result.assetId,assetId)
  const updated=await call('asset.inspect',{assetId})
  assert.equal(updated.asset.layers[0].id,before.asset.layers[0].id)
  assert.deepEqual(updated.asset.references,[modified.mapId,...modified.props.map(p=>p.assetId)])
  assert.equal((await call('workspace.inspect')).assets.length,revision.result.assets.length)
  assert.deepEqual(await call('asset.inspect',{assetId:scene.mapId}),mapBefore)
  assert.deepEqual((await call('scene.stage.preview',{assetId})).scene,modified)
  assert.deepEqual(data(await call('export.asset',{assetId})),data(await call('scene.stage.preview',{assetId})))
  await call('history.undo')
  assert.deepEqual(await call('scene.stage.preview',{assetId}),oldPreview)
  assert.equal((await call('asset.inspect',{assetId})).asset.name,'Working map')
  await call('history.redo')
  assert.deepEqual((await call('scene.stage.preview',{assetId})).scene,modified)
  const copy=await call('scene.stage.save',{scene,name:'Working map copy'})
  assert.notEqual(copy.assetId,assetId)
  assert.deepEqual((await call('scene.stage.preview',{assetId})).scene,modified)
  assert.deepEqual((await call('scene.stage.preview',{assetId:copy.assetId})).scene,scene)

  const mark=await app.call('workspace.inspect')
  await absent(app,{scene:modified,replaceAssetId:scene.mapId},/saved scene/i)
  await absent(app,{assetId,replaceAssetId:copy.assetId},/scene draft/i)
  await absent(app,{scene:modified,replaceAssetId:assetId,expectedVersion:revision.version},/changed|version|conflict/i)
  assert.equal((await app.call('workspace.inspect')).version,mark.version)
  await call('asset.approve',{assetId,approved:true,confirm:true})
  await absent(app,{scene,replaceAssetId:assetId},/approved/i)
  assert.deepEqual((await call('scene.stage.preview',{assetId})).scene,modified)
  const file=await call('project.export_file')
  const reopened=(await call('project.import_file',{data:file.data})).id
  assert.deepEqual((await app.call('scene.stage.preview',{assetId,projectId:reopened})).result.scene,modified)
})
