import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {verifyReferenceIndex,lookup} from '../scripts/quality-learning/reference-index.js'
const root='sample/quality-learning-pro/ledger/'
const read=p=>JSON.parse(readFileSync(root+p))
test('reward retrieval rebuilds the exact evidence ledger and never falls back to low quality references',()=>{
 const index=read('final-reference-index.json'),ledger=read('final-ledger.json')
 assert.deepEqual(verifyReferenceIndex(index),index)
 assert.deepEqual(index.records.map(r=>r.id),ledger.selectedTrainIds)
 assert.equal(index.records.length,6)
 assert.ok(index.records.every(r=>r.category==='item-icon'&&r.rewardUnits>=85))
 assert.deepEqual(lookup(index,{category:'item-icon',query:'metal'}).records.map(r=>r.id).sort(),['reward-icon-idylwild-iron_ingot','reward-icon-idylwild-platemail_helmet'].sort())
 assert.deepEqual(lookup(index,{category:'building'}).records,[])
 assert.ok(lookup(index,{category:'building'}).reason)
 assert.equal(index.automaticDeployment,false)
 assert.equal(index.automaticLabeling,false)
 const corrupted=structuredClone(index)
 corrupted.records[0].rewardUnits=99
 assert.throws(()=>verifyReferenceIndex(corrupted),/Index must match/)
})
