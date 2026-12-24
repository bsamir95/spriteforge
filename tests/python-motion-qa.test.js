import test from 'node:test'
import assert from 'node:assert/strict'
import { motionProof } from '../scripts/python-nightly/motion-qa-proof.js'

const python=process.env.SPRITEFORGE_TEST_PYTHON
test('read-only Python temporal alpha evidence, loop seam, and actual visible boot contact replay',{skip:!python},async()=>{
  const proof=await motionProof(python)
  assert.equal(proof.clean.candidates,0)
  assert.equal(proof.corrupt.candidates.length,3)
  assert.equal(proof.damagedBackWalkSeam.outlierCandidate,true)
  assert.ok(Object.values(proof.orchard).every(v=>v.walkCandidates===0&&!v.walkSeam.outlierCandidate))
  assert.equal(Object.values(proof.orchard).flatMap(v=>v.idleCandidates).length,3)
  assert.equal(proof.recordedContact.clean.maxWorldDrift,0.4)
  assert.equal(proof.recordedContact.corrupted.maxWorldDrift,2.4)
  assert.equal(proof.recordedContact.occluded.unknown,1)
  assert.equal(proof.pureTests.malformedRejected,11)
  assert.equal(proof.sourceUnchanged,true)
})
