import test from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { bitmap, png, set } from '../core/raster.js'
import { makeSceneDemo } from '../scripts/fixtures/scene-editor/demo.js'

test('Independent local prop footprints preserve a pass-through arch and atomic validation',async t=>{
  const app=studio({database:':memory:'})
  t.after(()=>app.close())
  const {call,scene}=await makeSceneDemo(app)
  const raster=bitmap(64,64)
  // Exact geometry matches the production arch's native contact positions, not its artwork.
  for(let y=18;y<58;y++)for(let x=3;x<59;x++){
    if(y<33||x<25||x>=41)set(raster,x,y,[109,100,89,255])
  }
  const assetId=(await call('image.import',{name:'Arch collision fixture',png:png(raster).toString('base64')})).assetId
  const collisionFootprints=[{dx:-18,dy:-1,width:22,height:8},{dx:18,dy:-1,width:18,height:8}]
  const prop={assetId,x:319,y:237,anchor:[32,55],collisionFootprints}
  const authored={...scene,blocked:[],props:[prop]}
  const result=await call('scene.stage.preview',{scene:authored})
  const noCollision=await call('scene.stage.preview',{scene:{...authored,props:[{assetId,x:319,y:237,anchor:[32,55]}]}})
  assert.equal(result.data,noCollision.data)
  const before=(await app.call('workspace.inspect')).version
  for(const [bad,pattern] of [
    [{...prop,collision:{width:16,height:8}},/choose either/i],
    [{...prop,x:10},/outside the map/i],
    [{...prop,collisionFootprints:[{dx:0,dy:0,width:100,height:8}]},/64|too big/i],
    [{...prop,collisionFootprints:Array(5).fill(collisionFootprints[0])},/4|too big/i],
    [{...prop,x:64,y:177},/overlaps/i],
  ]){
    await assert.rejects(app.call('scene.stage.save',{name:'Invalid',scene:{...authored,props:[bad]}}),pattern)
    assert.equal((await app.call('workspace.inspect')).version,before)
  }
  const save=await call('scene.stage.save',{scene:authored,name:'Native arch'})
  assert.deepEqual(await call('scene.stage.preview',{assetId:save.assetId}),result)
  for(const target of ['godot','phaser']){
    const exp=await call('scene.stage.export',{assetId:save.assetId,target})
    const files=unzipSync(Buffer.from(exp.data,'base64'))
    const meta=JSON.parse(Buffer.from(files[target==='godot'?'scene.json':'assets/scene.json']))
    assert.deepEqual(meta.props[0].collisionFootprints,collisionFootprints)
    assert.equal(Object.hasOwn(meta.props[0],'collision'),false)
    if(process.env.SF_FOOTPRINT_EXPORT)writeFileSync(process.env.SF_FOOTPRINT_EXPORT+'-'+target+'.zip',Buffer.from(exp.data,'base64'))
  }
})
