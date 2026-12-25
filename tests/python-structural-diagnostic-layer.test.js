import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { encode, diagnoseLayer } from '../scripts/python-structural-quality/diagnostic-layer-proof.js'

const python=process.env.SPRITEFORGE_TEST_PYTHON
const optional={skip:!python}
const script=resolve('scripts/python-structural-quality/diagnostic-layer-track.py')
const pix=(x,y,c=[21,42,63,255],data=Buffer.alloc(12*12*4))=>{data.set(c,(y*12+x)*4);return data}
const base=pix(5,6);pix(6,6,[100,100,100,255],base)
const obs=(index,data,anchor=[5,6])=>({index,state:'observed',...encode(data,anchor)})
const payload=(samples,master=encode(base,[5,6]))=>({version:1,width:12,height:12,track:'test rigid layer',master,samples})

test('native proof command: anchored authored V5 rigid parts and controlled mutations',optional,()=>{
 const proof=spawnSync(process.execPath,['scripts/python-structural-quality/diagnostic-layer-proof.js'],{encoding:'utf8',env:{...process.env,SPRITEFORGE_TEST_PYTHON:python},timeout:30000,maxBuffer:1024*1024})
 assert.equal(proof.status,0,proof.stderr||String(proof.error))
 const r=JSON.parse(proof.stdout)
 assert.equal(r.matched,520);assert.equal(r.mismatches,0);assert.equal(r.abstained,0)
 assert.equal(r.rows.length,20);assert.equal(r.sourceUnchanged,true)
 const [a,b,c,d,e,f]=r.controls.samples
 assert.equal(a.status,'match');assert.equal(b.recolored,1);assert.ok(b.examples[0].xy)
 assert.equal(c.missing,r.controls.masterVisiblePixels);assert.deepEqual(d.exactShift,[1,0]);assert.equal(e.status,'abstain')
 assert.equal(f.reason,'declared-required-layer-hidden')
})

test('no false flags for permitted translation, transparent RGB, or intentional changes; clip and partial alpha abstain',optional,()=>{
 const translated=pix(6,5);pix(7,5,[100,100,100,255],translated);pix(2,2,[255,30,5,0],translated)
 const partial=Buffer.from(base);partial[4*(6*12+5)+3]=127
 const plus=Buffer.from(base);pix(5,7,[21,42,63,255],plus)
 const exactMissing=Buffer.from(base);exactMissing.fill(0,4*(6*12+6),4*(6*12+7))
 const r=diagnoseLayer(python,payload([obs(0,translated,[6,5]),obs(1,partial),obs(2,pix(0,5)),obs(3,Buffer.alloc(base.length),[10,6]),obs(4,plus),obs(5,exactMissing),{index:6,state:'unknown',reason:'non-translation-pose'}]))
 assert.equal(r.samples[0].status,'match')
 assert.equal(r.samples[1].reason,'partial-alpha')
 assert.equal(r.samples[2].reason,'touches-canvas-edge')
 assert.equal(r.samples[3].reason,'expected-master-may-clip')
 assert.equal(r.samples[4].extra,1);assert.equal(r.samples[5].missing,1)
 assert.equal(r.samples[6].status,'abstain')
})

test('malformed/ambiguous contracts fail closed; no guessed anchors or master',optional,()=>{
 const ok=obs(0,base)
 for(const bad of [
  {...payload([ok]),foo:1},
  payload([{...ok,anchor:[5.5,6]}]),
  payload([{...ok,sha256:'0'.repeat(64)}]),
  payload([ok,ok]),
  payload([{index:0,state:'unknown',reason:'anything'}]),
  payload([ok],encode(Buffer.alloc(base.length),[5,6])),
  payload([ok],encode(pix(0,5),[5,6])),
  payload([{...ok,rgbaBase64:'???'}]),
  {...payload([ok]),width:129},
 ]){
  const result=spawnSync(python,['-I','-B',script],{input:JSON.stringify(bad),encoding:'utf8'})
  assert.equal(result.status,2,result.stderr);assert.equal(result.stdout,'')
 }
})
