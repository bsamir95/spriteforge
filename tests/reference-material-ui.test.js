import assert from 'node:assert/strict'
import test from 'node:test'
import {eligibleMaterialChoices,materialPreviewArgs} from '../public/reference-material-panel.js'
const eligibility={supportedMaterials:['wood','metal','glass','stone'],materials:[
 {material:'wood',eligible:true},{material:'metal',eligible:true},{material:'glass',eligible:false},{material:'stone',eligible:true},{material:'other',eligible:true}],reviewedVersion:14}
test('only eligible supported independent material choices appear in preview args',()=>{
 assert.deepEqual(eligibleMaterialChoices(eligibility),['wood','metal','stone'])
 assert.deepEqual(materialPreviewArgs({assetId:'a',layerId:'l',eligibility,selected:['stone','wood'],optIn:true}),
   {assetId:'a',layerId:'l',materials:['wood','stone'],expectedVersion:14})
})
test('missing opt-in, insufficient, unsupported, duplicated, stale inputs reject',()=>{
 const base={assetId:'a',layerId:'l',eligibility,selected:['wood','metal'],optIn:true}
 for(const args of [{...base,optIn:false},{...base,selected:['wood']},{...base,selected:['wood','glass']},
   {...base,selected:['wood','other']},{...base,selected:['wood','wood']},{...base,eligibility:{...eligibility,reviewedVersion:undefined}}])
  assert.throws(()=>materialPreviewArgs(args))
})
test('bounded material choice defaults and explicit narrowing',()=>{
 const all=['wood','metal','glass','stone','water','fabric','leather']
 const e={supportedMaterials:all,materials:all.map(material=>({material,eligible:true}))}
 assert.equal(eligibleMaterialChoices(e).length,6)
 assert.deepEqual(eligibleMaterialChoices(e,['leather','wood']),['wood','leather'])
})
