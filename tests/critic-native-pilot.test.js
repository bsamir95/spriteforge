import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {decode} from '../core/raster.js'
import {runPilot} from '../scripts/critic-refinement/native-pilot.js'
const root='sample/critic-refinement/native'
const expected=JSON.parse(readFileSync(root+'/report.json'))
const python=process.env.SPRITEFORGE_TEST_PYTHON
test('real Python critic and SDK bounded overlay repair exactly restore two injected native faults; naturally intact sources abstain',{skip:!python},async()=>{
 const output=mkdtempSync(join(tmpdir(),'sf-critic-native-'))
 try{
  const actual=await runPilot(output,python)
  assert.deepEqual(actual,expected)
  assert.equal(actual.automaticArtScore,false);assert.equal(actual.automaticTraining,false)
  for(const r of actual.results){
    assert.equal(r.actualNative.attempts.length,0);assert.equal(r.actualNative.rewardUnits,0)
    assert.equal(r.control.iterations[0].decision.accepted,true)
    assert.equal(r.control.iterations[0].decision.previousObjective,1)
    assert.equal(r.control.iterations[0].decision.objective,0)
    assert.equal(r.control.iterations[1].decision,'abstain')
    assert.equal(r.control.portableExact,true);assert.equal(r.control.rewardUnits,0)
    for(const n of ['reviewed-region.png','control-fault.png','control-restored.png','control-comparison-4x.png'])assert.deepEqual(readFileSync(join(output,r.name+'-'+n)),readFileSync(join(root,r.name+'-'+n)))
    const base=decode(readFileSync(r.name==='tree'?'sample/native-quality/tree/old-oak.png':'sample/native-quality/rock/rock.png'))
    const fault=decode(readFileSync(join(output,r.name+'-control-fault.png')))
    const fixed=decode(readFileSync(join(output,r.name+'-control-restored.png')))
    let diff=0;for(let i=0;i<base.data.length;i+=4)if(base.data.readUInt32BE(i)!==fault.data.readUInt32BE(i))diff++
    assert.equal(diff,1);assert.deepEqual(base.data,fixed.data)
  }
 }finally{rmSync(output,{recursive:true,force:true})}
})

test('cross-category copper and linen controls transfer the same safe critic operator without retuning',{skip:!python},async()=>{
 const output=mkdtempSync(join(tmpdir(),'sf-critic-cross-'))
 try{
  const actual=await runPilot(output,python,'cross-category')
  const reference=JSON.parse(readFileSync('sample/critic-refinement/cross-category/report.json'))
  assert.deepEqual(actual,reference)
  for(const r of actual.results){
   assert.equal(r.actualNative.rewardUnits,0);assert.equal(r.actualNative.newArtScore,null)
   assert.equal(r.actualNative.attempts.length,0)
   assert.equal(r.control.iterations[0].decision.previousObjective,1)
   assert.equal(r.control.iterations[0].decision.objective,0)
   assert.equal(r.control.exactRecovery,true)
   assert.equal(r.control.portableExact,true)
   assert.deepEqual(readFileSync(join(output,r.name+'-control-restored.png')),readFileSync('sample/critic-refinement/cross-category/'+r.name+'-control-restored.png'))
  }
 }finally{rmSync(output,{recursive:true,force:true})}
})
