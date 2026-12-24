import fs from 'node:fs';import assert from 'node:assert/strict'
const read=n=>JSON.parse(fs.readFileSync(new URL(n,import.meta.url))),p=read('../motion/walk-proof.json'),b=read('blender-walk-proof.json')
let count=0,max=0
for(const frame of p.frames){const k=b.records.find(r=>r.index===frame.index);for(const [d,v]of Object.entries(frame.views))for(const [name,point]of Object.entries(v.physicalJoints)){const bxy=k.xy[d][name];max=Math.max(max,Math.hypot(bxy[0]-point.screen[0],bxy[1]-point.screen[1]));count++}}
assert.equal(count,1024);assert.ok(max<1e-3)
const r={actualBlenderVersion:b.blenderVersion,actualKeyedFrames:b.actualActionKeyframes,views:b.yawViews,comparedJoints:count,maxPhysicalJointErrorUnits:b.maxPhysicalJointErrorUnits,maxProjectionDifferencePx:max}
console.log(r);fs.writeFileSync(new URL('cross-engine-proof.json',import.meta.url),JSON.stringify(r,null,2)+'\n')
