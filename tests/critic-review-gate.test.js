import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {evaluateCandidates} from '../scripts/quality-learning/gate.js'
import {verifyReferenceIndex,lookup} from '../scripts/quality-learning/reference-index.js'
const root='sample/critic-refinement/quality/'
const read=n=>JSON.parse(readFileSync(root+n))
test('actual context-reviewed critique alternatives do not receive reward when art or original palette gate fails',()=>{
 const manifest=read('manifest.json'),ledger=read('ledger.json'),index=read('reference-index.json')
 assert.deepEqual(evaluateCandidates(manifest),ledger)
 assert.deepEqual(ledger.statusCounts,{'rewarded-train':6,'reserved-validation':0,'reserved-test':0,reject:49,quarantine:9})
 const tree=ledger.rows.find(r=>r.id==='critic-hue-old-oak'),rock=ledger.rows.find(r=>r.id==='critic-height-split-granite')
 assert.equal(tree.status,'reject');assert.equal(tree.rewardUnits,0);assert.ok(tree.hardFailures.includes('palette-violation'))
 assert.equal(rock.status,'reject');assert.equal(rock.reviewScoreTenths,75);assert.equal(rock.rewardUnits,0)
 assert.equal(read('independent-review.json').sceneGrammar.rewardUnits,0)
 assert.deepEqual(verifyReferenceIndex(index),index)
 for(const category of ['vegetation','prop','building'])assert.deepEqual(lookup(index,{category}).records,[])
})
