import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
import {makeWalk} from './walk-cycle.mjs'
const proof=JSON.parse(readFileSync(new URL('walk-proof.json',import.meta.url),'utf8'))
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b}`)
const sides=['left','right']
test('eight frames keep source immutable, physical IDs and 14 fixed anatomical link lengths',()=>{
 const before=JSON.stringify(canonical),recipe=makeWalk()
 assert.equal(JSON.stringify(canonical),before);assert.equal(JSON.stringify(recipe),JSON.stringify(proof))
 assert.equal(proof.frames.length,8)
 for(const f of [...recipe.frames,recipe.loopBoundary]){
  assert.deepEqual(f.rig.joints.root.position,[0,0,0])
  let links=0
  for(const [id,j]of Object.entries(canonical.joints))if(j.parentId&&id!=='hips'){
   near(dist(j.position,canonical.joints[j.parentId].position),dist(f.rig.joints[id].position,f.rig.joints[j.parentId].position));links++
  }
  assert.equal(links,14)
  assert.ok(f.bobZ<0&&f.bobZ>=-1.25)
  for(const side of sides){near(f.groundContacts[side].footLength,dist(canonical.joints[side+'-foot'].position,canonical.landmarks[side+'-sole'].position))}
 }
})
test('stance locks 3D sole to one world point, swing raises it, both legs plant at contact',()=>{
 const frames=[...proof.frames,proof.loopBoundary],last={}
 for(const f of frames)for(const side of sides){
  const p=f.groundContacts[side];assert.equal(p.planted,f.support[side])
  if(p.planted){near(p.world[2],0);if(last[side])near(dist(p.world,last[side]),0);last[side]=p.world}
  else{assert.ok(p.world[2]>0);delete last[side]}
 }
 for(const i of [0,4,8])assert.ok(frames[i].support.left&&frames[i].support.right)
 assert.ok(frames.every(f=>f.support.left||f.support.right))
})
test('cycle closes in local body space and half-cycle mirrors physical limbs',()=>{
 const first=proof.frames[0],end=proof.loopBoundary
 for(const id of Object.keys(first.rig.joints))near(dist(first.rig.joints[id].position,end.rig.joints[id].position),0)
 near(end.rootTravel[1],proof.cycleDistance)
 for(let i=0;i<4;i++){
  const a=proof.frames[i].rig,b=proof.frames[i+4].rig
  for(const [id,j]of Object.entries(a.joints)){const other=id.startsWith('left-')?'right-'+id.slice(5):id.startsWith('right-')?'left-'+id.slice(6):id
   near(j.position[0]+b.joints[other].position[0],0)
   near(j.position[1],b.joints[other].position[1]);near(j.position[2],b.joints[other].position[2])
  }
 }
})
test('each yaw projects actual 3D ground support without drift and reports anisotropic screen speed',()=>{
 const frames=[...proof.frames,proof.loopBoundary]
 for(const direction of Object.keys(proof.directionYaw)){
  const last={}
  for(const f of frames){const v=f.views[direction]
   assert.deepEqual(v.physicalJoints.root.screen,[16,29]);assert.equal(new Set(Object.values(v.aliases)).size,16)
   for(const [id,j]of Object.entries(v.physicalJoints)){const rounded=v.nativeJoints[id];assert.ok(dist(rounded,j.screen)<=Math.SQRT1_2+1e-8);assert.ok(rounded.every(c=>c>=0&&c<32))}
   for(const side of sides){const c=v.contacts[side];if(c.planted){if(last[side])near(dist(c.world,last[side]),0);last[side]=c.world}else delete last[side]}
   near(norm(v.screenTravel),norm(v.projectedVelocity)*f.timeMs/1000)
  }
 }
})
const norm=v=>Math.hypot(...v)
test('projected speed and gaze are stable by direction; no false same-screen-speed claim',()=>{
 const f=proof.frames[0]
 near(norm(f.views.right.projectedVelocity),12.5);near(norm(f.views.down.projectedVelocity),6.25)
 near(norm(f.views['down-right'].projectedVelocity),Math.hypot(12.5/Math.SQRT2,6.25/Math.SQRT2))
 for(const [d,v]of Object.entries(f.views))for(const frame of proof.frames){
  const v2=frame.views[d];assert.deepEqual(v2.projectedVelocity,v.projectedVelocity)
  for(const [id,l]of Object.entries(v.landmarks))if(l.normalDot!==null){assert.equal(v2.landmarks[id].visible,l.visible);near(v2.landmarks[id].normalDot,l.normalDot)}
 }
})
test('unsupported gait parameters reject rather than stretch anatomical limbs',()=>{
 for(const options of [{stepDistance:0},{stepDistance:10},{frameMs:0},{swingLift:0},{swingLift:4}])assert.throws(()=>makeWalk(options))
})
