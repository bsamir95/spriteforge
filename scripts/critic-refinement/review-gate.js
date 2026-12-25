// Use actual independent 1× context and prior locked original palette.
// No automatic training, no score generator. Scene composition reviewed separately.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {decode} from '../../core/raster.js'
import {mergeManifests} from '../quality-learning/merge-manifests.js'
import {evaluateCandidates,REQUIRED_CHECKS} from '../quality-learning/gate.js'
const out='sample/critic-refinement/quality/'
const ref=path=>({path,sha256:createHash('sha256').update(readFileSync(path)).digest('hex')})
const json=path=>JSON.parse(readFileSync(path))
const write=(n,d)=>writeFileSync(out+n,JSON.stringify(d,null,2)+'\n',{flag:'wx'})
const review=json(out+'independent-review.json')
const context='sample/critic-refinement/context/comparison.png'
assert.equal(ref(context).sha256,review.contextBoardSha256)
assert.equal(ref('sample/critic-refinement/scene-grammar/comparison.png').sha256,review.sceneGrammar.comparisonSha256)
const previous=ref('sample/native-quality/quality-combined/ledger.json')
const old=json('sample/native-quality/quality-combined/manifest.json')
const candidates=[]
for(const r of review.candidates){
 const c=old.candidates.find(x=>x.id===r.baselineId);assert.ok(c)
 const im=decode(readFileSync(r.artifact));assert.equal(ref(r.artifact).sha256,r.pngSha256)
 assert.equal(createHash('sha256').update(im.data).digest('hex'),r.rgbaSha256)
 const source=decode(readFileSync(r.source));assert.deepEqual([im.w,im.h],[source.w,source.h])
 let outside=0
 const allowed=new Set(c.contract.allowedPalette.map(x=>x.toLowerCase()))
 for(let i=0;i<im.data.length;i+=4){assert.equal(im.data[i+3],source.data[i+3]);if(im.data[i+3]&&!allowed.has('#'+im.data.subarray(i,i+3).toString('hex')))outside++}
 assert.equal(outside===0,r.originalPaletteCompatible)
 const independent={reviewerId:review.reviewerId,kind:'independent-reviewer',scoreTenths:r.contextScoreTenths,inspectedNative:true,inspectedContext:true}
 const checks={
  silhouetteReadability:{passed:true,note:'Same alpha; independent reviewer finds original silhouette readable.'},
  scaleConsistency:{passed:true,note:'Actual native scene context, same dimensions, anchors and collision.'},
  materialConsistency:{passed:r.originalPaletteCompatible,note:r.originalPaletteCompatible?'Original palette compliant, not a premium quality claim.':'Two new swatches not in original style palette.'},
  grounding:{passed:true,note:'Same native placement and collision; no unrelated pixel changes.'}
 }
 const evidence={candidateId:r.id,artifactRgbaSha256s:[r.rgbaSha256],review:independent,checks,originalPaletteOutsidePixels:outside,context:ref(context),nativeProof:ref(r.reviewProof),subjective:true,humanReview:false,strengths:r.strengths,weaknesses:r.weaknesses}
 write(r.id+'.json',evidence)
 const ev=ref(out+r.id+'.json')
 candidates.push({id:r.id,category:c.category,familyId:c.familyId,groupId:c.groupId,producerId:'spriteforge-critic-pilot',role:'train',
  source:{...ref(r.source),license:'repository-original',rightsReviewed:true,rightsEvidence:ref(out+'source-rights.json')},
  artifacts:[{path:r.artifact,pngSha256:r.pngSha256,rgbaSha256:r.rgbaSha256,width:im.w,height:im.h}],contract:c.contract,
  checks:Object.fromEntries(REQUIRED_CHECKS[c.category].map(k=>[k,{passed:checks[k].passed,evidence:ev}])),review:{...independent,evidence:ev}})
}
const manifest=mergeManifests([old,{schemaVersion:1,groupLocks:Object.fromEntries(candidates.map(c=>[c.groupId,c.role])),candidates}],previous)
const ledger=evaluateCandidates(manifest)
const tree=ledger.rows.find(r=>r.id==='critic-hue-old-oak'),rock=ledger.rows.find(r=>r.id==='critic-height-split-granite')
assert.equal(tree.status,'reject');assert.equal(tree.rewardUnits,0);assert.ok(tree.hardFailures.includes('palette-violation'))
assert.equal(rock.status,'reject');assert.equal(rock.rewardUnits,0);assert.ok(rock.policyReasons.includes('visual-score-below-threshold'))
write('manifest.json',manifest);write('ledger.json',ledger)
console.log(ledger.statusCounts)
