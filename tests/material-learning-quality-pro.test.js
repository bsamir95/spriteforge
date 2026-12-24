import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {decode} from '../core/raster.js'
import {list} from '../core/index.js'
const root='sample/material-learning-quality-pro/'
const json=p=>JSON.parse(readFileSync(p))
const hash=b=>createHash('sha256').update(b).digest('hex')
const labels=['wood','stone','vegetation','cloth','metal','ceramic','out-of-scope']
const colors=[[184,122,66],[125,145,166],[75,184,89],[208,105,152],[97,178,216],[232,164,88],[91,94,105]]
function checkMasks(imagePath,maskPath,counts){
 const image=decode(readFileSync(imagePath)),mask=decode(readFileSync(maskPath))
 assert.deepEqual([mask.w,mask.h],[image.w,image.h])
 const actual=Object.fromEntries(labels.map(c=>[c,0]));let unassessed=0
 for(let at=0;at<mask.data.length;at+=4){
  const a=mask.data[at+3]
  assert.ok(a===0||a===255)
  if(a===255){
   assert.equal(image.data[at+3],255,'label cannot cover transparent or partial source')
   const k=colors.findIndex(c=>c.every((v,i)=>mask.data[at+i]===v));assert.ok(k>=0)
   actual[labels[k]]++
  }else if(image.data[at+3]===255)unassessed++
 }
 assert.deepEqual(actual,counts)
 return {unassessed,rgbaSha256:hash(image.data)}
}
test('quality material source-disjoint frozen native examples: exact provenance, conservative masks, original licenses',()=>{
 const m=json(root+'manifest.json')
 assert.equal(hash(readFileSync(root+'manifest.json')),'99af03153eff1efa29e12e147055c834fc74904d261e6a427b0da38525df5fb9')
 assert.deepEqual(m.labels,labels);assert.equal(m.examples.length,68);assert.equal(Object.keys(m.domains).length,7)
 assert.ok(Object.values(m.domains).every(d=>['CC0-1.0','CC-BY-4.0'].includes(d.license)&&d.pages.every(p=>p.startsWith('https://opengameart.org/content/'))))
 assert.ok(Object.values(m.domains).every(d=>!['DawnLike','Crawl','CraftPix'].includes(d.author)))
 for(const [f,r] of Object.entries(m.files)){assert.equal(hash(readFileSync(r.path)),r.sha256);assert.ok(r.downloadUrl.startsWith('https://opengameart.org/sites/default/files/'))}
 const seen=new Set(),groups=new Map()
 for(const e of m.examples){
  assert.equal(m.domains[e.authorDomain].split,e.split);assert.equal(m.files[e.file].source,e.authorDomain)
  assert.ok(!groups.has(e.family)||groups.get(e.family)===e.split);groups.set(e.family,e.split)
  assert.ok(!seen.has(e.rgbaSha256));seen.add(e.rgbaSha256)
  assert.equal(hash(readFileSync(e.image)),e.pngSha256);assert.equal(hash(readFileSync(e.reviewMask)),e.maskSha256)
  const a=checkMasks(e.image,e.reviewMask,e.counts);assert.equal(a.rgbaSha256,e.rgbaSha256);assert.equal(a.unassessed,e.unassessedOpaque)
 }
 const d=json(root+'diagnostics/manifest.json')
 for(const e of d.examples){
  assert.equal(e.role,'diagnostic-only-excluded-from-all-ML-splits');assert.ok(!seen.has(e.rgbaSha256));assert.ok(Object.values(e.counts).filter(n=>n>0).length>=2)
  assert.equal(hash(readFileSync(e.image)),e.pngSha256);assert.equal(hash(readFileSync(e.reviewMask)),e.maskSha256)
  const a=checkMasks(e.image,e.reviewMask,e.counts);assert.equal(a.rgbaSha256,e.rgbaSha256);assert.equal(a.unassessed,e.unassessedOpaque)
 }
 assert.ok(!m.examples.some(e=>e.authorDomain==='idylwild'&&e.member==='iron_pickaxe.png'||e.authorDomain==='netty'&&e.family.includes('pot')))
})
test('quality context experiment: validation-selected model, same untouched test, all release gates honest',()=>{
 const e=json(root+'research/evaluation.json'),s=json(root+'research/selection-before-test.json')
 assert.deepEqual(e.selection,s);assert.equal(s.manifestSha256,hash(readFileSync(root+'manifest.json')))
 assert.equal(s.testExampleRastersDecodedBeforeSelection,0);assert.equal(s.originalSourceHashesVerifiedBeforeFit,true)
 const chosen=Object.entries(s.models).sort((a,b)=>Number(b[1].calibrationPassed)-Number(a[1].calibrationPassed)||b[1].validationSelectionScore-a[1].validationSelectionScore)[0][0]
 assert.equal(s.chosen,chosen);assert.equal(e.status,'research-only')
 assert.ok(!Object.values(e.gateChecks).every(Boolean));assert.equal(e.gateChecks.acceptedAccuracy,false)
 for(const k of ['local','context']){
  const bytes=readFileSync(root+'research/'+k+'-weights.json'),w=JSON.parse(bytes)
  assert.equal(w.status,'research-only');assert.equal(hash(bytes),e.candidates[k].weightsSha256)
  assert.equal(w.mean.length,e.candidates[k].featureCount)
 }
 assert.equal(e.candidates.local.featureCount,29);assert.equal(e.candidates.context.featureCount,50)
 const all=e.comparisonsOnSameUntouchedTest
 for(const r of Object.values(all)){
  assert.equal(r.overall.raw.pixels,e.newExamples.test.materialPixels+e.newExamples.test.unsupportedPixels)
  assert.deepEqual(Object.keys(r.bySource).sort(),['clodo','netty','pixelandbeans','stealthix'])
  assert.equal(r.perImage.length,21)
  assert.equal(r.perImage.reduce((a,v)=>a+v.unassessedOpaque,0),e.newExamples.test.unassessedOpaque)
 }
 assert.ok(all.context.bySource.netty.accepted.acceptedAccuracy>.9,'only narrow domain result')
 assert.ok(all.context.overall.accepted.acceptedAccuracy<.85,'never promote narrow result')
 assert.ok(!list().some(t=>t.name.startsWith('material_learning.')||t.name==='python_analysis.predict_material'))
 const hints=json(root+'research/category-hint-validation.json')
 assert.equal(hints.status,'validation-only-simulated-hints');assert.equal(hints.testExampleRastersDecoded,0)
 assert.ok(hints.categoryFilter.coverage<=hints.baseline.coverage)
 assert.ok(hints.categoryFilter.acceptedAccuracy>=hints.baseline.acceptedAccuracy)
 assert.ok(hints.categoryFilter.unsupportedFalseAcceptance>.1)
 assert.ok(hints.incompleteDeclaration.coverage<.1)
})
test('optional true Python re-extraction regenerates exact reviewed data from original artist assets',{skip:!process.env.SPRITEFORGE_TEST_PYTHON},()=>{
 const d=mkdtempSync(join(tmpdir(),'sf-quality-data-'))
 try{
  const r=spawnSync(process.env.SPRITEFORGE_TEST_PYTHON,['-B','scripts/material-learning/prepare-quality-material-data.py',d],{encoding:'utf8',timeout:30000})
  assert.equal(r.status,0,r.stderr||r.stdout)
  assert.deepEqual(readFileSync(join(d,'manifest.json')),readFileSync(root+'manifest.json'))
  const m=json(root+'manifest.json')
  for(const e of m.examples){
   assert.equal(hash(readFileSync(join(d,'examples',e.id+'.png'))),e.pngSha256)
   assert.equal(hash(readFileSync(join(d,'review-masks',e.id+'.png'))),e.maskSha256)
  }
 }finally{rmSync(d,{recursive:true,force:true})}
})
