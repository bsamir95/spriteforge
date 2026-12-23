import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {studio} from '../sdk.js'
import {createHash} from 'node:crypto'

const folder=new URL('../sample/asset-production-pro/pilot7-desert/',import.meta.url)
const manifest=new URL('../scripts/fixtures/asset-production/pilot7-desert.json',import.meta.url)
const root=new URL('../',import.meta.url)
const hash=data=>createHash('sha256').update(data).digest('hex')
test('native original desert kit, locked palette, ready family and map replay survive exact archive restore',async()=>{
 const app=studio({database:':memory:'})
 try{
  const config=JSON.parse(await readFile(manifest,'utf8')),proof=JSON.parse(await readFile(new URL('proof.json',folder),'utf8'))
  const file=await readFile(new URL('saffron-courtyard.spriteforge',folder))
  const projectId=(await app.call('project.import_file',{data:file.toString('base64')})).result.id
  const run=(tool,args={})=>app.call(tool,{projectId,...args})
  const version=(await run('workspace.inspect')).version
  for(const [role,record] of Object.entries(proof.records)){
   const src=await readFile(new URL(config.assets[role].png,root))
   const native=Buffer.from((await run('render.preview',{assetId:record.assetId})).result.data,'base64')
   assert.deepEqual(native,src)
   assert.equal(hash(src),record.nativeSha256)
  }
  const items=Object.entries(config.review).map(([role,r])=>({assetId:proof.records[role].assetId,...r}))
  const kit=(await run('quality.review_prop_kit',{items})).result
  assert.equal(kit.validation.status,'Passed');assert.equal(kit.count,6)
  for(const item of kit.items){assert.equal(item.outsidePalettePixels,0);assert.equal(item.metadata.pixelScale,1);assert.equal(item.metadata.tileSize,32)}
  const profile=(await run('style_profile.export')).result.profile
  assert.equal(profile.style.locked,true);assert.deepEqual(profile.style.palette,proof.style.palette.map(c=>c.toLowerCase()))
  assert.deepEqual(profile,JSON.parse(await readFile(new URL('desert-style-profile.json',folder),'utf8')))
  const preset=(await run('scene.prop_brush_preset.get',{presetId:proof.preset.id})).result.preset
  assert.deepEqual(preset,proof.preset);assert.equal(preset.status,'ready')
  const initial=(await run('scene.stage.preview',{assetId:proof.emptyId})).result.scene
  assert.equal(initial.props.length,0)
  let scene={...initial,props:proof.plans[0].metrics.scene.props.slice(0,-proof.plans[0].metrics.placed)}
  let count=0
  for(const {points,metrics} of proof.plans){
   const replay=await run('scene.prop_brush_preset.preview',{presetId:preset.id,scene,points})
   assert.equal(replay.version,version)
   const {data,...report}=replay.result
   assert.deepEqual(report,metrics)
   scene=report.scene;count+=report.placed
  }
  assert.equal(count,4);assert.equal(scene.props.length,15);assert.deepEqual(scene,proof.scene)
  const bytes=Buffer.from((await run('scene.stage.preview',{scene})).result.data,'base64')
  assert.deepEqual(bytes,await readFile(new URL('saffron-courtyard-native.png',folder)))
  assert.equal(hash(bytes),proof.sha256)
  assert.deepEqual((await run('scene.stage.preview',{assetId:proof.savedId})).result.scene,scene)
  const boxes=scene.props.flatMap((p,i)=>(p.collisionFootprints??[]).map(f=>({i,l:p.x+f.dx-f.width/2,r:p.x+f.dx+f.width/2,t:p.y+f.dy-f.height/2,b:p.y+f.dy+f.height/2})))
  for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1))assert.ok(a.i===b.i||!(a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t))
  assert.equal((await run('workspace.inspect')).version,version)
  const other=(await app.call('project.create',{name:'Independent style recipient'})).result.id
  const preview=await app.call('style_profile.preview',{projectId:other,profile})
  await app.call('style_profile.apply',{projectId:other,profile,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
  assert.deepEqual((await app.call('style_profile.export',{projectId:other})).result.profile,profile)
  assert.equal((await run('workspace.inspect')).version,version)
  assert.deepEqual(await readFile(new URL('saffron-courtyard.spriteforge',folder)),file)
 }finally{app.close()}
})
