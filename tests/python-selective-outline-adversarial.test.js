import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { studio } from '../sdk.js'
import { prepare,restoreWell,validatedCandidates } from '../scripts/python-selective-outline/pilot.js'

const python=process.env.SPRITEFORGE_TEST_PYTHON
const opts={skip:!(python&&spawnSync(python,['--version']).status===0)}
const detector=fileURLToPath(new URL('../scripts/python-selective-outline/detect.py',import.meta.url))
const run=p=>spawnSync(python,['-I','-B',detector],{input:JSON.stringify(p),encoding:'utf8'})
const rehash=(packet,patch={})=>{
 const {digest,...body}=packet
 const p={...body,...patch}
 return {...p,digest:createHash('sha256').update(JSON.stringify(p)).digest('hex')}
}
test('strict selective outline verifier rejects duplicate/overlong review points and rehashed unauthorized malformed packets',opts,async()=>{
 const app=studio({database:':memory:'})
 try{
  const s=await restoreWell(app)
  const before=(await app.call('asset.inspect',{assetId:s.assetId})).result.asset
  const version=(await app.call('workspace.inspect')).version
  for(const points of [[[19,5],[19,5],[20,5]],[[19,5,'extra'],[20,5]],[[19.25,5]],[[999,5]]])
   await assert.rejects(()=>prepare(app,{...s,points,python}))
  const r=await prepare(app,{...s,python})
  assert.equal(r.edits.length,14)
  const bogusGuard=Buffer.from(r.packet.guard,'base64')
  bogusGuard[0]=2
  for(const patch of [
   {palette:[],to:'#ffffff'},
   {guard:bogusGuard.toString('base64')},
   {unknown:'untrusted'},
  ]){
   const p=rehash(r.packet,patch)
   const result={digest:p.digest,edits:r.edits.map(e=>({...e,to:p.to}))}
   assert.throws(()=>validatedCandidates(p,result))
   const out=run(p);assert.equal(out.status,2);assert.equal(out.stdout,'')
  }
  const source=Buffer.from(r.packet.source,'base64')
  const target=r.edits[0],inward=((target.y+1)*r.packet.width+target.x)*4
  assert.equal(source[inward+3],255)
  source[inward+3]=127
  const altered=rehash(r.packet,{source:source.toString('base64')})
  const child=run(altered);assert.equal(child.status,0,child.stderr)
  const safe=validatedCandidates(altered,JSON.parse(child.stdout))
  assert.ok(!safe.some(e=>e.x===target.x&&e.y===target.y),'partially transparent inward contact must abstain')
  assert.equal((await app.call('workspace.inspect')).version,version)
  assert.deepEqual((await app.call('asset.inspect',{assetId:s.assetId})).result.asset,before)
 }finally{app.close()}
})
