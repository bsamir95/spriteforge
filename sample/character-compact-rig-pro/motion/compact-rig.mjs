// Independent 16px anatomical design. Dimensions declared directly in native
// physical units, never derived by reducing a 32 or larger raster/profile.
import {directionYaw} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
const c=Math.cos(Math.PI/6),anchor=[8,13]
const z=screenY=>(anchor[1]-screenY)/c
const joints={
 root:{parentId:null,position:[0,0,0]},
 hips:{parentId:'root',position:[0,0,z(9.0)]},
 torso:{parentId:'hips',position:[0,0,z(7.0)]},
 head:{parentId:'torso',position:[0,0,z(3.7)]}
}
for(const [side,s]of [['left',1],['right',-1]])for(const [bone,parent,position]of [
 ['thigh','hips',[s*1.45,0,z(9.0)]],['shin',side+'-thigh',[s*1.55,.15,z(10.55)]],['foot',side+'-shin',[s*1.55,.15,z(12.0)]],
 ['upper-arm','torso',[s*2.75,0,z(6.9)]],['forearm',side+'-upper-arm',[s*3.15,.08,z(8.3)]],['hand',side+'-forearm',[s*3.2,.22,z(9.7)]]]){
 joints[side+'-'+bone]={parentId:parent,position}
}
const landmarks={
 'left-eye':{position:[1.15,1.82,z(4.0)],normal:[.55,.84,0],kind:'eye'},
 'right-eye':{position:[-1.15,1.82,z(4.0)],normal:[-.55,.84,0],kind:'eye'},
 nose:{position:[0,2.45,z(4.85)],normal:[0,1,0],kind:'nose'},
 'left-sole':{position:[1.55,.15,0],kind:'sole'},
 'right-sole':{position:[-1.55,.15,0],kind:'sole'}
}
export const compact={version:1,profileId:'compact-1x1-physical',canvas:[16,16],tileUnits:[1,1],nativeTileSize:16,anchor,elevationDegrees:30,pixelsPerUnit:1,
 axes:{x:'anatomical-left',y:'forward',z:'up'},directionYaw,joints,landmarks,
 dimensions:{headCenterNativeY:3.7,hipNativeY:9,ankleNativeY:12,projectedNeutralLegLength:3,shoulderWidth:5.5,footSpread:3.1},
 projection:'X=x*cos(yaw)+y*sin(yaw); D=y*cos(yaw)-x*sin(yaw); U=8+X; V=13+D*sin(elev)-z*cos(elev); cameraDepth=D*cos(elev)+z*sin(elev)',
 faceVisibility:'One canonical forward face; eye-visible 2/2/1/0 by yaw where native marker separability permits. Landmark hints do not replace artist occlusion.',
 depthConvention:'Larger cameraDepth nearer; physical identities persist, near/far aliases can change. Ties are not evidence of occlusion.'}
