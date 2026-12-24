import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { relative, join } from 'node:path'
import { evaluateCandidates } from '../scripts/quality-learning/gate.js'
import { characterEvidence } from '../scripts/quality-learning/character-evidence.js'

const root='sample/quality-learning-pro/character'
const json=path=>JSON.parse(readFileSync(path,'utf8'))
const manifest=json(root+'/manifest.json')
const summary=json(root+'/summary.json')

test('native character reward gate rejects all controlled violations and never rewards unreviewed art',()=>{
  assert.equal(summary.nativeControls,8)
  assert.equal(summary.controlledNegatives,26)
  assert.equal(summary.nativeFrames,224)
  assert.equal(summary.sourceUnchanged,true)
  assert.equal(summary.outOfScope.status,'unknown')
  const ledger=evaluateCandidates(manifest)
  assert.equal(ledger.rows.length,34)
  assert.equal(ledger.rows.filter(r=>r.status==='reject').length,26)
  assert.equal(ledger.rows.filter(r=>r.status==='quarantine').length,8)
  assert.deepEqual(ledger.selectedTrainIds,[])
  assert.ok(ledger.rows.every(r=>r.rewardUnits===0&&!r.hardFailures.some(x=>x.startsWith('cross-split'))))
  for(const [ending,reason] of [
    ['duplicate-direction','technical-failure:directionConsistency'],
    ['missing-boots','technical-failure:motionConsistency'],
    ['palette-flicker','palette-violation'],
    ['partial-alpha','alpha-violation'],
    ['wrong-timing','technical-failure:frameSemantics'],
    ['pivot-drift','technical-failure:pivotAlignment'],
    ['contact-slip','technical-failure:motionConsistency'],
    ['wrong-loop','technical-failure:loopOrTransition']
  ]){
    const rows=ledger.rows.filter(r=>r.id.endsWith(ending));assert.ok(rows.length>0)
    assert.ok(rows.every(r=>r.hardFailures.includes(reason)))
  }
  const compact=json(root+'/compact-walk-native/evidence.json')
  assert.equal(compact.checks.loopOrTransition.passed,null)
  assert.equal(compact.checks.loopOrTransition.boundary.outlierCandidate,true)
  const tall=json(root+'/tall-neutral-native/evidence.json')
  const head=tall.checks.anatomyConsistency.anatomy.report.parts.find(x=>x.name==='head')
  // Back face occluded by Hair is natural, not a missing head.
  assert.equal(head.belowThreshold,0);assert.equal(head.layerStates.find(x=>x.layerName==='Head').occluded,1)
  assert.equal(tall.checks.anatomyConsistency.passed,true)
  const orchardClean=json(root+'/orchard-walk-native/evidence.json')
  const orchardSlip=json(root+'/orchard-walk-contact-slip/evidence.json')
  assert.equal(orchardClean.checks.motionConsistency.contact.maxWorldDrift,.4)
  assert.equal(orchardSlip.checks.motionConsistency.contact.maxWorldDrift,2.4)
  assert.equal(json(root+'/orc-walk-native/evidence.json').checks.motionConsistency.passed,null)
})
const python=process.env.SPRITEFORGE_TEST_PYTHON
test('actual renderer and optional worker regenerate native character evidence deterministically',{skip:!python},async()=>{
  const temp=mkdtempSync(join(process.cwd(),'quality-character-replay-'))
  try{
    const fresh=await characterEvidence({python,output:relative(process.cwd(),temp)})
    assert.deepEqual(fresh.manifest.groupLocks,manifest.groupLocks)
    const normalize=m=>m.candidates.map(c=>({id:c.id,role:c.role,source:c.source,
      artifacts:c.artifacts.map(({rgbaSha256,pngSha256,width,height})=>({rgbaSha256,pngSha256,width,height})),contract:c.contract}))
    assert.deepEqual(normalize(fresh.manifest),normalize(manifest))
    for(let i=0;i<manifest.candidates.length;i++){
      const old=manifest.candidates[i],candidate=fresh.manifest.candidates[i]
      const oldEvidence=json(Object.values(old.checks)[0].evidence.path)
      const newEvidence=json(Object.values(candidate.checks)[0].evidence.path)
      const {boardPaths:_old,...left}=oldEvidence,{boardPaths:_new,...right}=newEvidence
      assert.deepEqual(left,right)
    }
    assert.deepEqual(evaluateCandidates(fresh.manifest).rows.map(r=>[r.id,r.status,r.hardFailures]),
      evaluateCandidates(manifest).rows.map(r=>[r.id,r.status,r.hardFailures]))
  }finally{rmSync(temp,{recursive:true,force:true})}
})
