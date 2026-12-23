import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const checkout=fileURLToPath(new URL('../',import.meta.url))
const runner=fileURLToPath(new URL('./fixtures/reference-material-pro/evaluate.mjs',import.meta.url))
const ids=['material-f','material-g','material-h']
test('frozen material efficacy: legacy versus whole appearance and local prototype proposals, no tuning',{timeout:120000},t=>{
 const out=mkdtempSync(join(tmpdir(),'material-efficacy-'))
 t.after(()=>rmSync(out,{recursive:true,force:true,maxRetries:5,retryDelay:100}))
 const tests={
  legacy:[[233,102,564,0,0],[221,15,803,0,0],[175,0,836,0,0]],
  'proposal-v2':[[0,0,797,0,0],[0,0,1024,0,0],[0,0,1011,0,0]],
  'proposal-local':[[104,0,693,0,0],[115,48,909,0,20],[145,43,866,0,0]]
 }
 for(const [method,expected] of Object.entries(tests)){
  execFileSync(process.execPath,[runner,checkout,out,method,...ids],{cwd:checkout,stdio:['ignore','ignore','pipe'],timeout:90000})
  const report=JSON.parse(readFileSync(join(out,method+'-scores.json')))
  for(const [i,id] of ids.entries()){
   const row=report[id],m=row.metrics
   assert.equal(row.examples,18);assert.equal(row.sourceUnchanged,true)
   assert.deepEqual([m.tp,m.fp,m.fn,m.guardSpill,m.ignoredSpill],expected[i])
   assert.equal(m.stoneSpill,0)
   if(method==='proposal-v2'){
    assert.equal(row.details[0].status,'abstain');assert.equal(row.details[0].applied,false)
    assert.equal(row.details[0].counts.classifiedPixels,0)
   }
   if(method==='proposal-local'){
    const d=row.details[0]
    assert.equal(d.status,'ready');assert.equal(d.applied,true);assert.equal(d.guardPreserved,true);assert.equal(d.undo,true)
    assert.equal(m.byMaterial.wood.tp,0)
    assert.equal(d.counts.classifiedPixels,m.tp+m.fp)
   }
  }
 }
})
