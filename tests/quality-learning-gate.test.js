import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempSync,writeFileSync,readFileSync,rmSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {bitmap,png} from '../core/raster.js'
import {evaluateCandidates,REQUIRED_CHECKS} from '../scripts/quality-learning/gate.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const gate=resolve('scripts/quality-learning/gate.js')

function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'sf-quality-gate-'))
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 const put=(path,b)=>{const value=Buffer.isBuffer(b)?b:Buffer.from(typeof b==='string'?b:JSON.stringify(b));writeFileSync(join(root,path),value);return {path,sha256:sha(value)}}
 const rights=put('fixture-rights.txt','Synthetic automated test fixture; no real review or production art claim.')
 let serial=0
 function candidate(id,options={}){
   const category=options.category??'prop',familyId=options.familyId??id,role=options.role??'train',groupId=options.groupId??id
   const rgb=options.rgb??[20+(serial*29)%231,30+(serial*59)%221,10+(serial*97)%241];serial++
   const im=bitmap(8,8)
   for(let y=1;y<7;y++)for(let x=1;x<7;x++)im.data.set([...rgb,options.alpha??255],(y*8+x)*4)
   if(options.hidden)im.data.set([...options.hidden,0],0)
   const px=options.image??im
   const file=put(id+'.png',png(px))
   const a={path:file.path,pngSha256:file.sha256,rgbaSha256:sha(px.data),width:px.w,height:px.h}
   if(options.alphaContract==='preserve'){const alpha=Buffer.alloc(px.w*px.h);for(let i=0;i<alpha.length;i++)alpha[i]=px.data[i*4+3];a.alphaSha256=sha(alpha)}
   const hashes=[a.rgbaSha256]
   const source=options.source??put(id+'.source.txt','Test source '+id)
   const producerId=options.producerId??'fixture-generator'
   const checks=Object.fromEntries((REQUIRED_CHECKS[category]||[]).map(k=>[k,{passed:k!==options.failCheck}]))
   const report=put(id+'.checks.json',{candidateId:options.staleCheck?'other':id,artifactRgbaSha256s:hashes,checks})
   const checkRefs=Object.fromEntries(Object.keys(checks).filter(k=>k!==options.missingCheck).map(k=>[k,{passed:checks[k].passed,evidence:report}]))
   const review=options.noReview?null:{reviewerId:options.reviewerId??'synthetic-fixture-reviewer',kind:'independent-reviewer',scoreTenths:options.score??90,inspectedNative:true,inspectedContext:true}
   if(review)review.evidence=put(id+'.review.json',{candidateId:id,artifactRgbaSha256s:hashes,review:{...review}})
   return {id,category,groupId,familyId,producerId,role,source:{...source,license:options.license??'repository-original',rightsReviewed:options.rightsReviewed??true,rightsEvidence:rights},
           artifacts:[a],contract:{allowedPalette:options.palette??['#'+Buffer.from(rgb).toString('hex')],alpha:options.alphaContract??'binary'},checks:checkRefs,review}
 }
 function manifest(candidates,extra={}){return {schemaVersion:1,groupLocks:Object.fromEntries(candidates.map(c=>[c.groupId,c.role])),candidates,...extra}}
 function run(candidates,extra={}){return evaluateCandidates(manifest(candidates,extra),{root})}
 return {root,put,candidate,manifest,run}
}
const rows=ledger=>Object.fromEntries(ledger.rows.map(r=>[r.id,r]))
test('explicit review threshold and bound technical evidence; no invented review, no automatic deployment',t=>{
 const f=fixture(t),cs=[
  f.candidate('high',{score:87}),f.candidate('edge',{score:85}),f.candidate('low',{score:84}),
  f.candidate('unreviewed',{noReview:true}),f.candidate('self',{reviewerId:'fixture-generator'}),
  f.candidate('missing',{missingCheck:'grounding'}),f.candidate('stale',{staleCheck:true}),
  f.candidate('failure',{failCheck:'grounding'}),f.candidate('unknown',{category:'unimplemented'})
 ]
 const output=f.run(cs),r=rows(output)
 assert.equal(r.high.status,'rewarded-train');assert.equal(r.high.rewardUnits,87)
 assert.equal(r.edge.status,'rewarded-train');assert.equal(r.edge.rewardUnits,85)
 assert.equal(r.low.status,'reject');assert.deepEqual(r.low.policyReasons,['visual-score-below-threshold'])
 assert.equal(r.unreviewed.status,'quarantine');assert.equal(r.unreviewed.reviewScoreTenths,null);assert.equal(r.unreviewed.rewardUnits,0)
 assert.equal(r.self.status,'reject');assert.ok(r.self.hardFailures.includes('self-review'))
 assert.equal(r.missing.status,'quarantine');assert.ok(r.missing.missing.includes('missing-check:grounding'))
 assert.equal(r.stale.status,'reject');assert.ok(r.stale.hardFailures.includes('check:grounding-stale-or-unbound'))
 assert.equal(r.failure.status,'reject');assert.ok(r.failure.hardFailures.includes('technical-failure:grounding'))
 assert.equal(r.unknown.status,'quarantine');assert.ok(r.unknown.missing.includes('unsupported-category'))
 assert.equal(output.researchOnly,true);assert.equal(output.automaticDeployment,false);assert.equal(output.automaticLabeling,false)
 assert.deepEqual(output.selectedTrainIds,['high','edge'])
})
test('actual PNG and native RGBA/alpha/palette, licensing, path and payload fail closed',t=>{
 const f=fixture(t)
 const good=f.candidate('preserved',{alpha:128,alphaContract:'preserve'})
 const badHash=f.candidate('bad-native');badHash.artifacts[0].rgbaSha256='a'.repeat(64)
 const badFile=f.candidate('bad-png');badFile.artifacts[0].pngSha256='b'.repeat(64)
 const source=f.candidate('bad-source');source.source.sha256='c'.repeat(64)
 const alpha=f.candidate('bad-preserve',{alpha:128,alphaContract:'preserve'});alpha.artifacts[0].alphaSha256='d'.repeat(64)
 const badDimension=f.candidate('bad-dimension');badDimension.artifacts[0].width=7
 const tooLarge=f.candidate('oversize');tooLarge.artifacts[0].width=513
 const escape=f.candidate('escape');escape.artifacts[0].path='../outside.png'
 const invalid=f.candidate('invalid-payload');invalid.contract.extra='not-allowed'
 const wrongCheck=f.candidate('bad-check');wrongCheck.checks.grounding.passed=false
 const badReview=f.candidate('bad-review');badReview.review.scoreTenths=99
 let sym=null
 try{
   const c=f.candidate('symlink');symlinkSync(join(f.root,c.artifacts[0].path),join(f.root,'alias.png'))
   c.artifacts[0].path='alias.png';sym=c
 }catch(e){if(!['EPERM','EACCES','ENOTSUP'].includes(e.code))throw e}
 const cs=[good,badHash,badFile,source,alpha,badDimension,tooLarge,escape,invalid,wrongCheck,badReview,
   f.candidate('binary-violation',{alpha:128}),f.candidate('bad-palette',{palette:['#ffffff']}),
   f.candidate('bad-license',{license:'unknown'}),f.candidate('rights-not-reviewed',{rightsReviewed:false}),...(sym?[sym]:[])]
 const r=rows(f.run(cs))
 assert.equal(r.preserved.status,'rewarded-train')
 for(const c of cs.filter(c=>c!==good)){assert.equal(r[c.id].status,'reject',c.id);assert.equal(r[c.id].rewardUnits,0)}
 assert.deepEqual(r['bad-native'].hardFailures,['native-rgba-hash-mismatch'])
 assert.deepEqual(r['bad-png'].hardFailures,['artifact-hash-mismatch'])
 assert.deepEqual(r['bad-source'].hardFailures,['source-hash-mismatch'])
 assert.deepEqual(r['bad-preserve'].hardFailures,['alpha-hash-mismatch'])
 assert.deepEqual(r['bad-dimension'].hardFailures,['png-dimensions-or-format'])
 assert.deepEqual(r.oversize.hardFailures,['invalid-artifact'])
 assert.deepEqual(r.escape.hardFailures,['artifact-invalid-path'])
 assert.deepEqual(r['invalid-payload'].hardFailures,['invalid-pixel-contract'])
 assert.deepEqual(r['bad-check'].hardFailures,['unverified-check:grounding'])
 assert.deepEqual(r['bad-review'].hardFailures,['review-attestation-mismatch'])
 assert.deepEqual(r['binary-violation'].hardFailures,['alpha-violation'])
 assert.deepEqual(r['bad-palette'].hardFailures,['palette-violation'])
 assert.deepEqual(r['bad-license'].hardFailures,['license-or-rights-unverified'])
 if(sym)assert.deepEqual(r.symlink.hardFailures,['artifact-outside-root-or-symlink'])
})
test('split leakage: group, family, source, canonical native frame and near-repeat; reserved held-out never rewarded',t=>{
 const f=fixture(t)
 const groupA=f.candidate('group-a',{groupId:'same-group',rgb:[220,20,15]})
 const groupB=f.candidate('group-b',{groupId:'same-group',role:'test',rgb:[80,120,240]})
 const familyA=f.candidate('family-a',{familyId:'same-family',rgb:[230,80,15]})
 const familyB=f.candidate('family-b',{familyId:'same-family',role:'validation',rgb:[65,230,50]})
 const sourceA=f.candidate('source-a',{rgb:[230,180,10]})
 const sourceB=f.candidate('source-b',{role:'test',rgb:[65,40,220],source:{path:sourceA.source.path,sha256:sourceA.source.sha256}})
 const exactA=f.candidate('exact-a',{rgb:[34,34,34],hidden:[2,2,2]})
 const exactB=f.candidate('exact-b',{role:'test',rgb:[34,34,34],hidden:[255,0,0]})
 const nearA=f.candidate('near-a',{rgb:[142,170,55]})
 const nearB=f.candidate('near-b',{role:'validation',rgb:[144,173,56]})
 const validation=f.candidate('reserved-v',{role:'validation',rgb:[220,220,220]})
 const testCase=f.candidate('reserved-t',{role:'test',category:'building',rgb:[10,10,10]})
 const all=[groupA,groupB,familyA,familyB,sourceA,sourceB,exactA,exactB,nearA,nearB,validation,testCase]
 const r=rows(f.run(all))
 for(const prefix of ['group','family','source','exact','near'])for(const suffix of ['a','b']){
  const c=r[prefix+'-'+suffix];assert.equal(c.status,'reject',c.id);assert.equal(c.rewardUnits,0)
 }
 assert.ok(r['group-a'].hardFailures.includes('cross-split-group'))
 assert.ok(r['family-b'].hardFailures.includes('cross-split-family'))
 assert.ok(r['source-b'].hardFailures.includes('cross-split-source'))
 assert.ok(r['exact-b'].hardFailures.includes('cross-split-native-frame'))
 assert.ok(r['near-a'].hardFailures.includes('cross-split-near-repeat'))
 assert.equal(r['reserved-v'].status,'reserved-validation');assert.equal(r['reserved-t'].status,'reserved-test')
 assert.equal(r['reserved-v'].rewardUnits,0);assert.equal(r['reserved-t'].rewardUnits,0)
})
test('ranking round robin and diversity caps are stable across input order; no source files erased',t=>{
 const f=fixture(t)
 const a=f.candidate('building-best',{category:'building',familyId:'houses',score:96,rgb:[200,30,50]})
 const adup=f.candidate('building-near',{category:'building',familyId:'houses',score:95,rgb:[202,31,51]})
 const b=f.candidate('other-building',{category:'building',score:90,rgb:[50,90,190]})
 const afamily=f.candidate('building-family',{category:'building',familyId:'houses',score:93,rgb:[100,160,80]})
 const p=f.candidate('prop-best',{category:'prop',score:87,rgb:[200,160,70]})
 const psecond=f.candidate('prop-second',{category:'prop',score:86,rgb:[5,100,95]})
 const cs=[a,adup,b,afamily,p,psecond],limits={familyCap:1,totalCap:3}
 const one=f.run(cs,{limits}),two=f.run([...cs].reverse(),{limits})
 assert.deepEqual(one,two)
 assert.deepEqual(one.selectedTrainIds,['building-best','prop-best','other-building'])
 const r=rows(one)
 assert.deepEqual(r['building-near'].policyReasons,['near-repeat'])
 assert.deepEqual(r['building-family'].policyReasons,['family-cap'])
 assert.deepEqual(r['prop-second'].policyReasons,['total-cap'])
 for(const c of cs)assert.equal(sha(readFileSync(join(f.root,c.artifacts[0].path))),c.artifacts[0].pngSha256)
})
test('previous ledger freezes split locks and retains historical family/native/source evidence across runs',t=>{
 const f=fixture(t)
 const old=f.candidate('old-test',{role:'test',groupId:'old-group',familyId:'old-family',rgb:[1,100,200]})
 const oldLedger=f.run([old])
 const previousLedger=f.put('previous-ledger.json',oldLedger)
 const next=f.candidate('renamed-family',{groupId:'new-group',familyId:'old-family',rgb:[200,100,1]})
 const clone=f.candidate('renamed-native',{groupId:'another-group',rgb:[1,100,200]})
 const sameSource=f.candidate('renamed-source',{groupId:'third-group',rgb:[240,130,2],source:{path:old.source.path,sha256:old.source.sha256}})
 const groupLocks={'old-group':'test','new-group':'train','another-group':'train','third-group':'train'}
 const ledger=f.run([next,clone,sameSource],{groupLocks,previousLedger}),r=rows(ledger)
 assert.ok(r['renamed-family'].hardFailures.includes('historical-cross-split-family'))
 assert.ok(r['renamed-native'].hardFailures.includes('historical-cross-split-native-frame'))
 assert.ok(r['renamed-source'].hardFailures.includes('historical-cross-split-source'))
 assert.equal(ledger.previousLedgerSha256,previousLedger.sha256)
 assert.ok(ledger.historicalSplitRecords.some(x=>x.groupId==='old-group'&&x.role==='test'))
 assert.throws(()=>f.run([next],{groupLocks:{...groupLocks,'old-group':'train'},previousLedger}),/frozen-group-lock-changed/)
 assert.throws(()=>f.run([next],{groupLocks,previousLedger:{...previousLedger,sha256:'0'.repeat(64)}}),/previous-ledger-hash-mismatch/)
 // Third run still cannot forget the original holdout even though not present
 // in the immediately preceding candidate list.
 const newest=f.candidate('third-run',{groupId:'fourth-group',familyId:'old-family',rgb:[40,220,150]})
 const last=f.put('last-ledger.json',ledger)
 const third=f.run([newest],{groupLocks:{...groupLocks,'fourth-group':'train'},previousLedger:last})
 assert.ok(rows(third)['third-run'].hardFailures.includes('historical-cross-split-family'))
})
test('CLI real entry point: bounded input, deterministic output, exclusive creation, duplicate IDs fail',t=>{
 const f=fixture(t),c=f.candidate('cli',{score:90}),manifest=f.manifest([c])
 const source=f.put('manifest.json',manifest)
 const run=out=>spawnSync(process.execPath,[gate,'manifest.json',out],{cwd:f.root,encoding:'utf8',timeout:10000})
 const first=run('ledger1.json'),second=run('ledger2.json')
 assert.equal(first.status,0,first.stderr);assert.equal(second.status,0,second.stderr)
 assert.equal(JSON.parse(first.stdout).statusCounts['rewarded-train'],1)
 assert.deepEqual(readFileSync(join(f.root,'ledger1.json')),readFileSync(join(f.root,'ledger2.json')))
 const existing=run('manifest.json');assert.equal(existing.status,1);assert.equal(sha(readFileSync(join(f.root,'manifest.json'))),source.sha256)
 assert.throws(()=>f.run([c,c]),/candidate-id-invalid-or-duplicate/)
 assert.throws(()=>f.run([c],{limits:{totalCap:1000}}),/invalid-limits/)
 assert.throws(()=>f.run([c],{schemaVersion:42}),/invalid-manifest/)
})
test('inventory icons use native inventory readability, not terrain grounding',t=>{
 const f=fixture(t)
 const high=f.candidate('good-icon',{category:'item-icon',score:87})
 const bad=f.candidate('no-inventory-proof',{category:'item-icon',score:93,missingCheck:'inventoryReadability'})
 const r=rows(f.run([high,bad]))
 assert.equal(r['good-icon'].status,'rewarded-train')
 assert.equal(r['no-inventory-proof'].status,'quarantine')
 assert.ok(r['no-inventory-proof'].missing.includes('missing-check:inventoryReadability'))
})
