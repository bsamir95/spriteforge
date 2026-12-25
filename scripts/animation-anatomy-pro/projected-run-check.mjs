// Compare the actual Python 2D bone measurements with the earlier authored
// 3D Run replay. This is independent evidence of perspective, not a generic
// 3D inference feature.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {canonical} from '../../sample/character-dimensional-rig-pro/canonical-rig.mjs'
const run=JSON.parse(fs.readFileSync('sample/character-native-action-pro/run/run-proof.json'))
const art=JSON.parse(fs.readFileSync('sample/character-native-action-pro/run/run-art-proof.json'))
const base=process.argv[2]??'output/animation-anatomy-pro/human'
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
let rigidLinks=0,posePoints=0,projectionCandidates=0,max3dError=0
for(const frame of run.frames)for(const [id,b] of Object.entries(canonical.joints)){
 if(!b.parentId||id==='hips')continue
 const rest=dist(b.position,canonical.joints[b.parentId].position)
 const posed=dist(frame.rig.joints[id].position,frame.rig.joints[b.parentId].position)
 max3dError=Math.max(max3dError,Math.abs(rest-posed));assert.ok(Math.abs(rest-posed)<1e-7);rigidLinks++
}
const perDirection=[]
for(const d of Object.keys(art.records)){
 const views=JSON.parse(fs.readFileSync(base+'/'+d+'.json'))
 const frames=views.find(c=>c.tag==='run').frames;assert.equal(frames.length,8)
 let n=0
 for(const [i,f] of frames.entries()){
  const target=art.records[d].frames[i].target
  for(const b of f.bones){assert.deepEqual(b.point,target[b.boneId]);posePoints++
   if(b.candidate){assert.ok(b.parentId&&b.boneId!=='hips');n++}
  }
 }
 projectionCandidates+=n;perDirection.push({direction:d,projectionCandidates:n})
}
const report={scope:'actual authored Run projection only; no automatic inference',rigidLinksAcrossPhysicalFrames:rigidLinks,posePointsExact:posePoints,projectedLengthCandidatesWithRigidAuthoredLinks:projectionCandidates,max3dError,perDirection}
fs.writeFileSync(base+'/projected-run-proof.json',JSON.stringify(report,null,2)+'\n');console.log(report)
