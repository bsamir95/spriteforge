import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {makeSceneDemo} from '../scripts/fixtures/scene-editor/demo.js'
import {sceneGodotProjectFiles} from '../core/scene-godot-project.js'
import {scenePhaserProjectFiles} from '../core/scene-phaser-project.js'

const unpack=r=>unzipSync(Buffer.from(r.data,'base64'))
const parse=(files,k)=>JSON.parse(Buffer.from(files[k]))
const sha=x=>createHash('sha256').update(x).digest('hex')
test('unprojected legacy and speed-only engine program bytes match the frozen pre-projection 7dc0e86 runtime',()=>{
 const expected=[
  ['a423aa502023e9b0014c2d384b32424809b610f3dba2becc77133de34e39a87c','888b884aed1222409d0b0b1c89f0239be3c4bb6e18437f93734658c5c0f1af69'],
  ['5f925c096767553e50187733fbbd5c214e41b7bfb0768be64f9c99d6398d4d3f','1d517af59ec1b797ca03e90a350a2b246f910ca9b6e64926418158e8318f7dd1'],
 ]
 for(const explicitWalkSpeed of [false,true]){
  const godot=sceneGodotProjectFiles({nativeTerrain:true,animatedPlayer:true,explicitWalkSpeed})
  const player={clips:{idle:[{image:'player-0.png'}],walk:[{image:'player-0.png'}]},...(explicitWalkSpeed?{walkSpeed:19.5}:{})}
  const phaser=scenePhaserProjectFiles({manifest:{props:[],player},tileset:{},map:{},atlas:Buffer.from([1]),playerFrames:{'player-0.png':Buffer.from([1])}})
  assert.deepEqual([sha(godot['scene-main.gd']),sha(phaser['game.js'])],expected[Number(explicitWalkSpeed)])
 }
})
test('optional screen-Y projection persists, validates, leaves native images and old modes unchanged',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {call,scene}=await makeSceneDemo(app)
 const {assetId}=await call('generator.create_character',{motion:'modular-study',facing:'all',archetype:'orc',scale:1})
 const source=(await call('asset.inspect',{assetId})).asset
 const base={...scene,player:{assetId,walkSpeed:6}}
 const projected={...base,player:{...base.player,walkProjectionY:.5}}
 const legacy={...base,player:{assetId}}
 const originalVersion=(await app.call('workspace.inspect')).version
 const bundles={}
 for(const [name,draft] of [['legacy',legacy],['speed',base],['projected',projected]]){
  const godot=unpack(await call('scene.stage.export',{scene:draft}))
  const phaser=unpack(await call('scene.stage.export',{scene:draft,target:'phaser'}))
  const gm=parse(godot,'scene.json'),pm=parse(phaser,'assets/scene.json')
  assert.deepEqual(gm,pm)
  assert.equal(gm.player.walkSpeed,draft.player.walkSpeed)
  assert.equal(gm.player.walkProjectionY,draft.player.walkProjectionY)
  bundles[name]={godot,phaser,manifest:gm}
 }
 const {godot,phaser,manifest}=bundles.projected
 const unprojected=structuredClone(manifest);delete unprojected.player.walkProjectionY
 assert.deepEqual(unprojected,bundles.speed.manifest)
 const legacyManifest=structuredClone(unprojected);delete legacyManifest.player.walkSpeed
 assert.deepEqual(legacyManifest,bundles.legacy.manifest)
 const gCode=Buffer.from(godot['scene-main.gd']).toString(),pCode=Buffer.from(phaser['game.js']).toString()
 assert.match(gCode,/direction.limit_length\(\) \* walk_speed\n    movement.y \*= walk_projection_y\n    player.velocity = movement/)
 assert.match(pCode,/motion.normalize\(\).scale\(walkSpeed\)\n            motion.y \*= walkProjectionY/)
 assert.match(gCode,/player.position.distance_squared_to\(last\) > 0.00000001/)
 assert.match(pCode,/\(oldX-foot.x\)\*\*2\+\(oldY-foot.y\)\*\*2 > 0.00000001/)
 for(const pack of [bundles.legacy,bundles.speed]){
  for(const key of Object.keys(godot).filter(k=>!['scene-main.gd','scene.json'].includes(k)))
   assert.deepEqual(godot[key],pack.godot[key],key)
  for(const key of Object.keys(phaser).filter(k=>!['game.js','assets/scene.json'].includes(k)))
   assert.deepEqual(phaser[key],pack.phaser[key],key)
 }
 assert.equal((await app.call('workspace.inspect')).version,originalVersion)
 for(const walkProjectionY of [0,.24,1.001,-1,Infinity,NaN,'0.5',null]){
  await assert.rejects(app.call('scene.stage.save',{scene:{...base,player:{assetId,walkSpeed:6,walkProjectionY}}}))
  assert.equal((await app.call('workspace.inspect')).version,originalVersion)
 }
 await assert.rejects(app.call('scene.stage.save',{scene:{...base,player:{assetId,walkProjectionY:.5}}}),/requires an explicit walk speed/)
 assert.equal((await app.call('workspace.inspect')).version,originalVersion)
 for(const value of [.25,1]){
  const result=await call('scene.stage.export',{scene:{...base,player:{...base.player,walkProjectionY:value}}})
  assert.equal(parse(unpack(result),'scene.json').player.walkProjectionY,value)
 }
 const saved=await call('scene.stage.save',{scene:projected,name:'Projected movement'})
 assert.deepEqual((await call('asset.inspect',{assetId:saved.assetId})).asset.sceneStage,projected)
 const data=(await call('project.export_file')).data,projectId=(await call('project.import_file',{data})).id
 assert.deepEqual((await app.call('asset.inspect',{projectId,assetId:saved.assetId})).result.asset.sceneStage,projected)
 assert.deepEqual((await call('asset.inspect',{assetId})).asset,source)
})
