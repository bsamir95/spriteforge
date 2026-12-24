import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Engine} from '../core/index.js'
import {bitmap,blit,png,decode} from '../core/raster.js'
import {prepareSceneStage} from '../core/scene-stage.js'
const at=p=>new URL('../sample/'+p,import.meta.url)
const read=p=>readFileSync(at(p))
function fixture(){
  const e=new Engine(':memory:')
  const call=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
  const projectId=call('project.import_file',{data:read('scene-native-three-field-pro/evidence/scene-three-field.spriteforge').toString('base64')}).id
  const go=(t,args={})=>call(t,{projectId,...args}),raw=(t,args={})=>e.call(t,{projectId,...args})
  const p=e.store.load(projectId).p,saved=Object.values(p.assets).find(a=>a.sceneStage?.player?.field?.mode==='down-left-right')
  const a=p.assets[p.assets[saved.sceneStage.player.assetId].directionSet.members.down]
  const clips=Object.fromEntries(['plant','harvest'].map(tag=>[tag,a.clips.find(c=>c.tag===tag)]))
  const layer=name=>a.layers.find(l=>l.name===name)
  const ground={
    seed:e.store.render(a,clips.plant.order[4],layer('Planting seed').id),
    crop:e.store.render(a,clips.harvest.order[0],layer('Harvest planted turnip').id)
  }
  const translate=(r,dx=-8,dy=-12)=>blit(bitmap(32,32),r,dx,dy)
  const importArt=(name,r)=>go('image.import',{name,category:'Terrain',png:png(r).toString('base64')}).assetId
  const seed=importArt('Native seed overlay',translate(ground.seed)),crop=importArt('Native crop overlay',translate(ground.crop))
  const original=structuredClone(saved.sceneStage),scene=structuredClone(original)
  scene.player.field.cultivation={seedAssetId:seed,cropAssetId:crop,ripeCells:[]}
  const ripe=structuredClone(scene);ripe.player.field.cultivation.ripeCells=[[3,4]]
  const prepare=scene=>prepareSceneStage({p:e.store.load(projectId).p,store:e.store},{scene})
  return {e,call,go,raw,prepare,projectId,a,clips,ground,translate,importArt,original,scene,ripe,seed,crop,saved}
}
test('native cultivation separates exactly owned world pixels; seed/crop remain editable and initial ripe preview reopens identically',()=>{
  const f=fixture()
  try{
    const before=f.e.store.load(f.projectId),plant=f.prepare(f.scene),ripe=f.prepare(f.ripe)
    assert.deepEqual(plant.preview,f.prepare(f.original).preview,'bare cultivation preview changed')
    assert.deepEqual(plant.terrain,ripe.terrain,'source terrain changed')
    assert.notDeepEqual(plant.preview,ripe.preview,'ripe preview has no visible crop')
    const field=ripe.player.field,manifest=field.manifest.cultivation
    assert.deepEqual(manifest.ripeCells,[[3,4]])
    assert.deepEqual(manifest.actions.plant,{offsets:[[10,2],[11,2],[12,2]],root:[8,16],event:'plant_seed'})
    assert.deepEqual(manifest.actions.harvest.root,[8,16])
    const ground=field.groundImages
    assert.deepEqual(ground[manifest.seedImage],f.translate(f.ground.seed))
    assert.deepEqual(ground[manifest.cropImage],f.translate(f.ground.crop))
    const frames=field.viewFrames.down
    assert.equal(frames.size,6)
    for(const [tag,positions,world] of [['plant',[3,4,5],f.ground.seed],['harvest',[0,1,2],f.ground.crop]]){
      for(const pos of positions){
        const i=f.clips[tag].order[pos],r=frames.get(i)
        assert.notDeepEqual(r,f.e.store.render(f.a,i))
        assert.deepEqual(blit(blit(bitmap(32,32),world),r),f.e.store.render(f.a,i))
      }
    }
    for(const d of Object.keys(ripe.player.views)){
      const orders=ripe.player.views[d].orders
      if(d==='down')assert.deepEqual([orders['field-plant'],orders['field-harvest']],[f.clips.plant.order,f.clips.harvest.order])
      else assert.ok(!orders['field-plant']&&!orders['field-harvest'])
    }
    assert.deepEqual(f.e.store.load(f.projectId).p,before.p)
    assert.deepEqual(f.e.store.load(f.projectId).row,before.row)
    const saved=f.go('scene.stage.save',{name:'Native ripe cultivation test',scene:f.ripe})
    const live=f.e.store.load(f.projectId).p.assets[saved.assetId]
    assert.ok(live.references.includes(f.seed)&&live.references.includes(f.crop))
    const exported=f.go('project.export_file',{assetIds:[saved.assetId]})
    assert.ok(exported.selection.retainedAssetIds.includes(f.seed)&&exported.selection.retainedAssetIds.includes(f.crop))
    assert.ok(exported.selection.portableBytes<18000000)
    const reopened=f.call('project.import_file',{data:exported.data}).id
    assert.deepEqual(decode(Buffer.from(f.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId}).data,'base64')),ripe.preview)
    // Existing saved source scene and 420 actor are untouched.
    const state=f.e.store.load(f.projectId).p
    assert.deepEqual(state.assets[f.a.id],before.p.assets[f.a.id])
    assert.deepEqual(state.assets[f.saved.id],before.p.assets[f.saved.id])
  }finally{f.e.store.db.close()}
})
test('cultivation validates exact source artwork and fails closed for invalid state, metadata or source ownership',()=>{
  const f=fixture()
  try{
    const wrong=f.translate(f.ground.seed)
    const p=wrong.data.findIndex((v,i)=>i%4===3&&v===255)
    wrong.data[p-3]^=1
    const different=f.importArt('Wrong seed color',wrong),edge=f.importArt('Crop unsafe fringe',f.translate(f.ground.crop,0,-12))
    const before=f.e.store.load(f.projectId)
    for(const mutate of [
      s=>{s.player.field.mode='down-right'},
      s=>{s.player.field.cultivation.ripeCells=[[3,4],[3,4]]},
      s=>{s.player.field.cultivation.ripeCells=[[4,4]]},
      s=>{s.player.field.cultivation.seedAssetId=different},
      s=>{s.player.field.cultivation.cropAssetId=edge},
      s=>{s.player.field.cultivation.seedAssetId=s.player.field.wetAssetId},
      s=>{s.player.field.cultivation.growth=1},
    ]){
      const scene=structuredClone(f.scene);mutate(scene)
      assert.equal(f.raw('scene.stage.save',{scene}).ok,false)
      assert.deepEqual(f.e.store.load(f.projectId).row,before.row)
    }
    for(const tag of ['plant','harvest']){
      const p=structuredClone(before.p),a=p.assets[f.a.id],clip=a.clips.find(c=>c.tag===tag)
      delete a.frames[clip.order[3]].event
      f.e.store.save(p,f.e.store.load(f.projectId).row,'QA fixture: missing cultivation event')
      const state=f.e.store.load(f.projectId)
      assert.equal(f.raw('scene.stage.save',{scene:f.scene}).ok,false)
      assert.deepEqual(f.e.store.load(f.projectId).row,state.row)
      assert.ok(f.raw('scene.stage.preview',{scene:f.original}).ok)
    }
  }finally{f.e.store.db.close()}
})
