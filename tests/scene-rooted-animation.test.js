import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {unzipSync} from 'fflate'
import {scenePropRootFootprint,validScenePropAnimationCollision} from '../public/scene-prop-animation.js'

test('explicit source-owned fixed root: valid clip, one exact footprint, immutable save/export/reopen; other forms reject',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const projectId=(await app.call('project.create',{name:'Fixed root smoke'})).result.id
 const full=(tool,args={},id=projectId)=>app.call(tool,{projectId:id,...args}),go=async(...args)=>(await full(...args)).result
 const assetId=(await go('asset.create',{name:'Tree',category:'Props',width:16,height:20})).assetId
 await go('draw.stroke',{assetId,kind:'rectangle',filled:true,color:'#79563f',points:[[6,10],[9,18]]})
 await go('draw.stroke',{assetId,kind:'rectangle',filled:true,color:'#405d3b',points:[[3,2],[12,10]]})
 await go('asset.update',{assetId,patch:{anchor:[.5,.9],collision:{x:6,y:14,width:4,height:4}}})
 await go('timeline.frame',{assetId,index:0,action:'update',tag:'wind',duration:100})
 await go('timeline.frame',{assetId,index:0,action:'duplicate'})
 await go('draw.set_pixel',{assetId,frame:1,x:13,y:4,color:'#405d3b'})
 await go('timeline.clip',{assetId,tag:'wind',direction:'none',loop:true})
 const asset=(await go('asset.inspect',{assetId})).asset,root=scenePropRootFootprint(asset)
 assert.deepEqual(root,{anchor:[8,18],box:{dx:0,dy:-2,width:4,height:4}})
 const mapId=(await go('tileset.save',{name:'Map',grid:Array(4).fill('000000')})).assetId
 const prop={assetId,x:96,y:80,anchor:root.anchor,animation:{tag:'wind',phaseMs:0,collisionMode:'fixed-root'},collisionFootprints:[root.box]}
 const scene={mapId,spawn:[1,2],blocked:[],props:[prop]}
 assert.ok(validScenePropAnimationCollision(asset,prop))
 const before=(await full('workspace.inspect')).version
 for(const invalid of [
   {...prop,animation:{tag:'wind'}},
   {...prop,collisionFootprints:undefined},
   {...prop,collision:{width:4,height:4}},
   {...prop,collisionFootprints:[{...root.box,dx:1}]},
   {...prop,anchor:[8,17]},
   {...prop,animation:{tag:'wind',collisionMode:'dynamic'}},
   {...prop,collisionFootprints:[root.box,root.box]},
   {...prop,x:1},
   {...prop,x:48,y:80},
   {...prop,style:'cartoon'}
 ]){
  const draft={...scene,props:[invalid]}
  await assert.rejects(full('scene.stage.preview',{scene:draft}))
  await assert.rejects(full('scene.stage.save',{scene:draft}))
 }
 assert.equal((await full('workspace.inspect')).version,before)
 const preview=await go('scene.stage.preview',{scene});assert.deepEqual(preview.scene,scene)
 const savedId=(await go('scene.stage.save',{scene,name:'Fixed root'})).assetId
 const versions=(await full('workspace.inspect')).version
 // Source authored collision/anchor are dependency-bound, not per-placement override.
 await assert.rejects(full('asset.update',{assetId,patch:{collision:{x:6,y:14,width:6,height:4}}}),/collision/)
 assert.equal((await full('workspace.inspect')).version,versions)
 let manifest
 for(const target of ['godot','phaser']){
  const pack=unzipSync(Buffer.from((await go('scene.stage.export',{assetId:savedId,target})).data,'base64'))
  const next=JSON.parse(Buffer.from(pack[target==='godot'?'scene.json':'assets/scene.json']))
  if(manifest)assert.deepEqual(manifest,next)
  manifest=next
  assert.deepEqual(next.props[0].collisionFootprints,[root.box])
  assert.equal(next.props[0].animation.collisionMode,'fixed-root')
  assert.equal(next.props[0].animation.frames.length,2)
 }
 const archive=(await go('project.export_file',{assetIds:[savedId]})).data
 const reopened=(await full('project.import_file',{data:archive})).result.id
 assert.deepEqual((await go('scene.stage.preview',{assetId:savedId},reopened)).scene,scene)
 assert.equal((await go('scene.stage.preview',{assetId:savedId},reopened)).data,preview.data)
 // Non-dynamic footprint at least one common opaque root texel across all
 // frames. Removed root in one cel cannot be silently exported as a blocker.
 await go('draw.stroke',{assetId,frame:1,kind:'eraser',size:8,points:[[8,16]]})
 await assert.rejects(full('scene.stage.preview',{assetId:savedId}),/common opaque root pixel/)
})
