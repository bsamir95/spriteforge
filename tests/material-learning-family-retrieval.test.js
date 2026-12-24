import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p))
test('alternative family retrieval is validation-only, rejects insufficient ceramic support and fails coverage gate',()=>{
 const m=read('scripts/material-learning/manifest-v3.json')
 const r=read('sample/material-learning-pro/research-v3/family-retrieval-validation.json')
 const groups=split=>m.examples.filter(x=>x.split===split).map(x=>x.group).sort()
 assert.deepEqual([...r.trainExamples].sort(),groups('train'))
 assert.deepEqual([...r.validationExamples].sort(),groups('validation'))
 const exposed=new Set([...r.trainExamples,...r.validationExamples])
 assert.ok(groups('test').every(g=>!exposed.has(g)))
 assert.deepEqual(r.ineligibleLabels,['ceramic']);assert.equal(r.trainFamilies.ceramic,1)
 assert.equal(r.status,'research-validation-only');assert.equal(r.calibrationPassed,false)
 assert.ok(r.selectedValidation.acceptedAccuracy>r.mlpV3SelectedValidation.acceptedAccuracy)
 assert.ok(r.selectedValidation.coverage<.4)
 assert.equal(r.selectedValidation.confusion[5][5],0,'ceramic lacks two independent witnesses')
 assert.ok(!('testRaw' in r)&&!('testAccepted' in r),'no alternate evaluation against exposed test')
})
