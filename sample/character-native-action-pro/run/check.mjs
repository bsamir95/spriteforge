import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
import {makeRun} from './run-cycle.mjs'
const read=n=>fs.readFileSync(new URL(n,import.meta.url)),sha=b=>createHash('sha256').update(b).digest('hex'),walk=JSON.parse(read('../../character-stylized-walk-pro/framing/walk-proof.json')),run=JSON.parse(read('run-proof.json')),art=JSON.parse(read('run-art-proof.json')),frames=[...run.frames,run.loopBoundary],sides=['left','right'],norm=a=>Math.hypot(...a),dist=(a,b)=>norm(a.map((v,i)=>v-b[i])),near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t)
test('actual physical Run differs from held Walk: three support samples, two flight samples, meaningful speed and rigid 14 links',()=>{
 const before=JSON.stringify(canonical);assert.equal(JSON.stringify(makeRun()),JSON.stringify(run));assert.equal(JSON.stringify(canonical),before)
 assert.equal(run.frames.length,8);assert.ok(run.frameMs<walk.frameMs&&run.stepDistance>walk.stepDistance&&run.worldVelocity[1]>walk.worldVelocity[1])
 assert.deepEqual(run.frames.filter(f=>!f.support.left&&!f.support.right).map(f=>f.index),[3,7])
 for(const f of frames){
  let links=0;for(const [id,b]of Object.entries(canonical.joints))if(b.parentId&&id!=='hips'){near(dist(b.position,canonical.joints[b.parentId].position),dist(f.rig.joints[id].position,f.rig.joints[b.parentId].position));links++}
  assert.equal(links,14);assert.deepEqual(f.rig.joints.root.position,[0,0,0])
  for(const s of sides)near(f.groundContacts[s].footLength,dist(canonical.joints[s+'-foot'].position,canonical.landmarks[s+'-sole'].position))
  if(!f.support.left&&!f.support.right)assert.ok(f.groundContacts.left.world[2]>0&&f.groundContacts.right.world[2]>0&&f.bobZ>0,'flight must lift both feet')
 }
})
test('stance world point remains fixed and local cycle closes',()=>{
 const prev={}
 for(const f of frames)for(const s of sides){const c=f.groundContacts[s];if(c.planted){near(c.world[2],0);if(prev[s])near(dist(c.world,prev[s]),0);prev[s]=c.world}else delete prev[s]}
 for(const [id,j]of Object.entries(run.frames[0].rig.joints))near(dist(j.position,run.loopBoundary.rig.joints[id].position),0)
 near(run.loopBoundary.rootTravel[1],run.cycleDistance)
})
test('view-specific projected speed, stable face orientation and native quantization',()=>{
 for(const d of Object.keys(run.directionYaw)){
  const original=run.frames[0].views[d],prev={}
  for(const f of frames){const v=f.views[d];assert.deepEqual(v.nativeJoints.root,[16,28])
   for(const [id,j]of Object.entries(v.physicalJoints)){assert.ok(dist(j.screen,v.nativeJoints[id])<=Math.SQRT1_2+1e-8);assert.ok(v.nativeJoints[id].every(x=>x>=0&&x<32))}
   for(const [id,l]of Object.entries(v.landmarks))if(l.normalDot!==null){assert.equal(l.visible,original.landmarks[id].visible);near(l.normalDot,original.landmarks[id].normalDot)}
   for(const s of sides){const c=v.contacts[s];if(c.planted){if(prev[s])near(dist(c.world,prev[s]),0);prev[s]=c.world}else delete prev[s]}
   near(norm(v.screenTravel),norm(v.projectedVelocity)*f.timeMs/1000)
  }
 }
 near(norm(run.frames[0].views.right.projectedVelocity),run.worldVelocity[1]);near(norm(run.frames[0].views.down.projectedVelocity),run.worldVelocity[1]/2)
})
test('actual eight-way native Run preserves old clips and continuous readable frame evidence',()=>{
 assert.equal(art.projectHash,sha(read('run.spriteforge')));assert.ok(art.oldFramesExact&&art.portableReopenExact&&art.sourceProtected)
 let count=0,known=0,planted=0,maxDrift=0,compared=0
 for(const [d,r]of Object.entries(art.records)){
  assert.equal(r.frames.length,8);assert.ok(r.oldFramesExact);assert.equal(new Set(r.frames.map(f=>f.hash)).size,8)
  assert.equal(r.frames[0].event,'run_contact_left');assert.equal(r.frames[4].event,'run_contact_right')
  assert.deepEqual(r.frames.filter(f=>f.event).map(f=>f.position),[0,4])
  const prev={}
  for(const f of r.frames){
   count++;assert.equal(f.hash,sha(read(d+'-run-'+f.position+'.png')));assert.equal(f.connected.length,1);assert.equal(f.clipped.length,0)
   for(const [side,c]of Object.entries(f.sole)){if(c.planted){planted++;if(c.visible){known++;if(prev[side]){maxDrift=Math.max(maxDrift,dist(prev[side],c.nativeWorld));compared++}prev[side]=c.nativeWorld}else delete prev[side]}else delete prev[side]}
  }
 }
 assert.equal(count,64)
 const summary={count,known,planted,unknown:planted-known,maxAdjacentVisibleSoleDrift:maxDrift,adjacentVisibleComparisons:compared}
 fs.writeFileSync(new URL('qa.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');console.log(summary)
})
