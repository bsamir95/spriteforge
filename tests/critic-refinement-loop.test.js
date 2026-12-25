import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {bitmap, color, get, set} from '../core/raster.js'
import {createCriticSession} from '../scripts/critic-refinement/loop.js'

const B='#608040',A='#c0c080',C='#a05020',D='#332244',OTHER='#123456'
const palette=[B,A,C,D]
const sha=data=>createHash('sha256').update(data).digest('hex')
const paint=(r,x,y,c)=>set(r,x,y,color(c))
function solid(w=9,h=9){
 const r=bitmap(w,h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)paint(r,x,y,B)
 return r
}
function fixture(){
 const raster=solid()
 paint(raster,3,3,A);paint(raster,6,6,C)
 return {raster,reviewedMask:new Uint8Array(81).fill(1),protectedMask:new Uint8Array(81)}
}
function create(f,o={}){
 return createCriticSession(f.raster,{palette,reviewedMask:f.reviewedMask,protectedMask:f.protectedMask,...o})
}
function command(s,edits){
 const snap=s.snapshot()
 return {version:1,operation:'recolor-isolated-pixel',source:{sha256:snap.sourceSha256,width:snap.raster.w,height:snap.raster.h},reviewMaskSha256:snap.reviewMaskSha256,edits}
}
const edit=(x,y,from=A,to=B)=>({x,y,from,to})
const plain=c=>JSON.parse(JSON.stringify(c))

test('bounded refinement accepts exact opaque reviewed material edits, reduces objective and preserves source bytes/alpha',()=>{
 const f=fixture()
 // Colors outside the material region may belong to different materials.
 f.reviewedMask[0]=0;set(f.raster,0,0,[18,52,86,0])
 const original=Buffer.from(f.raster.data)
 const s=create(f,{maxEditsPerAttempt:1})
 const start=s.snapshot()
 assert.equal(start.objective,2)
 assert.equal(start.sourceSha256,sha(original))
 assert.equal(start.reviewMaskSha256,sha(f.reviewedMask))
 const first=s.propose()
 assert.deepEqual(first.edits,[edit(3,3)])
 const r1=s.attempt(plain(first))
 assert.equal(r1.reason,'accepted');assert.equal(r1.previousObjective,2);assert.equal(r1.objective,1)
 assert.deepEqual(r1.appliedEdits,[edit(3,3)]);assert.equal(r1.reward,null);assert.equal(r1.artisticScore,null)
 assert.equal(s.attempt(first).reason,'stale-source')
 const second=s.propose()
 assert.deepEqual(second.edits,[edit(6,6,C)])
 const r2=s.attempt(second)
 assert.equal(r2.accepted,true);assert.equal(r2.objective,0)
 const finish=s.snapshot()
 assert.equal(finish.accepted,2);assert.equal(finish.attempts,3);assert.equal(finish.stopped,true)
 assert.equal(finish.stopReason,'no-eligible-isolated-pixels')
 assert.deepEqual(get(finish.raster,3,3),color(B));assert.deepEqual(get(finish.raster,6,6),color(B))
 assert.deepEqual(get(finish.raster,0,0),[18,52,86,0])
 for(let i=3;i<original.length;i+=4)assert.equal(finish.raster.data[i],original[i])
 assert.deepEqual(f.raster.data,original)
 // Returned bytes and command arrays are detached, not mutable session state.
 finish.raster.data.fill(0);second.edits[0].to=OTHER
 assert.equal(s.snapshot().sourceSha256,r2.sourceSha256)
 assert.equal(s.propose(),null)
 assert.equal(s.attempt(first).reason,'no-eligible-isolated-pixels')
 assert.equal(s.snapshot().attempts,3)
})

test('malformed, untrusted, stale and unsupported commands consume exactly the bounded attempt budget',()=>{
 const f=fixture(),s=create(f,{maxIterations:5})
 const before=s.snapshot().sourceSha256
 const base=s.propose()
 const cases=[
  [{...base,artisticScore:100},'invalid-command'],
  [{...base,operation:'execute-free-text'},'unsupported-operation'],
  [{...base,source:{...base.source,width:10}},'stale-source'],
  [{...base,reviewMaskSha256:'0'.repeat(64)},'stale-review-mask'],
  [{...base,edits:[edit(3,3,A,OTHER)]},'palette-violation']
 ]
 for(const [p,reason] of cases){
  const r=s.attempt(p);assert.equal(r.reason,reason);assert.equal(r.accepted,false);assert.equal(r.sourceSha256,before)
  assert.equal(r.objective,2);assert.deepEqual(r.appliedEdits,[])
 }
 assert.equal(s.snapshot().attempts,5);assert.equal(s.snapshot().stopped,true)
 assert.equal(s.snapshot().stopReason,'iteration-budget')
 assert.equal(s.propose(),null)
 assert.equal(s.attempt(base).reason,'iteration-budget')
 assert.equal(s.snapshot().attempts,5)
})

