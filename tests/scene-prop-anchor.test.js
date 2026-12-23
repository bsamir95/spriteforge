import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { bitmap, decode, get, png, set } from '../core/raster.js'
import { makeSceneDemo } from '../scripts/fixtures/scene-editor/demo.js'
import { writeFileSync } from 'node:fs'

test('Asymmetric props support explicit native anchors in saved previews and engine export', async t=>{
  const app=studio({database:':memory:'})
  t.after(()=>app.close())
  const {call,scene}=await makeSceneDemo(app)
  const make=async(name,w,h,pixels,ink)=>{
    const art=bitmap(w,h)
    for(const [x,y] of pixels)set(art,x,y,ink)
    return (await call('image.import',{name,png:png(art).toString('base64')})).assetId
  }
  const frontColor=[211,67,74,255],backColor=[31,139,212,255]
  const a=await make('Asymmetric lantern',12,16,[[1,2],[2,2],[2,3],[3,5]],frontColor)
  const b=await make('Asymmetric sign',18,14,[[10,4],[11,4],[12,4],[17,13]],backColor)
  // Both sparse sprites overlap at (206, 116); input order is front then back.
  const props=[
    {assetId:a,x:205,y:120,anchor:[0,6],collision:{width:8,height:8}},
    {assetId:b,x:200,y:116,anchor:[5,4]},
    ...scene.props.slice(1)
  ]
  const authored={...scene,props}
  const result=await call('scene.stage.preview',{scene:authored})
  const raster=decode(Buffer.from(result.data,'base64'))
  assert.deepEqual(get(raster,206,116),frontColor)
  assert.deepEqual(get(raster,212,125),backColor)
  const before=await app.call('workspace.inspect')
  await assert.rejects(app.call('scene.stage.save',{scene:{...scene,props:[{...props[0],anchor:[13,6]}]}}),/native prop anchor/i)
  assert.equal((await app.call('workspace.inspect')).version,before.version)
  const saved=await call('scene.stage.save',{scene:authored,name:'Authored anchors'})
  assert.deepEqual(await call('scene.stage.preview',{assetId:saved.assetId}),result)
  for(const target of ['godot','phaser']){
    const exp=await call('scene.stage.export',{assetId:saved.assetId,target})
    const files=unzipSync(Buffer.from(exp.data,'base64'))
    const meta=JSON.parse(Buffer.from(files[target==='godot'?'scene.json':'assets/scene.json']))
    assert.deepEqual(meta.props[0].anchor,[0,6])
    assert.deepEqual(meta.props[1].anchor,[5,4])
    assert.equal(meta.props[0].x,205)
    assert.equal(meta.props[0].y,120)
    assert.equal(Object.hasOwn(meta.props[2],'anchor'),false)
    if(target==='godot'){
      assert.deepEqual(Buffer.from(files['preview.png']),Buffer.from(result.data,'base64'))
      assert.match(Buffer.from(files['scene-main.gd']).toString(),/sprite.offset = -anchor/)
    }else{
      assert.match(Buffer.from(files['game.js']).toString(),/sprite.setOrigin\(anchor\[0\] \/ sprite.width/)
    }
    if(process.env.SF_ANCHOR_EXPORT)writeFileSync(process.env.SF_ANCHOR_EXPORT+'-'+target+'.zip',Buffer.from(exp.data,'base64'))
  }
})
