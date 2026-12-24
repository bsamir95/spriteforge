import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {list} from '../core/index.js'
const json=path=>JSON.parse(readFileSync(path))
const hash=data=>createHash('sha256').update(data).digest('hex')

test('material learning evidence uses disjoint asset families, validated native hashes, and unreleased research weights',()=>{
 const manifests=['scripts/material-learning/manifest.json','scripts/material-learning/manifest-v2.json'].map(json)
 const v1Test=new Set(manifests[0].examples.filter(x=>x.split==='test').map(x=>x.group))
 const v2Test=new Set(manifests[1].examples.filter(x=>x.split==='test').map(x=>x.group))
 assert.ok([...v2Test].every(g=>!v1Test.has(g)))
 for(let i=0;i<2;i++){
  const version=i+1,base=`sample/material-learning-pro/research-v${version}/`,m=manifests[i],e=json(base+'evaluation.json'),bytes=readFileSync(base+'weights.json'),model=JSON.parse(bytes)
  const groups=new Map();for(const row of m.examples){assert.ok(!groups.has(row.group)||groups.get(row.group)===row.split);groups.set(row.group,row.split)}
  assert.equal(e.dataset.examples.length,m.examples.length)
  assert.equal(new Set(e.dataset.examples.map(x=>x.rgbaSha256)).size,m.examples.length)
  for(const row of e.dataset.examples)assert.equal(hash(readFileSync(row.project)),row.sourceProjectSha256,row.project)
  assert.equal(hash(bytes),e.weightsSha256);assert.equal(e.status,'research-only');assert.equal(model.status,'research-only')
  assert.ok(e.history.length>1&&e.history.some(r=>r.epoch===e.bestEpoch))
  assert.equal(e.testRaw.confusion.flat().reduce((a,b)=>a+b,0),e.samples.test.pixels)
 }
 assert.ok(!list().some(t=>t.name.startsWith('material_learning.')||t.name==='python_analysis.predict_material'))
})
