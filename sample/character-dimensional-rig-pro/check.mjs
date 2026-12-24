import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {canonical,projectRig,leftElbowFlex} from './canonical-rig.mjs'
const here=new URL('./',import.meta.url),read=name=>readFileSync(new URL(name,here)),proof=JSON.parse(read('projection-proof.json'))
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`)
test('canonical bone lengths remain invariant under every rotated 3D view',()=>{
 assert.equal(Object.keys(canonical.joints).length,16)
 for(let yaw=0;yaw<360;yaw+=1){
  const v=projectRig(yaw)
  for(const [id,j]of Object.entries(canonical.joints)){if(j.parentId)near(distance(j.position,canonical.joints[j.parentId].position),distance(v.physicalJoints[id].rotated,v.physicalJoints[j.parentId].rotated))}
  assert.deepEqual(v.physicalJoints.root.screen,[16,29])
  near(v.physicalJoints.head.screen[0],16);near(v.physicalJoints.head.screen[1],7)
 }
})
test('symmetric physical identities mirror continuously across opposite yaw halves',()=>{
 for(let yaw=0;yaw<360;yaw++){
  const a=projectRig(yaw),b=projectRig(360-yaw)
  assert.equal(new Set(Object.values(a.aliases)).size,16)
  for(const id of Object.keys(canonical.joints)){const mirror=id.startsWith('left-')?'right-'+id.slice(5):id.startsWith('right-')?'left-'+id.slice(6):id
   near(a.physicalJoints[id].screen[0]+b.physicalJoints[mirror].screen[0],32)
   near(a.physicalJoints[id].screen[1],b.physicalJoints[mirror].screen[1])
  }
  if(yaw>0&&yaw<180)assert.equal(a.limbs.near,'right')
  if(yaw>180)assert.equal(a.limbs.near,'left')
 }
})
test('45-degree and one-degree continuity bounds from one orthographic rotation',()=>{
 for(let yaw=0;yaw<360;yaw++)for(const delta of [1,45]){
  const a=projectRig(yaw),b=projectRig(yaw+delta)
  for(const [id,j]of Object.entries(canonical.joints)){const r=Math.hypot(j.position[0],j.position[1]),bound=2*r*Math.sin(delta*Math.PI/360)
   assert.ok(distance(a.physicalJoints[id].screen,b.physicalJoints[id].screen)<=bound+1e-8)
  }
 }
})
test('face landmarks turn with body yaw; backside hides eyes/nose',()=>{
 const visible=yaw=>Object.entries(projectRig(yaw).landmarks).filter(([k,v])=>v.visible&&v.normalDot!==null).map(([k])=>k).sort()
 assert.deepEqual(visible(0),['left-eye','nose','right-eye'])
 assert.deepEqual(visible(45),['left-eye','nose','right-eye'])
 assert.deepEqual(visible(90),['nose','right-eye'])
 for(const yaw of [135,180,225])assert.deepEqual(visible(yaw),[])
 assert.deepEqual(visible(270),['left-eye','nose'])
 assert.deepEqual(visible(315),['left-eye','nose','right-eye'])
})
test('native quantization ≤sqrt(.5), exact editable marker solves and preserved source',()=>{
 assert.equal(proof.sourceProtected,true);assert.equal(proof.portableReopenExact,true)
 const hash=b=>createHash('sha256').update(b).digest('hex')
 assert.equal(hash(read('../character-art-direction-pro/side-refinement/occlusion-study/herbalist.spriteforge')),proof.sourceHash)
 assert.equal(hash(read('canonical-neutral.spriteforge')),proof.projectSha256)
 for(const [d,v]of Object.entries(proof.views)){
  assert.equal(v.neutralRigPreservesPixels,true);assert.equal(hash(read(d+'-rig.png')),v.rigHash)
  for(const [id,error] of Object.entries(v.quantizationErrorPixels)){assert.ok(error<=Math.SQRT1_2+1e-8);assert.deepEqual(v.solvedJoints[id],v.physicalJoints[v.aliases[id]].screen.map(Math.round))}
 }
})
test('single physical left elbow flex keeps every 3D bone length and updates one native joint across 8 yaw',()=>{
 const before=JSON.stringify(canonical),posed=leftElbowFlex(canonical)
 assert.equal(JSON.stringify(canonical),before)
 for(const [id,j]of Object.entries(canonical.joints)){if(j.parentId)near(distance(j.position,canonical.joints[j.parentId].position),distance(posed.joints[id].position,posed.joints[j.parentId].position))
  if(id!=='left-hand')assert.deepEqual(j.position,posed.joints[id].position)
 }
 assert.notDeepEqual(canonical.joints['left-hand'].position,posed.joints['left-hand'].position)
 assert.equal(proof.poseProof.portableReopenExact,true)
 for(const [d,v]of Object.entries(proof.poseProof.views)){
  assert.equal(v.otherJointsUnchanged,true);assert.equal(v.neutralRasterUnchanged,true);assert.equal(proof.views[d].aliases[v.alias],'left-hand')
  near(distance(v.desiredNative,v.solvedNative),0)
 }
})
