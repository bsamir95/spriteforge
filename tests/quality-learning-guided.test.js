import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
const run=(args)=>{const r=spawnSync(process.execPath,args,{encoding:'utf8',timeout:60000,maxBuffer:1024*1024});assert.equal(r.status,0,r.stderr||String(r.error));return r}
import {isDirectInvocation} from '../scripts/quality-learning/guided-reward-sweep.js'
import {fileURLToPath} from 'node:url'
test('direct script entry uses the complete file URL on both Windows and POSIX',()=>{
 const winUrl='file:///C:/Repo%20%231/scripts/quality-learning/guided-reward-sweep.js'
 const winPath=fileURLToPath(winUrl,{windows:true})
 assert.equal(winPath.endsWith('/guided-reward-sweep.js'),false)
 assert.equal(isDirectInvocation(winUrl,winPath,true),true)
 assert.equal(isDirectInvocation(winUrl,fileURLToPath('file:///C:/Other/guided-reward-sweep.js',{windows:true}),true),false)
 assert.equal(isDirectInvocation(winUrl,undefined,true),false)
 const posixUrl='file:///tmp/Repo%20%231/scripts/quality-learning/guided-reward-sweep.js'
 assert.equal(isDirectInvocation(posixUrl,fileURLToPath(posixUrl,{windows:false}),false),true)
 assert.equal(isDirectInvocation(posixUrl,fileURLToPath('file:///tmp/Other/guided-reward-sweep.js',{windows:false}),false),false)
 assert.equal(isDirectInvocation(posixUrl,undefined,false),false)
})
test('quality learning modules can be imported without a script entry argument',()=>{
 const result=run(['--input-type=module','-e',"await import('./scripts/quality-learning/guided-reward-sweep.js');await import('./scripts/quality-learning/merge-manifests.js');await import('./scripts/quality-learning/reference-index.js');"])
 assert.equal(result.stdout,'')
})

const src='sample/quality-learning-pro/guided'
const read=p=>JSON.parse(readFileSync(p))
test('reward recipe is validation-selected, low scores excluded, exposed V3 test rasters never read',()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-guided-reward-'))
 try{
  const data=join(dir,'data'),out=join(dir,'report.json')
  run(['scripts/material-learning/extract.js',data,'scripts/material-learning/manifest-v3.json'])
  const m=read(join(data,'dataset.json'))
  for(const r of m.examples.filter(x=>x.split==='test'))unlinkSync(join(data,r.file))
  run(['scripts/quality-learning/guided-reward-sweep.js',data,out])
  const result=read(out),expected=read(src+'/reward-sweep.json')
  assert.deepEqual(result,expected)
  assert.equal(result.validationResults.length,20)
  assert.equal(result.selectedResearchRecipe.id,'click-6-open')
  assert.equal(result.baseline.rewardPoints,0);assert.ok(result.bestDiagnostic.qualityPoints>=85)
  assert.ok(result.bestDiagnostic.precision>result.baseline.precision&&result.bestDiagnostic.coverage>result.baseline.coverage)
  assert.ok(result.validationResults.every(x=>Object.values(x.checks).every(Boolean)||x.rewardPoints===0))
  assert.ok(result.replays.every(x=>x.sourceUnchanged&&x.versionUnchanged))
 }finally{rmSync(dir,{recursive:true,force:true})}
})
test('frozen guided recipe improves two new external diagnostic objects without retuning, no false unknown claims',()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-guided-external-'))
 try{
  const out=join(dir,'diagnostic.json')
  run(['scripts/quality-learning/guided-reward-sweep.js','--external-diagnostic','sample/material-learning-quality-pro/diagnostics/manifest.json',src+'/reward-sweep.json',out])
  const result=read(out),expected=read(src+'/external-diagnostic.json')
  assert.equal(result.status,'external-diagnostic-only-no-retuning-or-deployment')
  assert.deepEqual(result.baseline,expected.baseline);assert.deepEqual(result.selected,expected.selected)
  assert.equal(result.results.length,2);assert.equal(result.selected.correct,278);assert.equal(result.baseline.correct,230)
  assert.equal(result.selected.unsupportedRate,null);assert.equal(result.selected.unassessedAccepted,117)
   const posthoc=read(src+'/posthoc/external-diagnostic.json')
   assert.deepEqual(result.conservativePostHoc,posthoc.conservativePostHoc)
   assert.equal(result.conservativePostHoc.precision,1);assert.equal(result.conservativePostHoc.unassessedAccepted,0)
   assert.ok(result.results.every(x=>x.alternativeReplay.canApply&&x.alternativeReplay.sourceUnchanged))
  assert.ok(result.results.every(x=>x.selectedStrategy.id==='click-6-open'&&x.engineReplay.sourceUnchanged&&x.engineReplay.versionUnchanged))
 }finally{rmSync(dir,{recursive:true,force:true})}
})
