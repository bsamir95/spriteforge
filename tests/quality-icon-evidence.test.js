import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { join, relative } from 'node:path'
import { evaluateCandidates } from '../scripts/quality-learning/gate.js'

const root='sample/quality-learning-pro/icons'
const json=p=>JSON.parse(readFileSync(p,'utf8'))
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const manifest=json(root+'/manifest.json')
const summary=json(root+'/review-summary.json')
const material=json('sample/material-learning-quality-pro/manifest.json')
test('external CC0 icon reviews bind to source-train asset hashes, independent review and actual gate limits',()=>{
  assert.deepEqual(manifest.groupLocks,{idylwild:'train'})
  assert.equal(manifest.candidates.length,8)
  assert.equal(new Set(manifest.candidates.map(c=>c.familyId)).size,8)
  assert.ok(manifest.candidates.every(c=>c.category==='item-icon'&&c.role==='train'&&c.review.reviewerId!==c.producerId))
  for(const candidate of manifest.candidates){
    const row=summary.candidateMappings.find(x=>x.candidateId===candidate.id)
    const source=material.examples.find(x=>x.id===row.materialManifestId&&x.authorDomain==='idylwild'&&x.split==='train')
    assert.ok(source)
    assert.equal(candidate.source.license,'CC0-1.0')
    assert.equal(candidate.artifacts[0].rgbaSha256,source.rgbaSha256)
    assert.equal(candidate.artifacts[0].pngSha256,source.pngSha256)
    assert.equal(candidate.source.sha256,material.files[source.file].sha256)
    assert.equal(candidate.source.sha256,hash(candidate.source.path))
    assert.equal(candidate.artifacts[0].pngSha256,hash(candidate.artifacts[0].path))
  }
  const ledger=evaluateCandidates(manifest)
  assert.equal(ledger.statusCounts['rewarded-train'],6)
  assert.equal(ledger.statusCounts.reject,1)
  assert.equal(ledger.statusCounts.quarantine,1)
  const urn=ledger.rows.find(r=>r.id.endsWith('urn'))
  assert.equal(urn.reviewScoreTenths,82)
  assert.ok(urn.missing.includes('missing-check:materialConsistency'))
  assert.ok(urn.policyReasons.includes('visual-score-below-threshold'))
  assert.ok(ledger.rows.find(r=>r.id.endsWith('wheat')).policyReasons.includes('source-cap'))
  assert.ok(ledger.rows.every(r=>!r.hardFailures.length))
  const log=manifest.candidates.find(c=>c.id.endsWith('log'))
  assert.equal(log.contract.alpha,'preserve')
  assert.equal(summary.candidateMappings.find(x=>x.candidateId===log.id).partialAlpha,5)
  assert.equal(summary.candidateMappings.find(x=>x.candidateId.endsWith('cloth_robe')).edgeContact,true)
})
const python=process.env.SPRITEFORGE_TEST_PYTHON
test('reproduce source-sheet match, native slot context and exact icon gate decisions',{skip:!python},()=>{
  const temp=mkdtempSync(join(process.cwd(),'quality-icon-replay-')),out=relative(process.cwd(),temp).replaceAll('\\','/')
  try{
    const result=spawnSync(python,['-I','-B','scripts/quality-learning/icon-evidence.py',out],{encoding:'utf8',timeout:15000})
    assert.equal(result.status,0,result.stderr||String(result.error))
    const fresh=json(out+'/manifest.json')
    assert.deepEqual(json(out+'/review-summary.json'),summary)
    const key=c=>({id:c.id,artifact:c.artifacts[0],role:c.role,contract:c.contract,reviewer:c.review.reviewerId,score:c.review.scoreTenths})
    assert.deepEqual(fresh.candidates.map(key),manifest.candidates.map(key))
    for(const p of ['selected-inventory-context-1x.png','selected-inventory-context-4x.png','inventory-original-sheet.png','armory-original-sheet.png'])
      assert.equal(hash(out+'/'+p),hash(root+'/'+p))
    assert.deepEqual(evaluateCandidates(fresh).rows.map(r=>[r.id,r.status,r.policyReasons]),evaluateCandidates(manifest).rows.map(r=>[r.id,r.status,r.policyReasons]))
  }finally{rmSync(temp,{recursive:true,force:true})}
})
