import test from 'node:test'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {makeSceneDemo} from '../scripts/fixtures/scene-editor/demo.js'
import {scenePlayerClips} from '../public/scene-player-clips.js'
const unpack=r=>unzipSync(Buffer.from(r.data,'base64'))
const parse=(files,k)=>JSON.parse(Buffer.from(files[k]))
test('fresh four authored directions preserve repeated walk entries, optional native speed, source and project reopen',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {call,scene}=await makeSceneDemo(app),views={}
 let k=0
 for(const direction of ['down','left','right','up']){
  const a=await call('asset.create',{name:'Manual '+direction,width:32,height:32,category:'Characters'}),assetId=a.assetId
  await call('draw.set_pixel',{assetId,x:12+k++,y:27,color:'#aabbcc'})
  await call('asset.update',{assetId,patch:{anchor:[.5,29/32]}})
  await call('timeline.frame',{assetId,index:0,action:'duplicate'})
  await call('timeline.frame',{assetId,index:1,action:'update',tag:'walk',duration:90})
  await call('timeline.frame',{assetId,index:1,action:'duplicate'})
  await call('timeline.frame',{assetId,index:2,action:'update',tag:'walk',duration:120})
  await call('draw.set_pixel',{assetId,frame:2,x:16,y:27,color:'#bbaa99'})
  await call('timeline.clip',{assetId,tag:'walk',direction,loop:true,order:[1,2,1]})
  const source=(await call('asset.inspect',{assetId})).asset
  assert.deepEqual(scenePlayerClips(source).walk,[1,2,1])
  views[direction]={kind:'asset',assetId}
 }
 const set=await call('character.create_direction_set',{name:'Manual four views',views})
 const player={assetId:set.assetId},bare={...scene,player}
 const before=(await app.call('workspace.inspect')).version
 const legacyGodot=unpack(await call('scene.stage.export',{scene:bare})),legacyPhaser=unpack(await call('scene.stage.export',{scene:bare,target:'phaser'}))
 assert.equal(parse(legacyGodot,'scene.json').player.walkSpeed,undefined)
 assert.match(Buffer.from(legacyGodot['scene-main.gd']).toString(),/direction.limit_length\(\) \* SPEED/)
 assert.match(Buffer.from(legacyPhaser['game.js']).toString(),/motion.normalize\(\).scale\(110\)/)
 const explicit={...scene,player:{...player,walkSpeed:19.5}}
 const g=unpack(await call('scene.stage.export',{scene:explicit})),p=unpack(await call('scene.stage.export',{scene:explicit,target:'phaser'}))
 const playerMeta=parse(g,'scene.json').player
 assert.deepEqual(playerMeta,parse(p,'assets/scene.json').player);assert.equal(playerMeta.walkSpeed,19.5)
 assert.match(Buffer.from(g['scene-main.gd']).toString(),/configured_speed: Variant = spec.get\("walkSpeed"\)/)
 assert.match(Buffer.from(g['scene-main.gd']).toString(),/direction.limit_length\(\) \* walk_speed/)
 assert.match(Buffer.from(p['game.js']).toString(),/motion.normalize\(\).scale\(walkSpeed\)/)
 for(const view of Object.values(playerMeta.views)){
  assert.deepEqual(view.walk.map(f=>f.duration),[90,120,90])
  assert.equal(view.walk[0].image,view.walk[2].image)
  assert.notEqual(view.walk[0].image,view.walk[1].image)
  assert.deepEqual(g[view.walk[0].image],p['assets/'+view.walk[0].image])
 }
 assert.deepEqual(g['preview.png'],legacyGodot['preview.png'])
 assert.deepEqual(playerMeta.anchor,[16,28])
 const anchored={...explicit,player:{...explicit.player,anchorMode:'authored'}}
 const authoredG=unpack(await call('scene.stage.export',{scene:anchored})),authoredP=unpack(await call('scene.stage.export',{scene:anchored,target:'phaser'}))
 const authoredMeta=parse(authoredG,'scene.json').player
 assert.deepEqual(authoredMeta.anchor,[16,29]);assert.deepEqual(authoredMeta,parse(authoredP,'assets/scene.json').player)
 assert.notDeepEqual(authoredG['preview.png'],g['preview.png'])
 for(const filename of Object.keys(authoredG).filter(k=>/^player-.*\.png$/.test(k)))assert.deepEqual(authoredG[filename],g[filename])

 for(const v of [0,-1,513,Infinity,'19.5']){
  await assert.rejects(app.call('scene.stage.save',{scene:{...scene,player:{...player,walkSpeed:v}}}))
  assert.equal((await app.call('workspace.inspect')).version,before)
 }
 const saved=await call('scene.stage.save',{scene:anchored,name:'Motion proof'})
 const savedScene=(await call('asset.inspect',{assetId:saved.assetId})).asset.sceneStage
 assert.deepEqual(savedScene,anchored)
 const data=(await call('project.export_file')).data,projectId=(await call('project.import_file',{data})).id
 const reopened=(await app.call('asset.inspect',{projectId,assetId:saved.assetId})).result.asset.sceneStage
 assert.deepEqual(reopened,anchored)
 const badMember=set.directionSet.members.left
 await call('asset.update',{assetId:badMember,patch:{anchor:[.5,28/32]}})
 const mismatchVersion=(await app.call('workspace.inspect')).version
 await assert.rejects(app.call('scene.stage.save',{scene:anchored}),/anchors must match/)
 assert.equal((await app.call('workspace.inspect')).version,mismatchVersion)
 await call('asset.update',{assetId:badMember,patch:{anchor:[.5,28.5/32]}})
 await assert.rejects(app.call('scene.stage.preview',{scene:anchored}),/whole pixels/)
 // Legacy output remains available despite differing authored anchors.
 assert.deepEqual(parse(unpack(await call('scene.stage.export',{scene:explicit})),'scene.json').player.anchor,[16,28])
 await call('timeline.frame',{assetId:badMember,index:2,action:'delete'})
 await assert.rejects(app.call('scene.stage.preview',{scene:anchored}),/every linked cardinal view/)

})
test('held entries require all distinct drawings and cap total playback entries; mixed tags reject',()=>{
 const source={width:32,height:32,frames:[{tag:'Idle',duration:120},{tag:'Walk',duration:90},{tag:'Walk',duration:120}]}
 const clips=order=>({...source,clips:[{tag:'Walk',order}]})
 assert.deepEqual(scenePlayerClips(clips([1,2,1])).walk,[1,2,1])
 assert.equal(scenePlayerClips(clips([1,1])),null)
 assert.equal(scenePlayerClips(clips([1,0,2])),null)
 assert.equal(scenePlayerClips(clips([1,2,...Array(31).fill(1)])),null)
 assert.deepEqual(scenePlayerClips(clips([1,2,...Array(30).fill(1)])).walk.length,32)
 assert.equal(scenePlayerClips({...source,frames:source.frames.slice(0,2)}),null)
})
