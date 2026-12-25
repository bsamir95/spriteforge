// The ranges below are deliberately declared diagnostic bounds for these
// three authored rigs, not universal biological or art standards.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
const python=process.env.SPRITEFORGE_TEST_PYTHON;assert.ok(python)
process.env.SPRITEFORGE_PYTHON_ANALYSIS='1';process.env.SPRITEFORGE_PYTHON_EXECUTABLE=python
const {Engine}=await import('../../core/index.js')
const e=new Engine(':memory:')
const call=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
const examples=[
 {kind:'human',path:'sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge',id:'ce1e5896-612',numerator:['torso','head'],denominator:['hips','torso'],range:[.7,1]},
 {kind:'chicken',path:'output/native-animal-verified/chicken-rest-diagnostic.spriteforge',numerator:['near-ankle','near-toe'],denominator:['neck','crown'],range:[.3,.5]},
 {kind:'gazelle',path:'output/native-animal-verified/gazelle-rest-diagnostic.spriteforge',numerator:['near-fore-knee','near-fore-hoof'],denominator:['far-fore-knee','far-fore-hoof'],range:[1.3,1.6]},
]
const results=[]
try{
 for(const spec of examples){
  const bytes=readFileSync(spec.path),pid=call('project.import_file',{data:bytes.toString('base64')}).id
  const snapshot=e.store.load(pid),a=spec.id?snapshot.p.assets[spec.id]:Object.values(snapshot.p.assets).find(a=>a.skeleton)
  assert.ok(a)
  const test={name:'Declared rest ratio',numerator:spec.numerator,denominator:spec.denominator,min:spec.range[0],max:spec.range[1]}
  const options={mode:'anatomy',proportionProfile:spec.kind+' diagnostic only',proportions:[test,{...test,name:'Out-of-range control',min:2,max:8},{...test,name:'Unknown denominator control',denominator:[test.denominator[0],test.denominator[0]]}]}
  const profile=call('python_analysis.review',{projectId:pid,assetId:a.id,frames:[0],options}).analysis.report.proportionProfile
  assert.deepEqual(profile.checks.map(x=>x.status),['within-range','outside-range','unknown'])
  assert.deepEqual(e.store.load(pid),snapshot);assert.deepEqual(readFileSync(spec.path),bytes)
  results.push({kind:spec.kind,bones:a.skeleton.bones.length,profile,sourceUnchanged:true})
 }
 const path=process.argv[2]??'output/animation-anatomy-pro/profile-proof.json'
 writeFileSync(path,JSON.stringify({scope:'explicit authored diagnostic ranges only',results},null,2)+'\n');console.log('PASS 3 actual declared body plan profiles, 9 checks')
}finally{e.store.db.close()}
