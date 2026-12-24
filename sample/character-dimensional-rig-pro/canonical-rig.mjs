import assert from 'node:assert/strict'
// Canonical anatomical coordinate contract: +x = character's own left,
// +y = forward, +z = up. Lengths are invariant native-pixel equivalents.
// Orthographic screen coordinates are continuous coordinates, not raster
// indices. Quantization is explicitly a final native marker operation.
export const directionYaw={'down':0,'down-right':45,right:90,'up-right':135,up:180,'up-left':225,left:270,'down-left':315}
const c=Math.cos(Math.PI/6)
function z(screenY){return (29-screenY)/c}
const joints={root:{parentId:null,position:[0,0,0]},hips:{parentId:'root',position:[0,0,z(20)]},torso:{parentId:'hips',position:[0,0,z(13)]},head:{parentId:'torso',position:[0,0,z(7)]}}
for(const [name,s] of [['left',1],['right',-1]])for(const [bone,parent,position] of [
 ['thigh','hips',[s*3,0,z(20)]],['shin',name+'-thigh',[s*3.45,.3,z(24)]],['foot',name+'-shin',[s*3.45,.35,z(27)]],
 ['upper-arm','torso',[s*5.5,0,z(14)]],['forearm',name+'-upper-arm',[s*6.6,.15,z(17.5)]],['hand',name+'-forearm',[s*6.8,.5,z(22)]]])
 joints[name+'-'+bone]={parentId:parent,position}
const landmarks={
 'left-eye':{position:[1.75,3.1,z(7.5)],normal:[.55,.84,0],kind:'eye'},
 'right-eye':{position:[-1.75,3.1,z(7.5)],normal:[-.55,.84,0],kind:'eye'},
 nose:{position:[0,3.8,z(8.5)],normal:[0,1,0],kind:'nose'},
 'left-sole':{position:[3.45,.35,0],kind:'sole'},
 'right-sole':{position:[-3.45,.35,0],kind:'sole'}
}
export const canonical={version:1,canvas:[32,32],anchor:[16,29],tileUnits:[2,2],nativeTileSize:16,elevationDegrees:30,pixelsPerUnit:1,
 axes:{x:'anatomical-left',y:'forward',z:'up'},directionYaw,joints,landmarks,
 projection:'X=x*cos(yaw)+y*sin(yaw); D=y*cos(yaw)-x*sin(yaw); U=16+X; V=29+D*sin(elev)-z*cos(elev); cameraDepth=D*cos(elev)+z*sin(elev)',
 faceVisibility:'Eye visible when facing hemisphere incl tangency and outward normal depth > 0.05; nose front or profile tangent only. Geometric landmark hint, not art self-occlusion.',
 depthConvention:'Larger cameraDepth nearer; limb aliases derived at each yaw. Ties at down/up mean physical sides equal depth, use deterministic alias tie-break without claiming occlusion.'}
const rad=Math.PI/180, eps=1e-8
export function projectPoint(p,yaw,rig=canonical){
 assert.ok(p.length===3&&p.every(Number.isFinite)&&Number.isFinite(yaw))
 const t=yaw*rad,e=rig.elevationDegrees*rad,[x,y,z]=p,cos=Math.cos(t),sin=Math.sin(t),X=x*cos+y*sin,D=y*cos-x*sin
 return {screen:[rig.anchor[0]+X*rig.pixelsPerUnit,rig.anchor[1]+(D*Math.sin(e)-z*Math.cos(e))*rig.pixelsPerUnit],cameraDepth:D*Math.cos(e)+z*Math.sin(e),rotated:[X,D,z]}
}
export function projectRig(yaw,rig=canonical){
 const projected=Object.fromEntries(Object.entries(rig.joints).map(([k,v])=>[k,projectPoint(v.position,yaw,rig)]))
 const d=projected['left-thigh'].cameraDepth-projected['right-thigh'].cameraDepth
 // At exact axial tie neither side is nearer. Stable anatomical-left
 // is used only as an existing API alias; physical joint IDs do not change.
 const near=d>eps?'left':d< -eps?'right':'left'
 const far=near==='left'?'right':'left'
 const aliases={root:'root',hips:'hips',torso:'torso',head:'head'}
 for(const [alias,side]of [['near',near],['far',far]])for(const suffix of ['thigh','shin','foot','upper-arm','forearm','hand'])aliases[alias+'-'+suffix]=side+'-'+suffix
 const limbs={far,near,tied:Math.abs(d)<=eps,sort:['left','right'].sort((a,b)=>projected[a+'-thigh'].cameraDepth-projected[b+'-thigh'].cameraDepth||a.localeCompare(b))}
 const landmarks=Object.fromEntries(Object.entries(rig.landmarks).map(([name,l])=>{
  const point=projectPoint(l.position,yaw,rig);let visible=true,normalDot=null
  if(l.normal){const [x,y,z]=l.normal,radYaw=yaw*rad,e=rig.elevationDegrees*rad;normalDot=((y*Math.cos(radYaw)-x*Math.sin(radYaw))*Math.cos(e)+z*Math.sin(e))/Math.hypot(...l.normal);visible=Math.cos(radYaw)>=-eps&&(l.kind==='nose'?normalDot>=-eps:normalDot>.05)}
  return [name,{...point,visible,normalDot}]
 }))
 const viewJoints={root:projected.root.screen,hips:projected.hips.screen,torso:projected.torso.screen,head:projected.head.screen}
 for(const [alias,side]of [['near',near],['far',far]])viewJoints[alias]=Object.fromEntries([['hip','thigh'],['knee','shin'],['ankle','foot'],['shoulder','upper-arm'],['elbow','forearm'],['hand','hand']].map(([k,s])=>[k,projected[side+'-'+s].screen]))
 return {yawDegrees:yaw,physicalJoints:projected,aliases,limbs,landmarks,joints:viewJoints,depthOrder:Object.keys(projected).sort((a,b)=>projected[a].cameraDepth-projected[b].cameraDepth||a.localeCompare(b))}
}

// Single physical left elbow flexion demonstration only. Rotate the hand
// around the unchanged elbow in the local sagittal plane; no left/right swap.
export function leftElbowFlex(rig=canonical,degrees=45){
 assert.ok(Number.isFinite(degrees)&&degrees>=0&&degrees<=120)
 const moved=structuredClone(rig), E=rig.joints['left-forearm'].position, H=rig.joints['left-hand'].position
 const [dx,dy,dz]=H.map((x,i)=>x-E[i]), t=degrees*rad
 moved.joints['left-hand'].position=[E[0]+dx,E[1]+dy*Math.cos(t)-dz*Math.sin(t),E[2]+dy*Math.sin(t)+dz*Math.cos(t)]
 return moved
}
