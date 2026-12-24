import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync,mkdtempSync,rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { evaluateCandidates } from '../scripts/quality-learning/gate.js'
const root='sample/quality-learning-pro/environment'
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
test('environment reward evidence binds native PNG/recipes, rejects noisy or repetitive controls, never fabricates visual scores',()=>{
 const set=read(join(root,'candidates.json')), summary=read(join(root,'summary.json'))
 assert.deepEqual(summary.technicalSelectedTerrain,['env-stone-gravel-varied','env-soil-sand-varied'])
 assert.equal(summary.goldenPromotion,false)
 assert.equal(set.candidates.length,10)
 for(const r of set.candidates){
  assert.equal(r.source.sha256,sha(r.source.path))
  assert.equal(r.source.rightsEvidence.sha256,sha(r.source.rightsEvidence.path))
  assert.equal(set.groupLocks[r.groupId],r.role)
  assert.ok(!r.review,'No numeric art score has been issued')
  const ev=read(join(root,r.id+'.json'))
  assert.deepEqual(ev.artifactRgbaSha256s,r.artifacts.map(a=>a.rgbaSha256))
  for(const a of r.artifacts){assert.equal(a.pngSha256,sha(a.path));assert.ok(a.width<=512&&a.height<=512)}
  for(const [k,v] of Object.entries(r.checks)){
   assert.equal(v.evidence.sha256,sha(v.evidence.path))
   assert.equal(v.passed,ev.checks[k].passed)
  }
 }
 const noise=read(join(root,'env-stone-gravel-noise-control.json'))
 assert.equal(noise.checks.textureRepetition.lowRepetitionPassed,true)
 assert.equal(noise.checks.textureRepetition.palettePassed,true)
 assert.equal(noise.checks.textureRepetition.calmTexturePassed,false)
 assert.equal(noise.checks.textureRepetition.passed,false)
 assert.equal(noise.metrics.gridCandidates,0)
 assert.equal(noise.metrics.noise.highContrastNeighborFraction,.261826)
 const ledger=evaluateCandidates(set)
 assert.equal(ledger.statusCounts.reject,3)
 assert.equal(ledger.statusCounts.quarantine,7)
 assert.deepEqual(ledger.selectedTrainIds,[])
 assert.ok(ledger.rows.filter(r=>r.status==='quarantine').every(r=>r.hardFailures.length===0&&r.missing.includes('independent-visual-review-missing')))
})
const python=process.env.SPRITEFORGE_TEST_PYTHON
test('fresh SDK native terrain replay and deterministic optional Python quality evidence',{skip:!python},()=>{
 const replay=mkdtempSync(join(tmpdir(),'sf-environment-replay-'))
 // Candidate reports use repository-relative artifact paths so output is a
 // temporary directory under repository root; always remove only this temp dir.
 const evidence=mkdtempSync('.sf-environment-evidence-')
 const run=(command,args)=>{
  const r=spawnSync(command,args,{encoding:'utf8',timeout:120000,maxBuffer:1024*1024})
  assert.equal(r.status,0,r.stderr||String(r.error))
 }
 try{
  run(process.execPath,['scripts/fixtures/asset-production/quiet-material-extensions.js',replay])
  run(python,['scripts/quality-learning/environment-evidence.py','--replay-dir',replay,'--output',evidence])
  assert.deepEqual(read(join(evidence,'summary.json')),read(join(root,'summary.json')))
  for(const a of read(join(root,'candidates.json')).candidates){
   const fresh=read(join(evidence,a.id+'.json')), prev=read(join(root,a.id+'.json'))
   const normalizePath=v=>JSON.parse(JSON.stringify(v).replaceAll(evidence,root))
   assert.deepEqual(normalizePath(fresh),prev)
  }
 }finally{rmSync(replay,{force:true,recursive:true});rmSync(evidence,{force:true,recursive:true})}
})
