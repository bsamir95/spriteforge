import test from 'node:test'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {decode} from '../core/raster.js'
import {makeFieldScene} from '../sample/character-scene-field-pro/fixture.mjs'

test('native field opt-in derives contact from authored down/right action layers and saves exact exported images',()=>{
 const f=makeFieldScene()
 try{
  const before=f.go('workspace.inspect').version
  const base=f.go('scene.stage.preview',{scene:f.base}),field=f.go('scene.stage.preview',{scene:f.field})
  assert.equal(field.data,base.data,'initial bare map unchanged')
  const exports=['godot','phaser'].map(target=>unzipSync(Buffer.from(f.go('scene.stage.export',{scene:f.field,target}).data,'base64')))
  const [g,p]=exports,m=JSON.parse(Buffer.from(g['scene.json']))
  assert.deepEqual(g['scene.json'],p['assets/scene.json'])
  assert.deepEqual(m.player.field.views,{
   down:{dig:[[8,3],[9,3],[10,3]],water:[[10,1],[11,1],[12,1],[13,1]]},
   right:{dig:[[11,3],[12,3],[13,3]],water:[[10,2],[11,2],[12,2],[13,2]]}
  })
  for(const [direction,{dig,water,asset}] of Object.entries(f.donors)){
   for(const [tag,clip,event] of [['field-dig',dig,'dig_ground'],['field-water',water,'pour']]){
    const frames=m.player.views[direction][tag]
    assert.equal(frames.length,clip.order.length)
    assert.deepEqual(frames.flatMap((x,i)=>x.event?[[i,x.event]]:[]),[[3,event]])
    for(const [i,entry] of frames.entries()){
     assert.deepEqual(g[entry.image],p['assets/'+entry.image])
     assert.deepEqual(decode(Buffer.from(g[entry.image])),f.e.store.render(asset,clip.order[i]))
    }
   }
  }
  for(const direction of Object.keys(m.player.views).filter(d=>!['down','right'].includes(d)))
   assert.ok(!m.player.views[direction]['field-dig']&&!m.player.views[direction]['field-water'])
  for(const [name,image] of [['field-dug.png',f.art.dugImage],['field-wet.png',f.art.wetImage]]){
   assert.deepEqual(g[name],p['assets/'+name]);assert.deepEqual(decode(Buffer.from(g[name])),image)
  }
  const cases=[
   s=>s.player.field.cells.push(s.player.field.cells[0]),
   s=>s.player.field.cells=[[0,0]],
   s=>s.blocked.push(s.player.field.cells[0]),
   s=>s.player.field.wetAssetId=s.player.field.dugAssetId,
   s=>s.player.field.dugAssetId=s.mapId,
   s=>delete s.player.walkProjectionY,
   s=>s.player.carry={propIndex:0,carrySpeed:8},
   s=>s.player.field.mode='all',
   s=>s.player.field.cells=[[31,31]]
  ]
  for(const mutate of cases){let scene=structuredClone(f.field);mutate(scene);const r=f.raw('scene.stage.save',{scene});assert.ok(!r.ok,'invalid native field saved')}
  assert.equal(f.go('workspace.inspect').version,before)
  const saved=f.go('scene.stage.save',{scene:f.field,name:'Field native test'})
  const a=f.get(saved.assetId)
  for(const id of [f.art.dugAssetId,f.art.wetAssetId])assert.ok(a.references.includes(id))
  const file=f.go('project.export_file').data,reopened=f.call('project.import_file',{data:file}).id
  assert.deepEqual(f.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId}).data,field.data)
  f.assertSourceUnchanged()
 }finally{f.close()}
})
