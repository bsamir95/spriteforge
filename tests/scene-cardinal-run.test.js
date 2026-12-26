import test from 'node:test'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {makeSceneDemo} from '../scripts/fixtures/scene-editor/demo.js'
import {makeRunActor} from './fixtures/scene-cardinal-run-actor.mjs'
const unpack=r=>unzipSync(Buffer.from(r.data,'base64'))
const parse=(f,n)=>JSON.parse(Buffer.from(f[n]))
test('four-direction opt-in uses authored Run in every aligned view, no fallback; omission and source bytes unchanged',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {call,scene}=await makeSceneDemo(app),{assetId,directionSet}=await makeRunActor(call)
 const base={...scene,player:{assetId,walkSpeed:6,anchorMode:'authored'}}
 const run={...base,player:{...base.player,runSpeed:12}}
 const exp=async(s,target='godot')=>unpack(await call('scene.stage.export',{scene:s,target}))
 const oldG=await exp(base),oldP=await exp(base,'phaser')
 const snap=await call('project.export_file')
 const invalid=async player=>{
  const before=(await app.call('workspace.inspect')).version
  await assert.rejects(app.call('scene.stage.save',{scene:{...scene,player}}))
  assert.equal((await app.call('workspace.inspect')).version,before)
 }
 const god=await exp(run),ph=await exp(run,'phaser'),m=parse(god,'scene.json')
 assert.deepEqual(m,parse(ph,'assets/scene.json'))
 assert.equal(m.player.directionMode,undefined)
 assert.equal(m.player.runSpeed,12);assert.deepEqual(m.player.anchor,[8,13])
 assert.deepEqual(Object.keys(m.player.views).sort(),['down','left','right','up'])
 assert.deepEqual(m.player.clips.run,m.player.views.down.run)
 for(const [direction,id] of Object.entries(directionSet.members)){
  const list=m.player.views[direction].run
  assert.deepEqual(list.map(f=>[f.duration,f.event]),[[70,'run-3'],[85,'run-4'],[70,'run-3']])
  for(const [j,index] of [3,4,3].entries()){
   const png=Buffer.from((await call('render.preview',{assetId:id,frame:index})).data,'base64')
   assert.deepEqual(Buffer.from(god[list[j].image]),png)
   assert.deepEqual(Buffer.from(ph['assets/'+list[j].image]),png)
  }
 }
 assert.equal((await call('project.export_file')).data,snap.data)
 assert.deepEqual(await exp(base),oldG);assert.deepEqual(await exp(base,'phaser'),oldP)
 assert.deepEqual(god['preview.png'],oldG['preview.png'])
 const g=Buffer.from(god['scene-main.gd']).toString(),p=Buffer.from(ph['game.js']).toString()
 assert.match(g,/if not player_directional or not views is Dictionary or views.size\(\) != 4:/)
 assert.match(g,/&"run" if running else &"walk".*0.00000001/)
 assert.match(p,/Invalid four-direction Run player views/)
 assert.match(p,/sinceMove < 40 \? \(arrows.shift.isDown \? 'run' : 'walk'\)/)
 for(const patch of [{runSpeed:6},{runSpeed:513},{walkSpeed:undefined},{directionMode:'eight'}])await invalid({...run.player,...patch})
 const id=directionSet.members.left
 await call('timeline.clip',{assetId:id,tag:'run',direction:'left',loop:false,order:[3,4]})
 await invalid(run.player);assert.deepEqual(await exp(base),oldG)
 await call('timeline.clip',{assetId:id,tag:'run',direction:'left',loop:true,order:[3,4,3]})
 await call('asset.update',{assetId:id,patch:{anchor:[.5,.75]}});await invalid(run.player)
 await call('asset.update',{assetId:id,patch:{anchor:[.5,13/16]}})
 const single=(await call('asset.create',{name:'Unlinked',width:16,height:16})).assetId
 await invalid({...run.player,assetId:single})
 const saved=await call('scene.stage.save',{scene:run,name:'Four run'})
 const reopened=(await app.call('project.import_file',{data:(await call('project.export_file')).data})).result.id
 assert.deepEqual((await app.call('asset.inspect',{projectId:reopened,assetId:saved.assetId})).result.asset.sceneStage,run)
})