test('unreviewed, protected, edge, partial alpha, stale pixels and nonconsensus edits are rejected atomically',()=>{
 const cases=[
  {modify:()=>{},e:edit(0,3,B,A),reason:'edge-or-out-of-bounds'},
  {modify:()=>{},e:edit(-1,3,B,A),reason:'edge-or-out-of-bounds'},
  {modify:()=>{},e:edit(3,3,C,B),reason:'stale-pixel'},
  {modify:()=>{},e:edit(3,3,A,C),reason:'unsafe-neighborhood'},
  {modify:()=>{},e:edit(3,3,A,A),reason:'no-op'},
  {modify:f=>{f.protectedMask[3*9+3]=1},e:edit(3,3),reason:'unreviewed-or-protected'},
  {modify:f=>{f.reviewedMask[3*9+3]=0},e:edit(3,3),reason:'unreviewed-or-protected'},
  {modify:f=>{f.protectedMask[2*9+3]=1},e:edit(3,3),reason:'unsafe-neighborhood'},
  {modify:f=>{f.reviewedMask[2*9+3]=0},e:edit(3,3),reason:'unsafe-neighborhood'},
  {modify:f=>set(f.raster,3,3,[192,192,128,127]),e:edit(3,3),reason:'alpha-protected'},
  {modify:f=>set(f.raster,2,2,[96,128,64,0]),e:edit(3,3),reason:'unsafe-neighborhood'},
  {modify:f=>paint(f.raster,2,2,OTHER),e:edit(3,3),reason:'unsafe-neighborhood'},
  {modify:f=>paint(f.raster,2,2,A),e:edit(3,3),reason:'unsafe-neighborhood'}
 ]
 for(const o of cases){
  const f=fixture();o.modify(f)
  const s=create(f),before=s.snapshot()
  assert.ok(before.objective>0,'unrelated safe candidate makes refusal observable')
  const r=s.attempt(command(s,[edit(6,6,C),o.e]))
  assert.equal(r.reason,o.reason)
  assert.equal(r.accepted,false)
  assert.equal(s.snapshot().sourceSha256,before.sourceSha256)
  assert.deepEqual(s.snapshot().raster.data,before.raster.data)
 }
})

test('per-attempt limit, duplicate-coordinate edits and accessor values fail closed without running code',()=>{
 const s=create(fixture(),{maxEditsPerAttempt:1})
 const start=s.snapshot()
 const two=command(s,[edit(3,3),edit(6,6,C)])
 assert.equal(s.attempt(two).reason,'invalid-edit-budget')
 assert.throws(()=>s.propose(2),/budget/)
 const d=create(fixture(),{maxEditsPerAttempt:2})
 assert.equal(d.attempt(command(d,[edit(3,3),edit(3,3)])).reason,'duplicate-edit')
 let invoked=false
 const getter={...s.propose()}
 Object.defineProperty(getter,'operation',{get(){invoked=true;throw new Error('not runnable')}})
 assert.equal(s.attempt(getter).reason,'invalid-command');assert.equal(invoked,false)
 const extraEdit={...edit(3,3),reason:'approved by model'}
 assert.equal(s.attempt(command(s,[extraEdit])).reason,'invalid-edit')
 assert.deepEqual(s.snapshot().raster.data,start.raster.data)
})

test('a technically eligible trial that exposes another isolated pixel is rolled back, never counted as improvement',()=>{
 const raster=solid(6,7),reviewedMask=new Uint8Array(42).fill(1),protectedMask=new Uint8Array(42)
 paint(raster,3,3,A);paint(raster,4,3,C);paint(raster,5,3,D)
 const f={raster,reviewedMask,protectedMask},s=create(f,{maxIterations:2})
 const before=s.snapshot()
 assert.equal(before.objective,1)
 assert.deepEqual(s.propose().edits,[edit(3,3)])
 const rejected=s.attempt(s.propose())
 assert.equal(rejected.reason,'no-strict-improvement')
 assert.equal(rejected.objective,1);assert.equal(rejected.previousObjective,1);assert.equal(rejected.accepted,false)
 assert.deepEqual(s.snapshot().raster.data,before.raster.data)
 assert.equal(s.snapshot().sourceSha256,before.sourceSha256)
 assert.equal(s.attempt(s.propose()).reason,'no-strict-improvement')
 assert.equal(s.snapshot().stopReason,'iteration-budget')
 assert.equal(s.snapshot().accepted,0)
})

test('review/protection buffers and source are copied, unreviewed input abstains, strict config bounds hold',()=>{
 const f=fixture(),s=create(f)
 const baseline=s.snapshot()
 f.raster.data.fill(0);f.reviewedMask.fill(0);f.protectedMask.fill(1)
 assert.equal(s.snapshot().sourceSha256,baseline.sourceSha256)
 assert.equal(s.snapshot().reviewMaskSha256,baseline.reviewMaskSha256)
 assert.equal(s.snapshot().protectedMaskSha256,baseline.protectedMaskSha256)
 assert.equal(s.propose().edits.length,2)
 const empty=fixture()
 empty.reviewedMask.fill(0)
 const stopped=create(empty)
 assert.equal(stopped.snapshot().objective,0);assert.equal(stopped.propose(),null)
 assert.throws(()=>create(fixture(),{maxIterations:6}),/maxIterations/)
 assert.throws(()=>create(fixture(),{maxEditsPerAttempt:33}),/maxEdits/)
 assert.throws(()=>create(fixture(),{minConsensus:6}),/minConsensus/)
 assert.throws(()=>create(fixture(),{reviewedMask:new Uint8Array(81).fill(255)}),/binary/)
 assert.throws(()=>create(fixture(),{reviewedMask:new Uint8Array(80)}),/width\*height/)
 assert.throws(()=>create(fixture(),{palette:[B,B.toUpperCase()]}),/duplicate/)
 assert.throws(()=>createCriticSession({w:513,h:1,data:new Uint8Array(2052)},{palette,reviewedMask:new Uint8Array(513)}),/dimensions/)
 assert.throws(()=>createCriticSession({w:2,h:2,data:new Uint8Array(4)},{palette,reviewedMask:new Uint8Array(4)}),/RGBA/)
})
