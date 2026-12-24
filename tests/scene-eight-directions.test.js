import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {makeSceneDemo} from '../scripts/fixtures/scene-editor/demo.js'
import {makeEightSceneActor} from './fixtures/scene-eight-direction-actor.mjs'
import {scenePlayerViews,eightScenePlayerDirections} from '../public/scene-player-clips.js'
import {sceneGodotProjectFiles} from '../core/scene-godot-project.js'
import {scenePhaserProjectFiles} from '../core/scene-phaser-project.js'
const unpack=r=>unzipSync(Buffer.from(r.data,'base64'))
const parse=(files,k)=>JSON.parse(Buffer.from(files[k]))
const sha=x=>createHash('sha256').update(x).digest('hex')
const cardinals=eightScenePlayerDirections.slice(0,4)
test('legacy cardinal, speed-only, and prior projection program bytes match frozen db9f61a baseline',()=>{
 const expected=[
  ['a423aa502023e9b0014c2d384b32424809b610f3dba2becc77133de34e39a87c','888b884aed1222409d0b0b1c89f0239be3c4bb6e18437f93734658c5c0f1af69'],
  ['5f925c096767553e50187733fbbd5c214e41b7bfb0768be64f9c99d6398d4d3f','1d517af59ec1b797ca03e90a350a2b246f910ca9b6e64926418158e8318f7dd1'],
  ['ca94330d7fd9834f57bc46902b966dc2f4472329d797ca43a52cecf615dc6001','b84dce35a6803041721116447098030faed884963bff760709b8e40b1f23efb5'],
 ]
 for(const [i,[explicitWalkSpeed,explicitWalkProjectionY]] of [[false,false],[true,false],[true,true]].entries()){
  const godot=sceneGodotProjectFiles({nativeTerrain:true,animatedPlayer:true,explicitWalkSpeed,explicitWalkProjectionY})
  const player={clips:{idle:[{image:'player-0.png'}],walk:[{image:'player-0.png'}]},...(explicitWalkSpeed?{walkSpeed:19.5}:{}),...(explicitWalkProjectionY?{walkProjectionY:.5}:{})}
  const phaser=scenePhaserProjectFiles({manifest:{props:[],player},tileset:{},map:{},atlas:Buffer.from([1]),playerFrames:{'player-0.png':Buffer.from([1])}})
  assert.deepEqual([sha(godot['scene-main.gd']),sha(phaser['game.js'])],expected[i])
 }
})
test('eight view eligibility strictly checks IDs, reciprocal group, all clips, canvas and common integer native anchor',()=>{
 const members=Object.fromEntries(eightScenePlayerDirections.map((d,i)=>[d,'member'+i]))
 const make=()=>Object.fromEntries(eightScenePlayerDirections.map(d=>{
  const id=members[d]
  return [id,{id,width:16,height:16,anchor:[.5,13/16],directionSet:{id:'group',members:{...members}},frames:[
   {tag:'Idle',duration:120},{tag:'Walk',duration:90},{tag:'Walk',duration:120},{tag:'dig',duration:240},{tag:'mine',duration:240}],
   clips:[{tag:'dig',loop:false},{tag:'mine',loop:false}]}]
 }))
 const views=(assets,mode='eight',selected='member0')=>scenePlayerViews(assets[selected],id=>assets[id],mode)
 assert.deepEqual(Object.keys(views(make(),'eight','member7')),eightScenePlayerDirections)
 const original=make()
 assert.equal(views(original,'eight').down.orders.mine.length,1)
 assert.deepEqual(Object.keys(scenePlayerViews(original.member0,id=>original[id])),cardinals)
 assert.equal(scenePlayerViews(original.member7,id=>original[id]),null)
 for(const breakSet of [
  a=>delete a.member7,
  a=>a.member7.width=32,
  a=>a.member7.anchor=[.5,12/16],
  a=>a.member7.anchor=[.5,12.5/16],
  a=>a.member7.frames.splice(2,1),
  a=>a.member7.directionSet.id='unrelated',
  a=>a.member7.directionSet.members.extra='member8',
  a=>a.member7.id='member0',
  a=>{for(const member of Object.values(a))member.directionSet.members['up-right']='member6'},
 ]){
  const a=make();breakSet(a)
  assert.equal(views(a),null)
 }
 const partial=make()
 partial.member7.clips=partial.member7.clips.filter(c=>c.tag!=='mine')
 const eligible=views(partial)
 assert.ok(eligible);assert.ok(Object.values(eligible).every(v=>!v.orders.mine));assert.ok(Object.values(eligible).every(v=>v.orders.dig))
})
test('complete 8 export includes distinct real native frames, exact engine manifests, optional complete actions and preserved old four views',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {call,scene}=await makeSceneDemo(app)
 const {assetId,directionSet}=await makeEightSceneActor(call)
 const base={...scene,player:{assetId,walkSpeed:6,walkProjectionY:.5,anchorMode:'authored'}}
 const projected={...base,player:{...base.player,directionMode:'eight'}}
 const version=(await app.call('workspace.inspect')).version
 const originals=Object.fromEntries(await Promise.all(Object.entries(directionSet.members).map(async ([d,assetId])=>[d,(await call('asset.inspect',{assetId})).asset])))
 const legacyG=unpack(await call('scene.stage.export',{scene:base})),legacyP=unpack(await call('scene.stage.export',{scene:base,target:'phaser'}))
 const old=parse(legacyG,'scene.json');assert.deepEqual(old,parse(legacyP,'assets/scene.json'))
 assert.deepEqual(Object.keys(old.player.views),cardinals);assert.equal(old.player.directionMode,undefined)
 const godot=unpack(await call('scene.stage.export',{scene:projected})),phaser=unpack(await call('scene.stage.export',{scene:projected,target:'phaser'}))
 const manifest=parse(godot,'scene.json')
 assert.deepEqual(manifest,parse(phaser,'assets/scene.json'))
 assert.equal(manifest.player.directionMode,'eight')
 assert.deepEqual(Object.keys(manifest.player.views),eightScenePlayerDirections)
 assert.deepEqual(manifest.player.anchor,[8,13])
 const legacyManifest=structuredClone(manifest);delete legacyManifest.player.directionMode
 for(const d of eightScenePlayerDirections.slice(4))delete legacyManifest.player.views[d]
 assert.deepEqual(legacyManifest,old)
 assert.deepEqual(godot['preview.png'],legacyG['preview.png'])
 const noProjection=structuredClone(projected);delete noProjection.player.walkProjectionY
 const unprojectedG=unpack(await call('scene.stage.export',{scene:noProjection})),unprojectedP=unpack(await call('scene.stage.export',{scene:noProjection,target:'phaser'}))
 assert.equal(parse(unprojectedG,'scene.json').player.walkProjectionY,undefined)
 assert.deepEqual(parse(unprojectedG,'scene.json'),parse(unprojectedP,'assets/scene.json'))
 assert.match(Buffer.from(unprojectedG['scene-main.gd']).toString(),/distance_squared_to\(last\) > 0.00000001/)
 assert.match(Buffer.from(unprojectedP['game.js']).toString(),/\(oldX-foot.x\)\*\*2\+\(oldY-foot.y\)\*\*2 > 0.00000001/)
 for(const d of eightScenePlayerDirections){
  const clips=manifest.player.views[d]
  assert.deepEqual(clips.walk.map(f=>f.duration),[90,120,90])
  assert.equal(clips.walk[0].image,clips.walk[2].image)
  assert.notEqual(clips.walk[0].image,clips.walk[1].image)
  assert.equal(clips.dig[0].event,'dig-proof')
  assert.equal(clips.mine[0].event,'mine-proof')
  for(const [tag,positions] of [['idle',[0]],['walk',[1,2,1]],['dig',[3]],['mine',[4]]]){
   for(const [i,index] of positions.entries()){
    const image=clips[tag][i].image
    const actual=await call('render.preview',{assetId:directionSet.members[d],frame:index})
    assert.deepEqual(Buffer.from(godot[image]),Buffer.from(actual.data,'base64'))
    assert.deepEqual(godot[image],phaser['assets/'+image])
   }
  }
 }
 assert.equal(new Set(Object.values(manifest.player.views).map(c=>sha(godot[c.idle[0].image]))).size,8)
 for(const key of Object.keys(legacyG).filter(k=>!['scene-main.gd','scene.json'].includes(k)))assert.deepEqual(godot[key],legacyG[key],key)
 for(const key of Object.keys(legacyP).filter(k=>!['game.js','assets/scene.json'].includes(k)))assert.deepEqual(phaser[key],legacyP[key],key)
 assert.equal((await app.call('workspace.inspect')).version,version)
 // Selection from an explicit diagonal links to the same full set.
 const picked=unpack(await call('scene.stage.export',{scene:{...projected,player:{...projected.player,assetId:directionSet.members['up-right']}}}))
 assert.deepEqual(parse(picked,'scene.json').player,manifest.player)
 const saved=await call('scene.stage.save',{scene:projected,name:'Eight view scene'})
 const asset=(await call('asset.inspect',{assetId:saved.assetId})).asset
 assert.deepEqual(asset.sceneStage,projected);assert.ok(Object.values(directionSet.members).every(id=>asset.references.includes(id)))
 const projectId=(await call('project.import_file',{data:(await call('project.export_file')).data})).id
 assert.deepEqual((await app.call('asset.inspect',{projectId,assetId:saved.assetId})).result.asset.sceneStage,projected)
 for(const [d,id] of Object.entries(directionSet.members))assert.deepEqual((await call('asset.inspect',{assetId:id})).asset,originals[d])
 // Invalid selections fail before creating another scene or history revision.
 const bad=async draft=>{
  const before=(await app.call('workspace.inspect')).version
  await assert.rejects(app.call('scene.stage.save',{scene:draft}))
  assert.equal((await app.call('workspace.inspect')).version,before)
 }
 await bad({...projected,player:{...projected.player,directionMode:'four'}})
 const four=await call('generator.create_character',{motion:'modular-study',facing:'all',archetype:'orc',scale:1})
 await bad({...projected,player:{...projected.player,assetId:four.assetId}})
 const member=directionSet.members['up-right']
 await call('asset.update',{assetId:member,patch:{anchor:[.5,12/16]}})
 await bad(projected)
 await call('scene.stage.preview',{scene:base}) // prior four-direction mode remains valid
 await call('asset.update',{assetId:member,patch:{anchor:[.5,13/16]}})
 await call('timeline.frame',{assetId:member,index:2,action:'delete'})
 await bad(projected)
 await call('scene.stage.preview',{scene:base})
})
