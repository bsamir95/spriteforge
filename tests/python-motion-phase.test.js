import test from 'node:test'
import assert from 'node:assert/strict'
import {phaseProof} from '../scripts/python-nightly/motion-phase-proof.js'

const python=process.env.SPRITEFORGE_TEST_PYTHON
test('declared Run phases compare disjoint native transitions instead of unrelated phase medians',{skip:!python},async()=>{
  const proof=await phaseProof(python)
  assert.deepEqual(proof.summary,{directionCount:8,authoredNativeFrames:64,legacyWarnings:7,phaseAwareWarnings:0})
  assert.equal(proof.controls.corrupt.outlierCandidate,true)
  assert.equal(proof.controls.abstain.outlierCandidate,null)
  assert.equal(proof.controls.overlap.outlierCandidate,null)
  assert.equal(proof.controls.rejected,5)
  assert.equal(proof.controls.shiftedOnePixelWarnings,3)
  assert.equal(proof.controls.shiftedTwoPixelWarnings,8)
  assert.equal(proof.sourceUnchanged,true)
})
