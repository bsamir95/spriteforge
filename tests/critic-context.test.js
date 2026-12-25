import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {contextPilot} from '../scripts/critic-refinement/context-pilot.js'
test('actual field scene material alternatives preserve the prior two-placement baseline and exact unrelated pixels',async()=>{
 const out=mkdtempSync(join(tmpdir(),'sf-critic-context-'))
 try{
  const report=await contextPilot(out)
  const sample='sample/critic-refinement/context'
  assert.deepEqual(report,JSON.parse(readFileSync(join(sample,'report.json'))))
  assert.equal(report.changedPixels,763)
  assert.equal(report.originalUnchanged,true)
  assert.equal(report.collisionAndTerrainUnchanged,true)
  for(const n of ['before.png','after.png','comparison.png'])assert.deepEqual(readFileSync(join(out,n)),readFileSync(join(sample,n)))
 }finally{rmSync(out,{recursive:true,force:true})}
})
