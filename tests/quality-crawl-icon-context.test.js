import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {evaluateCandidates} from '../scripts/quality-learning/gate.js'
const json=p=>JSON.parse(readFileSync(p,'utf8'))
test('Crawl train icon evidence does not reward isolated images with absent authorized inventory context',()=>{
  const root='sample/quality-learning-pro/crawl-icons';const m=json(root+'/manifest.json'),data=json('sample/material-data-pro/manifest.json')
  assert.deepEqual(m.groupLocks,{crawl:'train'})
  assert.equal(m.candidates.length,5)
  for(const c of m.candidates){
    assert.ok(data.examples.some(e=>e.source==='crawl'&&e.split==='train'&&e.sha256===c.source.sha256&&e.png===c.source.path))
    assert.equal(c.review,undefined);assert.equal(c.checks.inventoryReadability,undefined)
  }
  const r=evaluateCandidates(m);assert.equal(r.statusCounts.quarantine,4);assert.equal(r.statusCounts.reject,1);assert.deepEqual(r.selectedTrainIds,[])
  assert.ok(r.rows.every(x=>x.reviewScoreTenths===null))
  assert.deepEqual(r.rows.find(x=>x.id.endsWith('crystal')).hardFailures,['invalid-pixel-contract'])
  const e=json(root+'/crawl-icon-crawl-14-crystal.json');assert.equal(e.metrics.colors,380);assert.equal(e.metrics.partialAlpha,495)
  assert.ok(r.rows.filter(x=>x.status==='quarantine').every(x=>x.missing.includes('missing-check:inventoryReadability')&&x.missing.includes('independent-visual-review-missing')))
})
