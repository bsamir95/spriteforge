import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { digest } from '../core/store.js'
import { decode, get, png, bitmap, set } from '../core/raster.js'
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
