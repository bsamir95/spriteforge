import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {decode} from '../core/raster.js'
const fixture=new URL('./fixtures/reference-provider-holdouts/',import.meta.url)
const checkout=fileURLToPath(new URL('../',import.meta.url)),folder=fileURLToPath(fixture)
const read=n=>readFileSync(new URL(n,fixture))
const expected={
 'provider-i':{suggest:[997,18,276,997,18,259],revise:[1006,18,267,1006,18,250]},
 'provider-j':{suggest:[1390,38,116,1390,38,154],revise:[1463,75,6,1463,75,81]},
 'provider-k':{suggest:[644,98,1031,944,0,789],revise:[651,98,1024,951,0,782]}
}
for(const id of Object.keys(expected))test(id+' freezes exclusive authored native ownership and original guard pixels',()=>{
 const src=read(id+'.png'),truth=JSON.parse(read(id+'.json')),r=decode(src),labels=Object.keys(truth.counts)
 assert.equal(createHash('sha256').update(src).digest('hex'),truth.sha256)
 assert.deepEqual([r.w,r.h],[56,56])
 const masks=Object.fromEntries(labels.map(l=>[l,decode(read(id+'-'+l+'.png'))]))
 const guard=new Set(),counts=Object.fromEntries(labels.map(l=>[l,0]))
 for(const [x,y,w,h] of truth.guards)for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)guard.add(j*56+i)
 assert.equal(guard.size,truth.counts.guard)
 for(let i=0;i<56*56;i++){
  const actual=labels.filter(l=>masks[l].data[i*4+3]===255)
  if(r.data[i*4+3]){assert.deepEqual(actual,[truth.owner[i]]);counts[truth.owner[i]]++}
  else assert.deepEqual(actual,[])
  assert.equal(guard.has(i),truth.owner[i]==='guard')
 }
 assert.deepEqual(counts,truth.counts)
})
test('recorded blind analyst output: real loopback mock suggest, revise, review/apply and negative transport',{timeout:120000},t=>{
 const out=mkdtempSync(join(tmpdir(),'provider-holdout-replay-'))
 t.after(()=>rmSync(out,{recursive:true,force:true,maxRetries:5,retryDelay:100}))
 const run=(script,...args)=>execFileSync(process.execPath,[join(folder,script),...args],{cwd:checkout,stdio:['ignore','ignore','pipe'],timeout:90000})
 run('replay.mjs',checkout,out,'initial',folder,'recorded-replay')
 run('replay.mjs',checkout,out,'revise',folder,'recorded-replay')
 run('negative.mjs',checkout,out,folder)
 run('grade.mjs',out)
 const initial=JSON.parse(readFileSync(join(out,'initial-transport-report.json')))
 const revised=JSON.parse(readFileSync(join(out,'revise-transport-report.json')))
 const negative=JSON.parse(readFileSync(join(out,'negative-transport-report.json')))
 assert.equal(initial.calls,3);assert.equal(revised.calls,3);assert.equal(negative.calls,4)
 assert.equal(initial.mock,true);assert.equal(revised.mock,true);assert.equal(negative.mock,true)
 const report=JSON.parse(readFileSync(join(out,'blind-material-component-scores.json')))
 for(const id of Object.keys(expected)){
  assert.deepEqual(initial.report[id],{status:'ready',validated:true,sourceUnchanged:true})
  const r=revised.report[id]
  assert.equal(r.status,'revised-ready');assert.equal(r.guardPreserved,true);assert.equal(r.compositeExact,true);assert.equal(r.sourceUnchanged,true);assert.equal(r.undo,true)
  for(const phase of ['suggest','revise']){
   const m=report[id][phase].material,c=report[id][phase].component
   assert.deepEqual([m.tp,m.fp,m.unknown,c.tp,c.fp,c.fn],expected[id][phase])
   assert.equal(m.guardSpill,0)
  }
 }
 for(const key of ['malformedLabel','localStampDestinationNoCall','wrongResponseStamp','wrongReviewNoCall','staleDuringRequest'])assert.equal(negative.results[key],true)
 assert.equal(negative.results.overlap.status,'invalid')
 assert.match(negative.results.overlap.diagnostic.message,/478/)
})
