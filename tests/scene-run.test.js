import test from 'node:test'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {makeSceneDemo} from '../scripts/fixtures/scene-editor/demo.js'
import {makeEightSceneActor} from './fixtures/scene-eight-direction-actor.mjs'
import {scenePlayerViews,eightScenePlayerDirections} from '../public/scene-player-clips.js'
import {sceneGodotProjectFiles} from '../core/scene-godot-project.js'
import {scenePhaserProjectFiles} from '../core/scene-phaser-project.js'
const unpack=r=>unzipSync(Buffer.from(r.data,'base64'))
const parse=(files,k)=>JSON.parse(Buffer.from(files[k]))
function mockSet(){
 const members=Object.fromEntries(eightScenePlayerDirections.map((direction,i)=>[direction,'p'+i]))
 return Object.fromEntries(eightScenePlayerDirections.map(direction=>{
  const id=members[direction]
  return [id,{id,width:16,height:16,anchor:[.5,13/16],directionSet:{id:'complete',members:{...members}},
   frames:[{tag:'idle',duration:180},{tag:'walk',duration:90},{tag:'walk',duration:90},{tag:'Run',duration:80},{tag:'Run',duration:90}],
   clips:[{tag:'Run',direction,loop:true,order:[3,4,3]}]}]
 }))
}
test('Run eligibility is explicit eight-view, every authored facing/loop/order required; default Idle/Walk remains unchanged',()=>{
 const view=(a,run=true,mode='eight')=>scenePlayerViews(a.p0,id=>a[id],mode,run)
 const valid=mockSet()
 assert.deepEqual(view(valid).down.orders.run,[3,4,3])
 assert.equal(view(valid,false).down.orders.run,undefined)
 assert.equal(view(valid,true,'four'),null)
 for(const modify of [
  a=>a.p7.frames.pop(),
  a=>a.p7.frames[4].tag='run',
  a=>a.p7.frames[4].duration=9,
  a=>a.p7.clips=[],
  a=>a.p7.clips[0].loop=false,
  a=>a.p7.clips[0].direction='down',
  a=>a.p7.clips[0].order=[3,3],
  a=>a.p7.clips[0].order=[3,4,999],
  a=>a.p7.clips.push({...a.p7.clips[0]}),
 ]){
  const a=mockSet();modify(a);assert.equal(view(a),null);assert.ok(view(a,false))
 }
})
test('opt-in Run export byte-identical engines, existing scene bytes unaffected without Run, atomic rejects and portable reopen',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {call,scene}=await makeSceneDemo(app),{assetId,directionSet}=await makeEightSceneActor(call)
 const base={...scene,player:{assetId,walkSpeed:6,walkProjectionY:.5,directionMode:'eight',anchorMode:'authored'}}
 const exp=async(s,target='godot')=>unpack(await call('scene.stage.export',{scene:s,target}))
 const oldG=await exp(base),oldP=await exp(base,'phaser')
 const enabled={...base,player:{...base.player,runSpeed:12}}
 const invalid=async draft=>{
  const before=(await app.call('workspace.inspect')).version
  await assert.rejects(app.call('scene.stage.save',{scene:draft}))
  assert.equal((await app.call('workspace.inspect')).version,before)
 }
 await invalid(enabled)
 for(const [direction,id] of Object.entries(directionSet.members)){
  await call('timeline.frame',{assetId:id,index:4,action:'duplicate'})
  await call('timeline.frame',{assetId:id,index:5,action:'update',tag:'run',duration:70,event:'run-near'})
  await call('draw.set_pixel',{assetId:id,frame:5,x:11,y:12,color:'#c5ad82'})
  await call('timeline.frame',{assetId:id,index:5,action:'duplicate'})
  await call('timeline.frame',{assetId:id,index:6,action:'update',tag:'run',duration:85,event:'run-far'})
  await call('draw.set_pixel',{assetId:id,frame:6,x:11,y:11,color:'#325577'})
  await call('timeline.clip',{assetId:id,tag:'run',direction,loop:true,order:[5,6,5]})
 }
 // Adding Run to the asset must not change any old runtime, map or frame bytes where scene has not enabled Run.
 assert.deepEqual(await exp(base),oldG);assert.deepEqual(await exp(base,'phaser'),oldP)
 const v=(await app.call('workspace.inspect')).version,god=await exp(enabled),ph=await exp(enabled,'phaser'),manifest=parse(god,'scene.json')
 assert.deepEqual(manifest,parse(ph,'assets/scene.json'));assert.equal(manifest.player.runSpeed,12)
 assert.deepEqual(manifest.player.clips.run,manifest.player.views.down.run)
 for(const direction of eightScenePlayerDirections){
  const run=manifest.player.views[direction].run
  assert.deepEqual(run.map(f=>f.duration),[70,85,70]);assert.deepEqual(run.map(f=>f.event),['run-near','run-far','run-near'])
  for(const [i,j] of [5,6,5].entries()){
   const src=await call('render.preview',{assetId:directionSet.members[direction],frame:j})
   assert.deepEqual(Buffer.from(god[run[i].image]),Buffer.from(src.data,'base64'))
   assert.deepEqual(god[run[i].image],ph['assets/'+run[i].image])
  }
 }
 assert.deepEqual(god['preview.png'],oldG['preview.png'])
 const gcode=Buffer.from(god['scene-main.gd']).toString(),pcode=Buffer.from(ph['game.js']).toString()
 assert.match(gcode,/InputMap.action_add_event\(&"spriteforge_run", run_key\)/)
 assert.match(gcode,/direction.limit_length\(\) \* \(run_speed if running else walk_speed\)/)
 assert.match(gcode,/movement.y \*= walk_projection_y/)
 assert.match(gcode,/&"run" if running else &"walk".*distance_squared_to\(last\)/)
 assert.match(pcode,/motion.normalize\(\).scale\(arrows.shift.isDown \? runSpeed : walkSpeed\)/)
 assert.match(pcode,/motion.y \*= walkProjectionY/)
 assert.match(pcode,/sinceMove < 40 \? \(arrows.shift.isDown \? 'run' : 'walk'\) : 'idle'/)
 assert.equal((await app.call('workspace.inspect')).version,v)
 for(const player of [
  {...enabled.player,runSpeed:6},{...enabled.player,runSpeed:5},{...enabled.player,runSpeed:513},
  {...enabled.player,walkSpeed:undefined,walkProjectionY:undefined},{...enabled.player,directionMode:undefined}
 ])await invalid({...enabled,player})
 const last=directionSet.members['up-right']
 await call('timeline.clip',{assetId:last,tag:'run',direction:'up-right',loop:false,order:[5,6]})
 await invalid(enabled);assert.deepEqual(await exp(base),oldG)
 await call('timeline.clip',{assetId:last,tag:'run',direction:'up-right',loop:true,order:[5,6,5]})
 const saved=await call('scene.stage.save',{scene:enabled,name:'Run scene'})
 const projectId=(await call('project.import_file',{data:(await call('project.export_file')).data})).id
 const a=(await app.call('asset.inspect',{projectId,assetId:saved.assetId})).result.asset
 assert.deepEqual(a.sceneStage,enabled)
 const noProjection={...enabled,player:{...enabled.player,walkProjectionY:undefined}}
 const ng=await exp(noProjection),np=await exp(noProjection,'phaser')
 assert.deepEqual(parse(ng,'scene.json'),parse(np,'assets/scene.json'))
 assert.match(Buffer.from(ng['scene-main.gd']).toString(),/player.velocity = direction.limit_length\(\) \* \(run_speed if running else walk_speed\)/)
 assert.doesNotMatch(Buffer.from(ng['scene-main.gd']).toString(),/movement.y \*= walk_projection_y/)
})
test('generated runtime refuses malformed opt-in configuration without changing legacy generator',()=>{
 assert.throws(()=>sceneGodotProjectFiles({animatedPlayer:true,explicitRunSpeed:true}))
 const manifest={props:[],player:{directionMode:'eight',walkSpeed:6,runSpeed:12,views:{}}}
 assert.throws(()=>scenePhaserProjectFiles({manifest,tileset:{},map:{},atlas:Buffer.from([1])}))
})
