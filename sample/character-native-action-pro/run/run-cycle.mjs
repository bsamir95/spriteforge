// Eight native run samples with true flight phases and rigid anatomical links.
// This is a new physical gait, not a faster playback of the accepted Walk.
import assert from 'node:assert/strict'
import {canonical,projectRig,projectPoint} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
const rig={...structuredClone(canonical),anchor:[16,28]},sides=['left','right'],rad=Math.PI/180
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,t)=>a.map(x=>x*t),norm=a=>Math.hypot(...a),dist=(a,b)=>norm(sub(a,b)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const rotX=([x,y,z],a)=>[x,y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)]
function solveKnee(hip,ankle,L1,L2){
 const v=sub(ankle,hip),d=norm(v);assert.ok(d>Math.abs(L1-L2)+1e-8&&d<=L1+L2+1e-8,'run leg unreachable')
 const axis=scale(v,1/d),along=(L1*L1-L2*L2+d*d)/(2*d),bend=sub([0,1,0],scale(axis,axis[1])),b=norm(bend)
 assert.ok(b>1e-8)
 return add(add(hip,scale(axis,along)),scale(bend,Math.sqrt(Math.max(0,L1*L1-along*along))/b))
}
export function makeRun(){
 const frameCount=8,frameMs=65,stepDistance=6,half=4,worldStep=stepDistance/half,worldVelocity=[0,worldStep*1000/frameMs,0]
 // First 3 samples are stance, next 5 swing. At samples 3 and 7 neither
 // foot is planted; both boots lift from the ground. Relative +Y is forward.
 const yOffsets=[worldStep,0,-worldStep,-2.45,-1.8,.0,1.8,2.35]
 const lifts=[0,0,0,1.5,2.7,2.8,1.9,.9]
 // modest compression then flight rise, independent of walking bob.
 const bodyZ=[-.62,-.78,-.38,.5,-.62,-.78,-.38,.5]
 const phases=['contact','compression','push-off','suspension','contact','compression','push-off','suspension']
 const frames=[]
 for(let i=0;i<=8;i++){
  const idx=i%8,pose=structuredClone(rig),travel=[0,worldStep*i,0],support={},groundContacts={},parts={}
  const hipRest=rig.joints.hips.position,torsoRest=rig.joints.torso.position,headRest=rig.joints.head.position
  // Body lean is rigid hip-to-torso rotation, then the head stays forward
  // facing and is translated with the upper torso (neck/head link unchanged).
  const lean=-8*rad
  let z=bodyZ[idx]
  for(const side of sides){
   const phase=(idx+(side==='right'?4:0))%8,b=Object.fromEntries(['thigh','shin','foot','upper-arm','forearm','hand'].map(k=>[k,rig.joints[side+'-'+k].position]))
   const ankle=add(b.foot,[0,yOffsets[phase],lifts[phase]]),L1=dist(b.thigh,b.shin),L2=dist(b.shin,b.foot)
   const horizontal=Math.hypot(ankle[0]-b.thigh[0],ankle[1]-b.thigh[1]),reachZ=Math.sqrt((L1+L2)**2-horizontal**2)
   z=Math.min(z,ankle[2]+reachZ-b.thigh[2]-1e-7)
   support[side]=phase<=2;parts[side]={phase,b,ankle,L1,L2}
  }
  assert.ok(z>=-1.3&&z<=.55,'excess run compression')
  const hip=add(hipRest,[0,0,z]),torso=add(hip,rotX(sub(torsoRest,hipRest),lean)),head=add(torso,sub(headRest,torsoRest)),headDelta=sub(head,headRest)
  pose.joints.hips.position=hip;pose.joints.torso.position=torso;pose.joints.head.position=head
  for(const side of sides){
   const {phase,b,ankle,L1,L2}=parts[side],hipPt=add(hip,sub(b.thigh,hipRest))
   pose.joints[side+'-thigh'].position=hipPt;pose.joints[side+'-shin'].position=solveKnee(hipPt,ankle,L1,L2);pose.joints[side+'-foot'].position=ankle
   // Run arms are flexed, with larger opposed swing. Keep shoulder
   // attachment and arm lengths exact, not detached pixel translation.
   const shoulder=add(torso,rotX(sub(b['upper-arm'],torsoRest),lean))
   const shoulderPitch=(-24*yOffsets[phase]/2.45-3)*rad,elbowFlex=29*rad
   const elbow=add(shoulder,rotX(sub(b.forearm,b['upper-arm']),shoulderPitch))
   const hand=add(elbow,rotX(sub(b.hand,b.forearm),shoulderPitch+elbowFlex))
   for(const [k,p]of [['upper-arm',shoulder],['forearm',elbow],['hand',hand]])pose.joints[side+'-'+k].position=p
   const sole=add(rig.landmarks[side+'-sole'].position,[0,yOffsets[phase],lifts[phase]])
   pose.landmarks[side+'-sole'].position=sole
   groundContacts[side]={phase,planted:support[side],sole,world:add(sole,travel),footLength:dist(ankle,sole)}
  }
  for(const [id,l]of Object.entries(rig.landmarks))if(l.kind==='eye'||l.kind==='nose')pose.landmarks[id].position=add(l.position,headDelta)
  const views={}
  for(const [d,yaw]of Object.entries(rig.directionYaw)){
   const proj=projectRig(yaw,pose),nativeJoints=Object.fromEntries(Object.entries(proj.physicalJoints).map(([k,v])=>[k,v.screen.map(Math.round)]))
   const screenTravel=sub(projectPoint(travel,yaw,pose).screen,rig.anchor),projectedVelocity=sub(projectPoint(worldVelocity,yaw,pose).screen,rig.anchor)
   const contacts=Object.fromEntries(sides.map(s=>{const local=proj.landmarks[s+'-sole'].screen;return [s,{planted:support[s],local,world:add(local,screenTravel),native:local.map(Math.round),nativeWorld:add(local.map(Math.round),screenTravel)}]}))
   views[d]={...proj,nativeJoints,screenTravel,projectedVelocity,contacts}
  }
  frames.push({index:i,phase:phases[idx],timeMs:i*frameMs,rootTravel:travel,bobZ:z,rig:pose,support,groundContacts,views})
 }
 return {status:'native run candidate; 3 stance samples, 2 airborne suspension samples per cycle; native art review separate',frameCount,frameMs,durationMs:frameCount*frameMs,stepDistance,cycleDistance:stepDistance*2,worldVelocity,directionYaw:rig.directionYaw,frames:frames.slice(0,8),loopBoundary:frames[8]}
}
