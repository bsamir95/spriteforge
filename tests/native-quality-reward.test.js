import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {evaluateCandidates} from '../scripts/quality-learning/gate.js'
import {verifyReferenceIndex,lookup} from '../scripts/quality-learning/reference-index.js'
const root='sample/native-quality/quality/'
const read=p=>JSON.parse(readFileSync(root+p))
test('new native pilots remain rejected below artistic threshold and reward retrieval remains unchanged',()=>{
 const manifest=read('manifest.json'),ledger=read('ledger.json'),index=read('reference-index.json')
 assert.deepEqual(evaluateCandidates(manifest),ledger)
 assert.deepEqual(ledger.statusCounts,{'rewarded-train':6,'reserved-validation':0,'reserved-test':0,reject:44,quarantine:9})
 for(const [id,score] of [['native-quality-old-oak',81],['native-quality-split-granite',75]]){
   const r=ledger.rows.find(x=>x.id===id)
   assert.equal(r.status,'reject');assert.equal(r.rewardUnits,0);assert.equal(r.reviewScoreTenths,score);assert.deepEqual(r.hardFailures,[])
 }
 assert.deepEqual(verifyReferenceIndex(index),index)
 assert.deepEqual(lookup(index,{category:'vegetation'}).records,[])
 assert.deepEqual(lookup(index,{category:'prop'}).records,[])
})

test('combined material review retains only the previous six rewards, not superficially improved native art',()=>{
 const p='sample/native-quality/quality-combined/'
 const get=f=>JSON.parse(readFileSync(p+f))
 const manifest=get('manifest.json'),ledger=get('ledger.json'),index=get('reference-index.json')
 assert.deepEqual(evaluateCandidates(manifest),ledger)
 assert.deepEqual(ledger.statusCounts,{'rewarded-train':6,'reserved-validation':0,'reserved-test':0,reject:47,quarantine:9})
 for(const [id,score] of [['native-quality-hearthstone-shop',81],['native-quality-harvest-stall',81],['native-quality-brookside-well',78]]){
   const r=ledger.rows.find(x=>x.id===id)
   assert.equal(r.status,'reject');assert.equal(r.rewardUnits,0);assert.equal(r.reviewScoreTenths,score);assert.deepEqual(r.hardFailures,[])
 }
 assert.deepEqual(verifyReferenceIndex(index),index)
 assert.deepEqual(lookup(index,{category:'building'}).records,[])
 assert.deepEqual(lookup(index,{category:'prop'}).records,[])
})
