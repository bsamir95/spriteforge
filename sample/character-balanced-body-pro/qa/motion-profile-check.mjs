import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {deriveWalkRecipe} from '../motion-profile.mjs'
const proof=JSON.parse(await readFile(new URL('../proof.json',import.meta.url),'utf8'))
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<=t,`${a} differs from ${b}`)
for(const p of proof.profiles){
 test(p.id+' native gait geometry, deterministic and no source mutations',()=>{
  const before=JSON.stringify(p),recipe=deriveWalkRecipe(p)
  assert.equal(JSON.stringify(p),before)
  assert.deepEqual(recipe,deriveWalkRecipe(p))
  assert.deepEqual(recipe.nativeCanvas,p.canvas)
  assert.deepEqual(recipe.anchor,p.anchor)
  assert.equal(recipe.frameCount,p.canvas[1]===16?4:8)
  near(recipe.speedPixelsPerSecond*recipe.durationSeconds,recipe.cycleDistance)
  for(const [direction,v] of Object.entries(recipe.views)){
   const s=p.views[direction].joints
   const lastSupport={}
   for(const f of v.frames){
    const j=f.joints
    assert.deepEqual(j.root,p.anchor)
    assert.ok(f.contacts.near.support||f.contacts.far.support)
    for(const side of ['near','far']){
     const b=j[side],source=s[side]
     for(const [a,c] of [['hip','knee'],['knee','ankle'],['shoulder','elbow'],['elbow','hand']]){
      near(dist(b[a],b[c]),dist(source[a],source[c]))
     }
     for(const pos of Object.values(b)){
      assert.ok(pos[0]>=0&&pos[0]<=p.canvas[0]&&pos[1]>=0&&pos[1]<=p.canvas[1],side+' joint outside canvas')
     }
     const contact=f.contacts[side]
     const ankleAbs=b.ankle.map((n,k)=>n+f.projectedWorld[k])
     if(contact.support){
      near(contact.lift,0)
      if(lastSupport[side]){near(ankleAbs[0],lastSupport[side][0]);near(ankleAbs[1],lastSupport[side][1])}
      lastSupport[side]=ankleAbs
     }else{delete lastSupport[side]}
    }
   }
   const hadPassing=v.frames.some(f=>f.phase==='passing')
   assert.ok(hadPassing)
   assert.equal(v.frames.filter(f=>f.phase==='contact').length,2)
   assert.ok(v.frames.some(f=>!f.contacts.near.support&&f.contacts.near.lift>0))
   assert.ok(v.frames.some(f=>!f.contacts.far.support&&f.contacts.far.lift>0))
  }
 })
}
test('native speeds derive from profile reach, timing and direction projection',()=>{
 const compact=deriveWalkRecipe(proof.profiles[0]),adult=deriveWalkRecipe(proof.profiles[1])
 assert.notEqual(compact.stepDistance,adult.stepDistance)
 const slower=deriveWalkRecipe(proof.profiles[1],{frameMs:200,depthScale:.25})
 near(slower.speedPixelsPerSecond,adult.speedPixelsPerSecond/2)
 assert.equal(slower.views.down.projection,.25)
 assert.deepEqual(Object.keys(slower.views).sort(),['down','left','right','up'])
})
test('invalid or impossible authoring rejects instead of blindly stretching',()=>{
 const p=proof.profiles[0]
 for(const options of [{frameCount:6},{frameMs:0},{stepFraction:2},{depthScale:-1},{swingLiftFraction:1},{armSwingFraction:1},{stepFraction:.01}])
  assert.throws(()=>deriveWalkRecipe(p,options))
 const bad=structuredClone(p);bad.views.right.joints.near.knee=bad.views.right.joints.near.hip
 assert.throws(()=>deriveWalkRecipe(bad),/thigh/)
})
