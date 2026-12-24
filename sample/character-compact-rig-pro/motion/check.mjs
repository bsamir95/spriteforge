import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {compact} from './compact-rig.mjs'
import {projectRig} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
import {makeWalk} from './walk-cycle.mjs'
const read=n=>readFileSync(new URL(n,import.meta.url)),proof=JSON.parse(read('walk-proof.json')),marker=JSON.parse(read('marker-proof.json')),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7),dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),norm=a=>Math.hypot(...a)
const sides=['left','right'],frames=[...proof.frames,proof.loopBoundary]
test('independent compact physical profile, source immutable, all 14 anatomical links invariant',()=>{
 assert.deepEqual(compact.canvas,[16,16]);assert.deepEqual(compact.tileUnits,[1,1]);assert.deepEqual(compact.anchor,[8,13])
 assert.equal(compact.pixelsPerUnit,1);assert.equal(compact.dimensions.projectedNeutralLegLength,3)
 const before=JSON.stringify(compact);assert.equal(JSON.stringify(makeWalk()),JSON.stringify(proof));assert.equal(JSON.stringify(compact),before)
 for(const f of frames){assert.deepEqual(f.rig.joints.root.position,[0,0,0]);let links=0
  for(const [id,j]of Object.entries(compact.joints))if(j.parentId&&id!=='hips'){near(dist(j.position,compact.joints[j.parentId].position),dist(f.rig.joints[id].position,f.rig.joints[j.parentId].position));links++}
  assert.equal(links,14)
  for(const s of sides)near(f.groundContacts[s].footLength,dist(compact.joints[s+'-foot'].position,compact.landmarks[s+'-sole'].position))
 }
})
test('compact 4 phases close, physical sides mirror half-cycle, fixed world support',()=>{
 assert.equal(proof.frameCount,4);assert.equal(proof.frameMs,140);assert.equal(proof.durationMs,560)
 const seen={}
 for(const f of frames){for(const s of sides){const c=f.groundContacts[s];if(c.planted){near(c.world[2],0);if(seen[s])near(dist(c.world,seen[s]),0);seen[s]=c.world}else{assert.ok(c.world[2]>0);delete seen[s]}}assert.ok(f.support.left||f.support.right)}
 assert.ok([0,2,4].every(i=>frames[i].support.left&&frames[i].support.right))
 for(const [id,j]of Object.entries(frames[0].rig.joints))near(dist(j.position,frames[4].rig.joints[id].position),0)
 for(let i=0;i<2;i++)for(const [id,j]of Object.entries(frames[i].rig.joints)){const other=id.startsWith('left-')?'right-'+id.slice(5):id.startsWith('right-')?'left-'+id.slice(6):id,k=frames[i+2].rig.joints[other];near(j.position[0]+k.position[0],0);near(j.position[1],k.position[1]);near(j.position[2],k.position[2])}
 near(frames[4].rootTravel[1],proof.cycleDistance)
})
test('all neutral and walk projected joints/landmarks inside native cell, quantization bounded',()=>{
 for(const d of Object.keys(compact.directionYaw))for(const v of [projectRig(compact.directionYaw[d],compact),...frames.map(f=>f.views[d])]){
  assert.deepEqual(v.physicalJoints.root.screen,[8,13]);assert.equal(new Set(Object.values(v.aliases)).size,16)
  for(const p of [...Object.values(v.physicalJoints),...Object.values(v.landmarks).filter(l=>l.visible)]){const n=p.screen.map(Math.round);assert.ok(n.every(c=>c>=1&&c<=14),d+JSON.stringify(n));assert.ok(dist(n,p.screen)<=Math.SQRT1_2+1e-8)}
 }
})
test('analytic projected support world lock and per-yaw screen speed',()=>{
 let maxDrift=0,maxNativeDrift=0
 for(const d of Object.keys(compact.directionYaw)){const prior={}
  for(const f of frames){const v=f.views[d]
   near(norm(v.screenTravel),norm(v.projectedVelocity)*f.timeMs/1000)
   for(const s of sides){const c=v.contacts[s];if(c.planted){if(prior[s]){maxDrift=Math.max(maxDrift,dist(c.world,prior[s].world));maxNativeDrift=Math.max(maxNativeDrift,dist(c.nativeWorld,prior[s].nativeWorld))}prior[s]=c}else delete prior[s]}
  }
 }
 near(maxDrift,0);assert.ok(maxNativeDrift<=Math.SQRT2)
 const f=frames[0];near(norm(f.views.right.projectedVelocity),4/.56);near(norm(f.views.down.projectedVelocity),2/.56);near(norm(f.views['down-right'].projectedVelocity),Math.hypot(4/.56/Math.SQRT2,2/.56/Math.SQRT2))
 console.log('analytic drift',maxDrift,'quantized marker adjacent drift',maxNativeDrift)
})
test('each visible eye stays identifiable, side nose may share marker at 16px',()=>{
 const expected={down:2,'down-right':2,right:1,'up-right':0,up:0,'up-left':0,left:1,'down-left':2}
 let noseOverlap=0
 for(const d of Object.keys(expected))for(const v of [projectRig(compact.directionYaw[d],compact),...proof.frames.map(f=>f.views[d])]){
  const eyes=Object.entries(v.landmarks).filter(([name,l])=>name.endsWith('eye')&&l.visible).map(([,l])=>l.screen.map(Math.round).join(','))
  assert.equal(eyes.length,expected[d]);assert.equal(new Set(eyes).size,expected[d])
  if(v.landmarks.nose.visible&&eyes.includes(v.landmarks.nose.screen.map(Math.round).join(',')))noseOverlap++
 }
 assert.ok(noseOverlap>0)
 console.log('eye/nose shared native marker instances',noseOverlap,'(preserve eye, no separate nose pixel)')
})
test('real 8 neutral +32 native motion rig markers reopened identically',()=>{
 const sha=b=>createHash('sha256').update(b).digest('hex')
 assert.equal(marker.projectHash,sha(read('compact-rig-markers.spriteforge')))
 assert.equal(marker.neutralFrames,8);assert.equal(marker.walkFrames,32);assert.equal(marker.solvedJoints,640)
 assert.equal(marker.portableReopenExact,true);near(marker.maxNativeError,0)
 assert.ok(Object.values(marker.records).every(v=>v.neutralPreserved&&v.frames.every(f=>f.error<1e-7)))
})
