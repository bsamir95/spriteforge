// Explicit independently reviewed native candidate evidence; this module never assigns a score.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {decode} from '../../core/raster.js'
import {mergeManifests} from '../quality-learning/merge-manifests.js'
import {evaluateCandidates,REQUIRED_CHECKS} from '../quality-learning/gate.js'
const root='sample/native-quality/'
const combined=process.argv.includes('--combined')
const out=root+(combined?'quality-combined/':'quality/')
const sceneRoot=root+(combined?'scene-combined/':'scene/')
const hash=b=>createHash('sha256').update(b).digest('hex')
const ref=path=>({path,sha256:hash(readFileSync(path))})
const json=path=>JSON.parse(readFileSync(path))
const write=(name,data)=>writeFileSync(out+name,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
const scene=json(sceneRoot+'proof.json')
const earlier=combined?root+'quality/manifest.json':'sample/quality-learning-pro/ledger/final-manifest.json'
const old=json(earlier), previous=ref(combined?root+'quality/ledger.json':'sample/quality-learning-pro/ledger/final-ledger.json')
const reviewed=json(out+'independent-review.json')
assert.equal(ref(sceneRoot+'comparison.png').sha256,reviewed.contextSha256)
const candidates=[]
for(const v of reviewed.candidates){
 const placed=scene.placements.find(p=>p.name===v.name);assert.ok(placed)
 let oldC=old.candidates.find(c=>c.id===v.baselineId)
 if(combined){
   const original=readFileSync(v.baselinePng),im=decode(original)
   assert.equal(hash(original),placed.originalPngSha256)
   assert.equal(hash(im.data),v.baselineRgbaSha256)
   const colors=new Set();let binary=true
   for(let i=0;i<im.data.length;i+=4){const a=im.data[i+3];if(a){colors.add('#'+im.data.subarray(i,i+3).toString('hex'));if(a!==255)binary=false}}
   oldC={category:v.category,familyId:v.familyId,groupId:'env-objects',contract:{allowedPalette:[...colors].sort(),alpha:binary?'binary':'preserve'},alpha:Buffer.from(Array.from({length:im.w*im.h},(_,i)=>im.data[4*i+3]))}
 }
 assert.ok(oldC)
 const raw=readFileSync(v.png),im=decode(raw),rgbaSha256=hash(im.data)
 assert.equal(hash(raw),placed.pngSha256);assert.equal(hash(raw),v.pngSha256)
 assert.equal(rgbaSha256,v.rgbaSha256)
 assert.deepEqual([im.w,im.h],[placed.width,placed.height])
 if(combined){const alpha=Buffer.from(Array.from({length:im.w*im.h},(_,i)=>im.data[4*i+3]));assert.deepEqual(alpha,oldC.alpha)}
 assert.equal(scene.sourceUnchanged,true);assert.equal(scene.portableExact,true)
 const review={reviewerId:reviewed.reviewerId,kind:'independent-reviewer',scoreTenths:v.scoreTenths,inspectedNative:true,inspectedContext:true}
 const report={candidateId:v.id,artifactRgbaSha256s:[rgbaSha256],review,subjective:true,humanReview:false,baselineScoreTenths:v.baselineScoreTenths,contextScoreTenths:v.contextScoreTenths,
   strengths:v.strengths,weaknesses:v.weaknesses,context:ref(sceneRoot+'comparison.png'),nativeProof:ref(v.proof),
   checks:{silhouetteReadability:{passed:true,note:'Independent reviewer reports clear object category at native game scale, not premium.'},
    scaleConsistency:{passed:true,note:'Unchanged native dimensions, placement and anchor in actual SDK scene.'},
    materialConsistency:{passed:true,note:combined?'Original native palette and alpha unchanged; reviewer recognizes wood, cloth, masonry and water, not premium material fidelity.':'Only original baseline allowed palette; recognizably foliage or stone, not semantic perfection.'},
    grounding:{passed:true,note:'Existing footprint and contact unchanged; actual scene review confirmed placement.'}}}
 const evidencePath=out+v.id+'.json';write(v.id+'.json',report)
 const ev=ref(evidencePath)
 const candidate={id:v.id,category:oldC.category,familyId:oldC.familyId,groupId:oldC.groupId,producerId:'spriteforge-native-quality-pilot',role:'train',
    source:{...ref(v.recipe),license:'repository-original',rightsReviewed:true,rightsEvidence:ref(out+'source-rights.json')},
    artifacts:[{path:v.png,pngSha256:hash(raw),rgbaSha256,width:im.w,height:im.h,...(oldC.contract.alpha==='preserve'?{alphaSha256:hash(oldC.alpha)}:{})}],contract:oldC.contract,
    checks:Object.fromEntries(REQUIRED_CHECKS[oldC.category].map(k=>[k,{passed:true,evidence:ev}])),review:{...review,evidence:ev}}
 candidates.push(candidate)
}
const groupLocks=Object.fromEntries(candidates.map(c=>[c.groupId,c.role]))
const manifest=mergeManifests([old,{schemaVersion:1,groupLocks,candidates}],previous)
const ledger=evaluateCandidates(manifest)
for(const c of candidates){const r=ledger.rows.find(x=>x.id===c.id);assert.equal(r.status,'reject');assert.equal(r.rewardUnits,0);assert.ok(r.policyReasons.includes('visual-score-below-threshold'));assert.deepEqual(r.hardFailures,[])}
write('manifest.json',manifest);write('ledger.json',ledger)
console.log(ledger.statusCounts)
