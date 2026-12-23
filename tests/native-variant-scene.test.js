import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Engine} from '../core/index.js'

test('actual authored family scene reduces fixed-position nearest repetition and preserves native prop source',t=>{
 const dir='sample/asset-production-pro/pilot4/'
 const plan=JSON.parse(readFileSync(dir+'variant-plan.json'))
 const kit=JSON.parse(readFileSync(dir+'kit-review.json'))
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const projectId=call('project.import_file',{data:readFileSync(dir+'variant-families.spriteforge').toString('base64')}).result.id
 const invoke=(tool,args={})=>call(tool,{projectId,...args})
 const prior=invoke('scene.stage.preview',{assetId:plan.originalAssetId}).result
 const after=invoke('scene.stage.preview',{assetId:plan.savedAssetId}).result
 assert.deepEqual(Buffer.from(prior.data,'base64'),readFileSync(dir+'variant-before.png'))
 assert.deepEqual(Buffer.from(after.data,'base64'),readFileSync(dir+'variant-after-native.png'))
 assert.deepEqual(prior.scene.props.map(p=>[p.x,p.y]),after.scene.props.map(p=>[p.x,p.y]))
 const pairCount=scene=>{
  let n=0
  for(const {members} of plan.plan.usage){
   const ids=new Set(members.map(m=>m.assetId)),props=scene.props.filter(p=>ids.has(p.assetId))
   for(let i=0;i<props.length;i++)for(let j=i+1;j<props.length;j++){
    const a=props[i],b=props[j]
    if(a.assetId===b.assetId&&(a.x-b.x)**2+(a.y-b.y)**2<=plan.maxNeighborDistance**2)n++
   }
  }
  return n
 }
 assert.equal(pairCount(prior.scene),9);assert.equal(pairCount(after.scene),0)
 assert.equal(plan.plan.beforeSameNeighborPairs,9);assert.equal(plan.plan.afterSameNeighborPairs,0)
 assert.equal(plan.plan.changes.length,9)
 assert.equal(kit.validation.status,'Passed')
 for(const p of kit.items.filter(x=>x.shapeComparison)){
  assert.ok(!p.shapeComparison.native.exact&&!p.shapeComparison.reflected.exact)
  assert.ok(p.shapeComparison.native.changedPositions>0)
 }
 for(const p of after.scene.props)assert.ok(p.collisionFootprints?.length===1)
})
