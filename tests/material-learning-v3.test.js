import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {decode,png,bitmap,set} from '../core/raster.js'
import {list} from '../core/index.js'
const root='sample/material-learning-pro/research-v3/'
const fixture='sample/material-learning-pro/v3-fixtures/iron-kettle.png'
const json=p=>JSON.parse(readFileSync(p))
const hash=b=>createHash('sha256').update(b).digest('hex')
function assertMasks(dir,source){
 const r=json(join(dir,'report.json')),im=decode(readFileSync(source)),residual=decode(readFileSync(join(dir,'residual.png')))
 assert.equal(r.status,'research-only-review-required');assert.equal(r.sourcePngSha256,hash(readFileSync(source)))
 assert.equal(r.sourceRgbaSha256,hash(im.data))
 const assigned=new Uint8Array(im.w*im.h)
 let count=0
 for(const m of r.masks){
  const bytes=readFileSync(join(dir,m.maskFile)),mask=decode(bytes)
  assert.equal(hash(bytes),m.maskPngSha256);assert.deepEqual([mask.w,mask.h],[im.w,im.h])
  let n=0
  for(let j=0;j<assigned.length;j++){
   const at=j*4,alpha=mask.data[at+3]
   assert.ok(alpha===0||alpha===255)
   if(!alpha)continue
   assert.equal(assigned[j],0,'one material per assigned pixel');assigned[j]=1;n++
   assert.equal(im.data[at+3],255,'partial alpha never accepted')
   assert.deepEqual([...residual.data.subarray(at,at+4)],[0,0,0,0])
  }
  assert.equal(n,m.pixels);count+=n
 }
 for(let j=0;j<assigned.length;j++)if(!assigned[j])assert.deepEqual(residual.data.subarray(j*4,j*4+4),im.data.subarray(j*4,j*4+4), 'residual must preserve all uncertain RGBA')
 assert.equal(count,r.acceptedPixels);assert.equal(r.sourceRecomposesExactly,true)
 return r
}

test('V3 six explicit materials and out-of-scope evidence: frozen new families, separate fixtures, source integrity and failed gate',()=>{
 const m=json('scripts/material-learning/manifest-v3.json'),e=json(root+'evaluation.json'),w=readFileSync(root+'weights.json'),model=JSON.parse(w)
 assert.deepEqual(m.classes,['wood','stone','vegetation','cloth','metal','ceramic']);assert.equal(m.outOfScopeLabel,254)
 const historical=new Set(['scripts/material-learning/manifest.json','scripts/material-learning/manifest-v2.json'].flatMap(p=>json(p).examples.map(x=>x.group)))
 const groups=new Map()
 for(const x of m.examples){
  assert.ok(!groups.has(x.group)||groups.get(x.group)===x.split);groups.set(x.group,x.split)
  if(x.split==='test')assert.ok(!historical.has(x.group),'previously exposed family leaked to V3 holdout')
  for(const cls of Object.values(x.layers))assert.ok(m.classes.includes(cls)||cls==='out-of-scope')
 }
 assert.ok(m.examples.some(x=>x.regions&&x.reviewNote))
 assert.equal(e.dataset.examples.length,m.examples.length)
 assert.equal(new Set(e.dataset.examples.map(r=>r.rgbaSha256)).size,m.examples.length)
 for(const row of e.dataset.examples)assert.equal(hash(readFileSync(row.project)),row.sourceProjectSha256)
 assert.equal(e.weightsSha256,hash(w));assert.equal(e.status,'research-only');assert.equal(model.status,'research-only')
 assert.deepEqual(model.classes,m.classes);assert.deepEqual(model.outputs,[...m.classes,'out-of-scope'])
 assert.ok(!Object.values(e.gateChecks).every(Boolean));assert.equal(e.historicFamilySupport.test.ceramic,0)
 assert.equal(e.testRaw.confusion.flat().reduce((a,b)=>a+b,0),e.samples.test.materialPixels+e.samples.test.unsupportedPixels)
 assert.equal(e.testSlices['historical-native'].materialPixels+e.testSlices['native-diagnostic-fixture'].materialPixels,e.samples.test.materialPixels)
 assert.ok(e.testNearestPalette.rawMaterialAccuracy<e.testRaw.rawMaterialAccuracy) // measured research comparison, not product approval
 assert.ok(!list().some(t=>t.name.startsWith('material_learning.')||t.name==='python_analysis.predict_material'))
})

test('V3 existing seeded workflow on held-out masked pixels is guided (not automatic); checked public preview/apply/Undo proof',()=>{
 const r=json(root+'guided-benchmark.json'),scored=r.rows.filter(x=>x.guided)
 assert.equal(scored.length,5);assert.equal(r.rows.filter(x=>x.skipped).length,2)
 assert.ok(scored.every(x=>x.seeds.every(p=>p.seeds.length===2)&&x.projectQa.previewUnchanged))
 assert.ok(r.guided.acceptedAccuracy>r.sameClicksNearestColor.acceptedAccuracy)
 assert.ok(r.guided.unassessedAccepted>0,'unknown author labels must not be counted correct')
 assert.ok(r.guided.falseAcceptedUnsupported>0,'known error must not be hidden')
 const kettle=scored.find(x=>x.group==='new-kettle')
 assert.equal(kettle.projectQa.diagnosticApplyExactRgba,true)
 assert.equal(kettle.projectQa.portableReopenExact,true);assert.equal(kettle.projectQa.oneUndo,true)
 assert.ok(scored.some(x=>x.projectQa.canApply===false))
 assertMasks(root+'inference',fixture)
})

test('optional true V3 Python inference obeys native opaque masks, identity, size and no overwrite',{skip:!process.env.SPRITEFORGE_TEST_PYTHON},()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-ml-v3-'))
 const src=join(dir,'source.png'),weight=root+'weights.json'
 const run=(...args)=>spawnSync(process.env.SPRITEFORGE_TEST_PYTHON,['scripts/material-learning/predict-v3.py',...args],{encoding:'utf8',timeout:15000})
 try {
  const im=decode(readFileSync(fixture));set(im,0,0,[17,31,91,128]);writeFileSync(src,png(im));const original=hash(readFileSync(src))
  const out=join(dir,'preview')
  const result=run(weight,src,out);assert.equal(result.status,0,result.stderr)
  assert.equal(assertMasks(out,src).partialAlphaPixels,1);assert.equal(hash(readFileSync(src)),original)
  assert.notEqual(run(weight,src,out).status,0,'existing output must not be overwritten')
  const badWeight=join(dir,'bad-weight.json'),model=json(weight);model.layers[0].weights=[];writeFileSync(badWeight,JSON.stringify(model))
  assert.notEqual(run(badWeight,src,join(dir,'bad')).status,0)
  const large=join(dir,'large.png');writeFileSync(large,png(bitmap(513,1)))
  assert.notEqual(run(weight,large,join(dir,'large-out')).status,0)
 }finally{rmSync(dir,{recursive:true,force:true})}
})
