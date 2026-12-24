import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mergeManifests } from '../scripts/quality-learning/merge-manifests.js'
import { evaluateCandidates } from '../scripts/quality-learning/gate.js'
const root='sample/quality-learning-pro'
const read=p=>JSON.parse(readFileSync(p))
test('combined actual environment and character evidence rejects controlled defects without artistic score fabrication',()=>{
 const env=read(root+'/environment/candidates.json'),char=read(root+'/character/manifest.json')
 const combined=mergeManifests([env,char])
 assert.deepEqual(combined,read(root+'/ledger/technical-manifest.json'))
 const result=evaluateCandidates(combined)
 assert.deepEqual(result,read(root+'/ledger/technical-ledger.json'))
 assert.deepEqual(result.statusCounts,{'rewarded-train':0,'reserved-validation':0,'reserved-test':0,reject:29,quarantine:15})
 assert.throws(()=>mergeManifests([env,{schemaVersion:1,groupLocks:{'env-calm-terrain':'test'},candidates:[]}]),/Conflicting family split/)
})
