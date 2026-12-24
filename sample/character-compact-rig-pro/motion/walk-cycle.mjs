// One immutable physical 3D gait from the canonical anatomical rig.
// +Y is forward, +Z up. World travel is kept separate from the local raster.
// Ground root->hips is a control link, not an anatomical link.
import assert from 'node:assert/strict'
import {projectRig,projectPoint} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
import {compact as canonical} from './compact-rig.mjs'
const sides=['left','right'],eps=1e-8,rad=Math.PI/180
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,t)=>a.map(x=>x*t),norm=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),dist=(a,b)=>norm(sub(a,b))
const rotX=([x,y,z],a)=>[x,y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)]
function solveKnee(hip,ankle,thigh,shin){
 const delta=sub(ankle,hip),d=norm(delta)
 assert.ok(d>Math.abs(thigh-shin)+eps&&d<=thigh+shin+eps,'ankle outside anatomical reach')
 const axis=scale(delta,1/d),along=(thigh*thigh-shin*shin+d*d)/(2*d)
 // Knee flexes toward body-forward (+Y), projected onto plane perpendicular
 // to hip–ankle axis. Lateral stance width is maintained by the endpoints.
 const forward=[0,1,0],bend=sub(forward,scale(axis,dot(forward,axis))),bendLen=norm(bend)
 assert.ok(bendLen>eps,'ambiguous knee bend')
 const off=Math.sqrt(Math.max(0,thigh*thigh-along*along))
 return add(add(hip,scale(axis,along)),scale(bend,off/bendLen))
}
export function makeWalk({stepDistance=2,frameMs=140,swingLift=.85}={}){
 assert.ok(Number.isFinite(stepDistance)&&stepDistance>0&&stepDistance<=2.5)
 assert.ok(Number.isFinite(frameMs)&&frameMs>0)
 assert.ok(Number.isFinite(swingLift)&&swingLift>0&&swingLift<=1.25)
 const half=2,frameCount=4,duration=frameCount*frameMs,worldVelocity=[0,2*stepDistance/(duration/1000),0]
 const phaseNames=['contact','passing','contact','passing']
 const frames=[]
 for(let i=0;i<=frameCount;i++){ // include frame 4 for loop and stance-wrap validation
  const pose=structuredClone(canonical),parts={},bodyBob=[.25,.1,.25,.1][i%4]
  const rootTravel=[0,stepDistance*i/half,0]
  let support={},groundContacts={}
  for(const side of sides){
   const phase=(i+(side==='right'?half:0))%frameCount,b=Object.fromEntries(['thigh','shin','foot','upper-arm','forearm','hand'].map(k=>[k,canonical.joints[side+'-'+k].position]))
   // Contact at phase0, toe-off at phase2; both contacts inclusive. A full
   // support interval holds one world-ground point. Swing begins after toe-off.
   const planted=phase<=half,t=phase<=half?phase/half:(phase-half)/half
   const yOffset=planted?stepDistance*(.5-t):stepDistance*(-.5+(1-Math.cos(Math.PI*t))/2)
   const zLift=planted?0:swingLift*Math.sin(Math.PI*t)
   const ankle=add(b.foot,[0,yOffset,zLift]),thigh=dist(b.thigh,b.shin),shin=dist(b.shin,b.foot)
   const horizontal=Math.hypot(ankle[0]-b.thigh[0],ankle[1]-b.thigh[1])
   assert.ok(horizontal<thigh+shin,'step exceeds native physical leg reach')
   const reachZ=Math.sqrt((thigh+shin)**2-horizontal**2)
   const requiredDrop=Math.max(0,b.thigh[2]-ankle[2]-reachZ)
   parts[side]={phase,b,ankle,thigh,shin,yOffset,zLift,requiredDrop}
   support[side]=planted
  }
  const drop=Math.max(bodyBob,...sides.map(s=>parts[s].requiredDrop+1e-7))
  assert.ok(drop<.8,'pelvis drop exceeds restrained profile range')
  const bob=[0,0,-drop]
  for(const k of ['hips','torso','head'])pose.joints[k].position=add(canonical.joints[k].position,bob)
  for(const side of sides){
   const {phase,b,ankle,thigh,shin,yOffset,zLift}=parts[side],hip=add(b.thigh,bob)
   pose.joints[side+'-thigh'].position=hip
   pose.joints[side+'-shin'].position=solveKnee(hip,ankle,thigh,shin)
   pose.joints[side+'-foot'].position=ankle
   // Opposite arm pendulum: rotate actual upper-arm and forearm vectors
   // around shoulder/elbow, never translate them independently.
   const angle=-16*(yOffset/(stepDistance/2))*rad
   const elbowBend=(6+5*Math.sin(phase*Math.PI/2)**2)*rad
   const shoulder=add(b['upper-arm'],bob)
   const elbow=add(shoulder,rotX(sub(b.forearm,b['upper-arm']),angle))
   const hand=add(elbow,rotX(sub(b.hand,b.forearm),angle+elbowBend))
   for(const [k,p]of [['upper-arm',shoulder],['forearm',elbow],['hand',hand]])pose.joints[side+'-'+k].position=p
   const sole=add(canonical.landmarks[side+'-sole'].position,[0,yOffset,zLift])
   pose.landmarks[side+'-sole'].position=sole
   groundContacts[side]={phase,planted:support[side],sole,world: add(sole,rootTravel),footLength:dist(ankle,sole)}
  }
  for(const [id,l]of Object.entries(canonical.landmarks))if(l.kind==='eye'||l.kind==='nose')pose.landmarks[id].position=add(l.position,bob)
  const views={}
  for(const [d,yaw]of Object.entries(canonical.directionYaw)){
   const proj=projectRig(yaw,pose),nativeJoints=Object.fromEntries(Object.entries(proj.physicalJoints).map(([k,v])=>[k,v.screen.map(Math.round)]))
   const screenTravel=sub(projectPoint(rootTravel,yaw,pose).screen,canonical.anchor)
   const projectedVelocity=sub(projectPoint(worldVelocity,yaw,pose).screen,canonical.anchor)
   const contacts=Object.fromEntries(sides.map(s=>{const local=proj.landmarks[s+'-sole'].screen,world=add(local,screenTravel);return [s,{planted:support[s],local,world,native:local.map(Math.round),nativeWorld:add(local.map(Math.round),screenTravel)}]}))
   views[d]={...proj,nativeJoints,screenTravel,projectedVelocity,contacts}
  }
  frames.push({index:i,phase:phaseNames[i%8],timeMs:i*frameMs,rootTravel,bobZ:-drop,rig:pose,support,groundContacts,views})
 }
 return {status:'compact 16x16 independent canonical physical four-phase walk; raster art acceptance separate',frameCount,frameMs,durationMs:duration,cycleDistance:2*stepDistance,stepDistance,swingLift,worldVelocity,screenVelocityNote:'Runtime must apply each direction projectedVelocity, not a constant-magnitude screen speed. Vertical ground travel projects to half scale at 30° elevation.',directionYaw:canonical.directionYaw,frames:frames.slice(0,4),loopBoundary:frames[4]}
}
