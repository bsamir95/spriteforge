import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Engine} from '../core/index.js'

function fixture(t,dir,projectFile,beforeFile,afterFile,planFile){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const imported=call('project.import_file',{data:readFileSync(dir+projectFile).toString('base64')})
 const projectId=imported.result.id,invoke=(tool,args={})=>call(tool,{projectId,...args})
 const config=JSON.parse(readFileSync(dir+planFile))
 const before=invoke('scene.stage.preview',{assetId:config.originalAssetId})
 const after=invoke('scene.stage.preview',{assetId:config.savedAssetId})
 assert.deepEqual(Buffer.from(before.result.data,'base64'),readFileSync(dir+beforeFile))
 assert.deepEqual(Buffer.from(after.result.data,'base64'),readFileSync(dir+afterFile))
 return {invoke,config,before,after}
}
test('actual forest grove replays all three native brush strokes without writing; 20 placements and final pixels exact',t=>{
 const {invoke,config,before,after}=fixture(t,'sample/asset-production-pro/pilot5-forest/','forest-grove.spriteforge','forest-before.png','forest-after-native.png','forest-plan.json')
 const version=before.version
 let scene=before.result.scene,last
 for(const entry of config.records){
  const r=invoke('scene.prop_brush.preview',{scene,...entry.args})
  assert.equal(r.version,version)
  assert.deepEqual(r.result.scene,entry.metrics.scene)
  assert.deepEqual(r.result.added,entry.metrics.added)
  assert.equal(r.result.placed,entry.metrics.requested)
  scene=r.result.scene;last=r
 }
 assert.equal(last.result.data,after.result.data)
 assert.equal(scene.props.length-before.result.scene.props.length,20)
 assert.deepEqual(scene.props.slice(0,before.result.scene.props.length),before.result.scene.props)
})
test('actual quarry replays 10 native brush placements, 3 shape variants and exact saved project',t=>{
 const {invoke,config,before,after}=fixture(t,'sample/asset-production-pro/pilot5-quarry/','quarry-brush.spriteforge','quarry-before.png','quarry-after-native.png','quarry-plan.json')
 const {assetId,...args}=config.args
 const r=invoke('scene.prop_brush.preview',{scene:before.result.scene,...args})
 assert.equal(r.version,before.version)
 assert.equal(r.result.placed,10)
 assert.equal(new Set(r.result.added.map(p=>p.assetId)).size,3)
 assert.deepEqual(r.result.scene,config.plan.scene)
 assert.equal(r.result.data,after.result.data)
 assert.deepEqual(r.result.scene.props.slice(0,5),before.result.scene.props)
 assert.equal(r.result.unplaced,0)
})
