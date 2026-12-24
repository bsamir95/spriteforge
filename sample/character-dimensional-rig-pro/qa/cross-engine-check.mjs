import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=n=>JSON.parse(fs.readFileSync(new URL(n,import.meta.url))),p=read('../projection-proof.json'),b=read('blender-projection-proof.json')
let delta=0,joints=0,landmarks=0
for(const [d,v] of Object.entries(p.views)){
 for(const [id,j] of Object.entries(v.physicalJoints)){
  const o=b.records[d].joints[id].xyBlender
  delta=Math.max(delta,Math.hypot(o[0]-j.screen[0],o[1]-j.screen[1]));joints++
 }
 for(const [name,l] of Object.entries(v.landmarks)){
  const o=b.records[d].landmarks[name].xyBlender
  delta=Math.max(delta,Math.hypot(o[0]-l.screen[0],o[1]-l.screen[1]));landmarks++
 }
}
assert.equal(joints,128);assert.equal(landmarks,40);assert.ok(delta<1e-4)
const quant=Math.max(...Object.values(p.views).flatMap(v=>Object.values(v.quantizationErrorPixels)))
assert.ok(quant<=Math.SQRT1_2)
let poseDelta=0,poseViews=0;for(const [d,v]of Object.entries(p.poseProof.views)){const ob=b.actualPhysicalLeftElbowBend45[d].xyBlender;poseDelta=Math.max(poseDelta,Math.hypot(ob[0]-v.desiredProjected[0],ob[1]-v.desiredProjected[1]));assert.deepEqual(v.solvedNative,v.desiredNative);poseViews++}
assert.equal(poseViews,8);assert.ok(poseDelta<1e-4);
const result={actualPhysicalElbowPoseViews:poseViews,actualBlenderElbowToSpriteForgeDifferencePx:poseDelta,actualBlender:b.blenderVersion,comparedSpriteForgeContinuousJoints:joints,comparedFaceAndSoleLandmarks:landmarks,maxProjectionDifferencePx:delta,engineNativePixelQuantizationMax:quant}
console.log(result);fs.writeFileSync(new URL('cross-engine-proof.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
