import test from 'node:test'
import assert from 'node:assert/strict'

test('native hen and gazelle: declared layer ownership, editable original-pixel rest rig and negative controls', async()=>{
 const keys=['SPRITEFORGE_PYTHON_ANALYSIS','SPRITEFORGE_PYTHON_EXECUTABLE','SPRITEFORGE_PLUGINS']
 const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]])), python=process.env.SPRITEFORGE_TEST_PYTHON
 if(python){
  Object.assign(process.env,{SPRITEFORGE_PYTHON_ANALYSIS:'1',SPRITEFORGE_PYTHON_EXECUTABLE:python,SPRITEFORGE_PLUGINS:''})
 }
 try{
  const {runNativeAnimalPilot}=await import('../sample/animation-anatomy-pro/native-animal-pilot.mjs')
  const report=await runNativeAnimalPilot({python:Boolean(python)})
  assert.equal(report.verifiedPython,Boolean(python))
  assert.equal(report.visualReview,'Human Review Required')
  for(const [species,frames,clips,roles,bones,bound,partial] of [
   ['chicken',36,12,108,7,4,53], ['gazelle',40,8,160,19,7,100],
  ]){
   const r=report.results[species]
   assert.equal(r.unrigged,true)
   assert.equal(r.nativeFrames,frames)
   assert.equal(r.clips.length,clips)
   const allRoles=r.clips.flatMap(c=>c.native.flatMap(f=>f.roles))
   assert.equal(allRoles.length,roles)
   assert.equal(allRoles.filter(p=>p.visiblePixels>0&&p.occludedPixels>0).length,partial)
   assert.equal(r.restDiagnostic.rigBones,bones)
   assert.equal(r.restDiagnostic.boundLayers,bound)
   assert.equal(r.restDiagnostic.exactSourcePixels,true)
   assert.equal(r.restDiagnostic.portableReplayExact,true)
   assert.equal(r.restDiagnostic.occluded.exactComposite,true)
   assert.equal(r.restDiagnostic.occluded.visiblePixels,0)
  }
 }finally{
  for(const k of keys)if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k]
 }
})
