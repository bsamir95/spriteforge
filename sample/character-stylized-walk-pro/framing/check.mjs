import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {source,reframe} from './reframe.mjs'
const here=new URL('./',import.meta.url),read=n=>readFileSync(new URL(n,here)),proof=JSON.parse(read('walk-proof.json')),dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),sub=(a,b)=>a.map((x,i)=>x-b[i])
const eq=(a,b)=>assert.ok(dist(a,b)<1e-7,`${JSON.stringify(a)} != ${JSON.stringify(b)}`)
const sourceHash=createHash('sha256').update(read('../../character-dimensional-walk-pro/art/short-step/walk-proof.json')).digest('hex')
test('same 8×100ms short stride and immutable physical 3D joints, support and landmarks',()=>{
 const before=JSON.stringify(source),p=reframe(source)
 assert.equal(JSON.stringify(source),before)
 assert.equal(JSON.stringify(p),JSON.stringify(proof))
 assert.equal(p.framing.sourceSHA256,sourceHash)
 assert.equal(p.frameCount,8);assert.equal(p.frameMs,100);assert.equal(p.stepDistance,4);assert.equal(p.cycleDistance,8)
 assert.deepEqual(p.worldVelocity,[0,10,0])
 for(const f of [...p.frames,p.loopBoundary]){
  const old=[...source.frames,source.loopBoundary][f.index]
  assert.deepEqual(f.rig.anchor,[16,28]);assert.deepEqual(f.rig.joints,old.rig.joints);assert.deepEqual(f.rig.landmarks,old.rig.landmarks)
  assert.deepEqual(f.rootTravel,old.rootTravel);assert.deepEqual(f.support,old.support);assert.deepEqual(f.groundContacts,old.groundContacts)
 }
})
test('all 64+loop projections shift uniformly -1Y with no change in camera-relative dynamics',()=>{
 for(const f of [...proof.frames,proof.loopBoundary]){
  const old=[...source.frames,source.loopBoundary][f.index]
  for(const [d,v]of Object.entries(f.views)){
   const prev=old.views[d];eq(v.screenTravel,prev.screenTravel);eq(v.projectedVelocity,prev.projectedVelocity)
   assert.deepEqual(v.aliases,prev.aliases);assert.deepEqual(v.depthOrder,prev.depthOrder)
   assert.deepEqual(v.nativeJoints.root,[16,28])
   for(const [id,j]of Object.entries(v.physicalJoints)){eq(sub(j.screen,prev.physicalJoints[id].screen),[0,-1]);eq(j.rotated,prev.physicalJoints[id].rotated);assert.equal(j.cameraDepth,prev.physicalJoints[id].cameraDepth);assert.deepEqual(v.nativeJoints[id],prev.nativeJoints[id].map((x,i)=>x-(i===1?1:0)))}
   for(const [id,l]of Object.entries(v.landmarks)){eq(sub(l.screen,prev.landmarks[id].screen),[0,-1]);assert.equal(l.visible,prev.landmarks[id].visible)}
   for(const [id,c]of Object.entries(v.contacts)){
    const p=prev.contacts[id];assert.equal(c.planted,p.planted);for(const key of ['local','world','native','nativeWorld'])eq(sub(c[key],p[key]),[0,-1])
   }
  }
 }
})
test('visible sole marker drift unchanged by uniform integer framing',()=>{
 const drift=walk=>{
  const prior={},samples=[];for(const f of [...walk.frames,walk.loopBoundary])for(const [d,v]of Object.entries(f.views))for(const [side,c]of Object.entries(v.contacts)){const key=d+':'+side;if(c.planted){if(prior[key])samples.push({analytic:dist(c.world,prior[key].world),native:dist(c.nativeWorld,prior[key].nativeWorld)});prior[key]=c}else delete prior[key]}
  return {analytic:Math.max(...samples.map(s=>s.analytic)),native:Math.max(...samples.map(s=>s.native)),samples:samples.length}
 }
 const a=drift(source),b=drift(proof);assert.equal(a.samples,b.samples);assert.ok(Math.abs(a.analytic-b.analytic)<1e-7);assert.ok(Math.abs(a.native-b.native)<1e-7)
 console.log('source and reframed marker drift identical',b)
})
test('source art ray preflight confirms minimal shift and no new top clipping',()=>{
 const p=JSON.parse(read('framing-preflight.json'));assert.equal(p.frames,64);assert.equal(p.minimumUniformY,-1);assert.equal(p.candidateOutsideSamples.length,0);assert.ok(p.candidateBounds.minY>=0);assert.ok(p.candidateBounds.maxY<=31);assert.ok(p.sourceOutsideSamples.length>0)
})
test('all 32 previously accepted cardinal PNGs and portable source remain byte-exact',()=>{
 const base='../../character-dimensional-walk-pro/art/short-step/',manifest=JSON.parse(read(base+'walk-art-proof.json')),sha=b=>createHash('sha256').update(b).digest('hex')
 for(const [d,r]of Object.entries(manifest.records))for(const f of r.frames.filter(f=>f.tag==='walk'))assert.equal(sha(read(base+d+'-walk-'+f.position+'.png')),f.hash)
 assert.equal(sha(read(base+'styled-walk.spriteforge')),manifest.projectHash)
})
