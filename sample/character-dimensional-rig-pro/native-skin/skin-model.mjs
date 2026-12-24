// Native anatomical skin proof for a single canonical physical 3D rig.
// Independently projects solid volumes into each 32x32 cell, then emits
// discrete hand-editable native pixel maps. No reference pixels, no scale
// conversion, no random color shifts, no independently authored face drift.
import {canonical,projectPoint,projectRig,directionYaw} from '../canonical-rig.mjs'
const rad=Math.PI/180,eps=1e-7
export const palette={
 outline:'#40363a',eye:'#392a3d',nose:'#d28c61',
 head:['#b87a63','#e1ae7c','#f5c78b'],hair:['#493238','#694936','#a8754c'],neck:['#865d50','#b87a63','#e1ae7c'],
 torso:['#345a58','#56846b','#87ac7d'],
 upper:['#7a4a49','#b96b5a','#e29a72'],fore:['#865d50','#b87a63','#e1ae7c'],hand:['#a36a54','#e1ae7c','#f5c78b'],
 thigh:['#39445b','#535e75','#75829b'],shin:['#40566a','#607c94','#8ca4b2'],boot:['#4e3c39','#79553e','#ae8154']
}
const rig=canonical,pt=id=>rig.joints[id].position,add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,t)=>a.map(x=>x*t),dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0),lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),norm=a=>Math.hypot(...a)
const h=pt('head'),hips=pt('hips'),torso=pt('torso')
const ellipsoid=(center,radii)=>p=>Math.hypot(...p.map((x,i)=>(x-center[i])/radii[i]))-1
// Rounded tapered limb, same physical length and widths in every yaw.
function tapered(start,end,r1,r2){const v=sub(end,start),n=dot(v,v);return p=>{const t=Math.max(0,Math.min(1,dot(sub(p,start),v)/n)),c=lerp(start,end,t),r=r1+(r2-r1)*t;return norm(sub(p,c))/r-1}}
// Rounded projected torso broad shoulders / narrower hips, explicit real
// 3D cross sections (z, half-width x, half-depth y).
const torsoSections=[[hips[2]-.75,2.1,1.7],[hips[2]-.3,3.7,3.1],[hips[2]+1.2,4.4,3.6],[hips[2]+3.1,4.8,3.8],[torso[2]-1.3,5.45,4.05],[torso[2]+.4,5.05,3.8],[torso[2]+1.25,2.3,1.8],[torso[2]+1.5,.15,.15]]
function torsoField([x,y,z]){if(z<torsoSections[0][0]||z>torsoSections.at(-1)[0])return 1+Math.abs(z-torso[2]);let i=0;while(i<torsoSections.length-2&&z>torsoSections[i+1][0])i++;const a=torsoSections[i],b=torsoSections[i+1],t=(z-a[0])/(b[0]-a[0]);const W=a[1]+(b[1]-a[1])*t,D=a[2]+(b[2]-a[2])*t;return Math.hypot(x/W,y/D)-1}
// Rounded box boot with sole physically at z=0. The outer toe and heel
// are constrained to native volume; profile may touch the last raster row.
function bootField([x,y,z],ankle){const c=[ankle[0],ankle[1]+.65,1.45],r=[1.75,2.10,1.45],q=[x-c[0],y-c[1],z-c[2]].map((v,i)=>Math.abs(v)/r[i]);return (q[0]**4+q[1]**4+q[2]**4)**.25-1}
function model(projected,physical=canonical){
 const shapes=[],posePoint=id=>physical.joints[id].position
 const push=(name,field,center,material,physical)=>shapes.push({name,field,center,material,physical})
 for(const alias of ['Far','Near']){
  const side=projected.limbs[alias.toLowerCase()]
  const hip=posePoint(side+'-thigh'),knee=posePoint(side+'-shin'),ankle=posePoint(side+'-foot'),shoulder=posePoint(side+'-upper-arm'),elbow=posePoint(side+'-forearm'),hand=posePoint(side+'-hand')
  const wrist=lerp(elbow,hand,.80)
  push(alias+' thigh',tapered(hip,knee,2.2,1.8),lerp(hip,knee,.5),'thigh',side)
  push(alias+' shin',tapered(knee,ankle,1.8,1.4),lerp(knee,ankle,.5),'shin',side)
  push(alias+' boot',p=>bootField(p,ankle),[ankle[0],ankle[1]+.65,1.45],'boot',side)
  push(alias+' upper arm',tapered(shoulder,elbow,1.85,1.50),lerp(shoulder,elbow,.5),'upper',side)
  push(alias+' forearm',tapered(elbow,wrist,1.50,1.15),lerp(elbow,wrist,.5),'fore',side)
  push(alias+' hand',ellipsoid(hand,[1.48,1.30,1.72]),hand,'hand',side)
 }
 push('Torso',torsoField,lerp(torso,hips,.5),'torso',null)
 push('Neck',tapered([0,0,torso[2]+.5],[0,0,h[2]-3.4],1.5,1.5),[0,0,h[2]-4.2],'neck',null)
 push('Head',ellipsoid(h,[4.85,4.25,4.40]),h,'head',null)
 return shapes
}
function inverse(x,y,zDepth,yaw){
 const t=yaw*rad,e=rig.elevationDegrees*rad,U=x-rig.anchor[0],V=y-rig.anchor[1],D=V*Math.sin(e)+zDepth*Math.cos(e),z=-V*Math.cos(e)+zDepth*Math.sin(e)
 return [U*Math.cos(t)-D*Math.sin(t),U*Math.sin(t)+D*Math.cos(t),z]
}
function shade(shape,point,yaw){
 const d=.065,vert=shape.field
 const n=point.map((x,i)=>{const a=[...point],b=[...point];a[i]+=d;b[i]-=d;return vert(a)-vert(b)})
 const l=norm(n)||1,t=yaw*rad
 const X=n[0]*Math.cos(t)+n[1]*Math.sin(t),D=n[1]*Math.cos(t)-n[0]*Math.sin(t)
 const value=(X*-.46+D*.35+n[2]*.82)/l
 return value>.55?2:value>-.04?1:0
}
const hairOn=p=>p[2]>h[2]+1.25||(p[1]<-1.15&&p[2]>h[2]-2.4)||(Math.abs(p[0])>3.7&&p[1]<-.1&&p[2]>h[2]-1.6)
const earOn=p=>Math.abs(p[0])>4.05&&Math.abs(p[1])<1.15&&p[2]>h[2]-1.9&&p[2]<h[2]+.35
function rayHit(shape,x,y,yaw){
 const center=projectPoint(shape.center,yaw).cameraDepth
 // Only local ray interval around the solid; no near/far model resize.
 for(let w=center+9.5;w>=center-9.5;w-=.20){
  const p=inverse(x,y,w,yaw)
  if(shape.field(p)<=0)return {depth:w,point:p}
 }
 return null
}
function componentSizes(owners){
 const cells=new Set(owners.keys()),sizes=[]
 while(cells.size){const first=cells.values().next().value,q=[first];cells.delete(first);let n=0;while(q.length){const i=q.pop(),x=i%32,y=Math.floor(i/32);n++;for(const [u,v]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(u>=0&&v>=0&&u<32&&v<32&&cells.delete(v*32+u))q.push(v*32+u)}sizes.push(n)}return sizes.sort((a,b)=>b-a)
}
export function skin(direction,physical=canonical){
 const yaw=directionYaw[direction],p=projectRig(yaw,physical),shapes=model(p,physical),pixels={},depths={},rawCounts={},outside=[]
 for(const shape of shapes){pixels[shape.name]=new Map;depths[shape.name]=new Map}
 pixels.Hair=new Map;depths.Hair=new Map
 for(const shape of shapes){
  for(let y=-1;y<33;y++)for(let x=-1;x<33;x++){
   const hit=rayHit(shape,x,y,yaw);if(!hit)continue
   if(x<0||x>=32||y<0||y>=32){outside.push({part:shape.name,x,y});continue}
   const i=y*32+x,level=shade(shape,hit.point,yaw)
   let color=palette[shape.material][level]
   if(shape.name==='Head'&&earOn(hit.point))color=palette.head[Math.max(0,level-1)]
   pixels[shape.name].set(i,color);depths[shape.name].set(i,hit.depth)
   if(shape.name==='Head'&&hairOn(hit.point)){
    pixels.Hair.set(i,palette.hair[level]);depths.Hair.set(i,hit.depth+.0001)
   }
  }
 }
 const marker={}
 for(const [name,l] of Object.entries(p.landmarks)){
  if(!l.visible||l.normalDot===null)continue
  const [x,y]=l.screen.map(Math.round),i=y*32+x
  if(!pixels.Head.has(i)){// A nose tip may extend beyond the smooth head.
   if(name!=='nose')throw new Error(direction+' eye outside head '+name+' '+x+','+y)
   pixels.Head.set(i,palette.nose);depths.Head.set(i,l.cameraDepth)
  }
  pixels.Hair.delete(i);depths.Hair.delete(i)
  pixels.Head.set(i,name==='nose'?palette.nose:palette.eye)
  marker[name]={native:[x,y],color:pixels.Head.get(i),landmark:l.screen,physical:name}
 }
 for(const [name,m]of Object.entries(pixels))rawCounts[name]=m.size
 // A neutral layer stack is a painter approximation; use mean camera depth
 // for editable layer order, then remove ONLY conflicting overdraw pixels
 // which would wrongly cover the true nearer surface in this 2D stack.
 // Earlier hidden pixels remain as native editable art. This is neutral-fit,
 // not a promise that rotated clip cels retain exact 3D occlusion automatically.
 const order=shapes.slice().sort((a,b)=>projectPoint(a.center,yaw).cameraDepth-projectPoint(b.center,yaw).cameraDepth||a.name.localeCompare(b.name)).map(s=>s.name)
 order.splice(order.indexOf('Head')+1,0,'Hair')
 const owner=new Map,nearest=new Map()
 for(const name of order)for(const [i,depth]of depths[name])if(!nearest.has(i)||depth>=nearest.get(i)-eps){nearest.set(i,depth);owner.set(i,name)}
 const rank=new Map(order.map((n,i)=>[n,i])),trimmed={}
 for(const name of order){
  let n=0
  for(const i of pixels[name].keys())if(rank.get(name)>rank.get(owner.get(i))){pixels[name].delete(i);n++}
  trimmed[name]=n
 }
 // Dark outline of the final projected silhouette only (not black seams
 // around every isolated limb); maintain explicit landmark eye/nose colors.
 const markers=new Set(Object.values(marker).map(x=>x.native[1]*32+x.native[0]))
 for(const [i,name]of owner){if(markers.has(i))continue;const x=i%32,y=Math.floor(i/32);const exterior=[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([u,v])=>u<0||v<0||u>=32||v>=32||!owner.has(v*32+u));if(exterior){const material=name==='Hair'?'hair':shapes.find(s=>s.name===name).material;const lower=!owner.has((y+1)*32+x)||y===31||x===31||!owner.has(y*32+x+1);pixels[name].set(i,lower?palette.outline:palette[material][0])}}
 const comp=new Map
 for(const name of order)for(const [i,c]of pixels[name])comp.set(i,{name,c})
 for(const [i,role]of owner)if(comp.get(i)?.name!==role)throw new Error('depth ownership mismatch '+direction+' '+i)
 const visibleCounts=Object.fromEntries(order.map(n=>[n,[...owner.values()].filter(x=>x===n).length]))
 const visibleEyePixels=[...comp].filter(([i,o])=>o.c===palette.eye).map(([i])=>[i%32,Math.floor(i/32)])
 const expectedEyePixels=Object.entries(marker).filter(([k])=>k.endsWith('eye')).map(([,m])=>m.native)
 const eyeKey=xy=>xy.join(',')
 if(visibleEyePixels.map(eyeKey).sort().join('|')!==expectedEyePixels.map(eyeKey).sort().join('|'))throw new Error('eye hidden by another body part '+direction)
 const connected=componentSizes(owner)
 const nativeJoints=Object.fromEntries(Object.entries(p.joints).map(([key,v])=>[key,Array.isArray(v)?v.map(Math.round):Object.fromEntries(Object.entries(v).map(([k,v])=>[k,v.map(Math.round)]))]))
 return {layers:pixels,order,owner,composite:comp,joints:nativeJoints,continuousJoints:p.joints,eyeMarkers:marker,rawCounts,trimmed,visibleCounts,connected,outside,physicalAliases:p.aliases,limbs:p.limbs}
}
