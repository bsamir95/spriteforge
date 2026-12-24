import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../../core/index.js'
import {bitmap,blit,png,resize,bounds} from '../../../../core/raster.js'
import {art as baseArt} from '../../../character-stylized-walk-pro/art/artist-model.mjs'
import {canonical,projectRig,projectPoint} from '../../../character-dimensional-rig-pro/canonical-rig.mjs'
import {makeWalk} from '../../../character-dimensional-walk-pro/motion/walk-cycle.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64'),W=32
const source=read('../floor-pickup.spriteforge'),proof=JSON.parse(read('../proof.json'));assert.equal(sha(source),proof.projectHash)
const e=new Engine(':memory:'),call=(t,a={})=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId,...a}),get=id=>e.store.load(projectId).p.assets[id],hashImage=im=>sha(im.data),batch=s=>{for(let i=0;i<s.length;i+=100)go('workflow.batch',{steps:s.slice(i,i+100)})}
const sourceId=proof.assetId,base=get(sourceId),original=structuredClone(base),assetId=go('asset.duplicate',{assetId:sourceId,name:'Native two-handed carry / up-left'}).assetId,a=get(assetId),old=a.frames.length,roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),crateId=roles['Wooden floor crate']
const baseOriginal=Object.fromEntries(Object.entries(proof.sourceIds).map(([d,id])=>[d,structuredClone(get(id))]))
const rest=go('skeleton.inspect_pose',{assetId,index:0}),points=Object.fromEntries(rest.joints.map(j=>[j.boneId,[j.x,j.y]])),human=JSON.parse(read('../../../character-stylized-walk-pro/art/walk-art-proof.json')),aliases=human.records['up-left'].physicalAliases
const holder='near-hand',support='far-hand',holderChain='near-grip',supportChain='far-grip',nearFoot='near-plant',farFoot='far-plant'
const colors={o:'#493238',d:'#694936',b:'#896047',B:'#ae8154',L:'#d7af70',g:'#6f8053',G:'#9ca66a'}
const crateRows=['...oooo..','.ooLBBoo.','oLBBBBdoo','oBbbbBddo','oBGBGBddo','oBbbbBddo','oddddddoo','.ooooooo.']
function crateMap(y){const m=new Map;for(let v=0;v<crateRows.length;v++)for(let x=0;x<9;x++){const c=crateRows[v][x];if(c!=='.')m.set((y+v)*32+5+x,colors[c])}return m}
const mapImage=m=>{const im=bitmap(W,W);for(const [i,c] of m)im.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return im}
const setPixels=im=>new Set(Array.from({length:W*W},(_,i)=>i).filter(i=>im.data[i*4+3]))
function components(values){const s=new Set(values),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(let [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}out.push(n)}return out.sort((a,b)=>b-a)}
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-W,i+W].some(j=>b.has(j)&&Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W))<=1))
function stepsFor(layerId,index,m){const steps=[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}];for(let y=0;y<32;y++)for(let x=0;x<32;){const c=m.get(y*32+x);if(!c){x++;continue}let n=x+1;while(n<32&&m.get(y*32+n)===c)n++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}return steps}
const gait=makeWalk({stepDistance:4,frameMs:125,swingLift:1.35}),screenSpeed=projectPoint(gait.worldVelocity,225).screen.map((x,i)=>x-canonical.anchor[i])
assert.ok(Math.abs(screenSpeed[0]+8*Math.SQRT1_2)<1e-8&&Math.abs(screenSpeed[1]+4*Math.SQRT1_2)<1e-8)
const phases=[]
for(const [i,bob]of [0,1,1,0].entries()){
 const physical=structuredClone(canonical);physical.anchor=[16,28]
 phases.push({tag:'carry-idle',index:i,duration:180,bob,foot:{near:points['near-foot'],far:points['far-foot']},physical,travel:[0,0],support:{near:true,far:true},sole:{near:projectPoint(physical.landmarks['left-sole'].position,225,physical).screen,far:projectPoint(physical.landmarks['right-sole'].position,225,physical).screen}})
}
function carryPhase(f){
 const physical=structuredClone(f.rig);physical.anchor=[16,28]
 const view=projectRig(225,physical),bob=view.physicalJoints.hips.screen[1]-points.hips[1]+1
 return {tag:'carry-walk',index:f.index,phase:f.phase,duration:gait.frameMs,bob,foot:{near:view.physicalJoints['left-foot'].screen,far:view.physicalJoints['right-foot'].screen},physical,travel:projectPoint(f.rootTravel,225,physical).screen.map((x,i)=>x-physical.anchor[i]),support:{near:f.support.left,far:f.support.right},sole:{near:view.landmarks['left-sole'].screen,far:view.landmarks['right-sole'].screen}}
}
for(const f of gait.frames)phases.push(carryPhase(f))
function skinAt(j,p){const physical=structuredClone(p.physical),cos=Math.cos(Math.PI/6)
 for(const [alias,name]of Object.entries(aliases)){const v=j[alias],orig=physical.joints[name].position,X=orig[0];const yaw=225*Math.PI/180,C=Math.cos(yaw),S=Math.sin(yaw),Y=(v.x-16-X*C)/S,D=Y*C-X*S;physical.joints[name].position=[X,Y,(28+D*.5-v.y)/cos]}
 return baseArt('up-left',physical)
}
function soleView(s,side,marker,owner,travel){const nearRole=side==='near'?'Near boot':'Far boot',native=marker.map(Math.round),i=native[1]*32+native[0],actual=owner.get(i),visible=actual===roles[nearRole];return {native,expectedRole:nearRole,actualRole:Object.keys(roles).find(n=>roles[n]===actual)??null,visible,nativeWorld:visible?native.map((v,i)=>v+travel[i]):null,continuousWorld:marker.map((v,i)=>v+travel[i])}}
try{
 for(const [i,p]of phases.entries()){
  const f=old+i;go('timeline.frame',{assetId,index:f-1,action:'insert'});go('timeline.frame',{assetId,index:f,action:'update',tag:p.tag,duration:p.duration})
  for(const bone of a.skeleton.bones)go('skeleton.pose',{assetId,index:f,boneId:bone.id,x:bone.id==='torso'?-1:0,y:bone.id==='hips'?p.bob:0,degrees:0})
  go('skeleton.target',{assetId,index:f,chainId:nearFoot,target:p.foot.near});go('skeleton.target',{assetId,index:f,chainId:farFoot,target:p.foot.far})
  const footPose=go('skeleton.inspect_pose',{assetId,index:f}).joints
  for(const side of ['near','far'])go('skeleton.pose',{assetId,index:f,boneId:side+'-foot',degrees:-footPose.find(j=>j.boneId===side+'-shin').angle})
  // The crate follows the loaded torso's discrete native height; both hands
  // must solve a real two-hand grip every frame, never ordinary arm pendulum.
  const crateY=Math.round(11+p.bob),grip=[10,crateY+5]
  p.crateY=crateY
  go('skeleton.target',{assetId,index:f,chainId:holderChain,target:grip})
  const elbow=go('skeleton.inspect_pose',{assetId,index:f}).joints.find(j=>j.boneId==='near-forearm')
  go('skeleton.pose',{assetId,index:f,boneId:holder,degrees:-elbow.angle})
  go('skeleton.target',{assetId,index:f,chainId:supportChain,target:{boneId:holder,offset:[3,-4],align:true}})
  const pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j]));assert.ok(pose.contacts.every(c=>c.error<1e-8),JSON.stringify({i,contacts:pose.contacts}))
  const s=skinAt(j,p);assert.equal(s.outside.length,0)
  const order=['Far upper arm','Far forearm','Far hand','Wooden floor crate',...s.order.filter(n=>!['Far upper arm','Far forearm','Far hand'].includes(n))],steps=[]
  for(const l of a.layers){if(l.id!==crateId)steps.push(...stepsFor(l.id,f,s.layers[l.name]))}
  steps.push({tool:'timeline.keyframe',args:{assetId,layerId:crateId,index:f,opacity:1}},...stepsFor(crateId,f,crateMap(crateY)))
  for(let k=1;k<order.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index:f,layerId:roles[order[k]],referenceId:roles[order[k-1]],position:'front'}})
  batch(steps);console.log('POSE',i,p.tag,p.index,pose.contacts.map(c=>c.error))
 }
 for(const tag of ['carry-idle','carry-walk'])go('timeline.clip',{assetId,tag,direction:'up-left',loop:true,order:phases.flatMap((p,i)=>p.tag===tag?[old+i]:[])})
 const final=get(assetId),records=[],board=bitmap(8*32,64);for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
 assert.deepEqual(final.skeleton,base.skeleton)
 for(let i=0;i<old;i++)assert.deepEqual(e.store.render(final,i).data,e.store.render(base,i).data)
 let maxLengthDrift=0,maxContactError=0
 const pairs=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']]
 for(const [i,p]of phases.entries()){
  const f=old+i,pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j])),im=e.store.render(final,f),crate=e.store.render(final,f,crateId),b=bounds(im),order=final.frames[f].layerOrder??final.layers.map(l=>l.id),owner=new Map
  assert.deepEqual(crate.data,mapImage(crateMap(p.crateY)).data)
  maxContactError=Math.max(maxContactError,...pose.contacts.map(c=>c.error));assert.ok(pose.contacts.every(c=>c.error<1e-8))
  for(const[u,v]of pairs){const actual=Math.hypot(j[u].x-j[v].x,j[u].y-j[v].y),restLength=Math.hypot(points[u][0]-points[v][0],points[u][1]-points[v][1]),err=Math.abs(actual-restLength);maxLengthDrift=Math.max(maxLengthDrift,err);assert.ok(err<1e-8)}
  for(const l of order)for(const k of setPixels(e.store.render(final,f,l)))owner.set(k,l)
  const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([i])=>i)),left=touch(mine(crateId),mine(roles['Near hand'])),right=touch(mine(crateId),mine(roles['Far hand']))
  const isolatedNear=touch(setPixels(crate),setPixels(e.store.render(final,f,roles['Near hand']))),isolatedFar=touch(setPixels(crate),setPixels(e.store.render(final,f,roles['Far hand'])));assert.ok(isolatedNear&&isolatedFar&&left,JSON.stringify({i,left,right,isolatedNear,isolatedFar}))
  const comp=components(setPixels(im));assert.equal(comp.length,1);assert.ok(b.x>=1&&b.y>=1&&b.x+b.w<=32&&b.y+b.h<=32)
  const sole={near:soleView(null,'near',p.sole.near,owner,p.travel),far:soleView(null,'far',p.sole.far,owner,p.travel)}
  // Both physical boot shapes must remain visible. Native markers which
  // cannot be seen are unknown and must not be considered zero drift.
  const visibleBoot={near:mine(roles['Near boot']).size,far:mine(roles['Far boot']).size};assert.ok(visibleBoot.near>0&&visibleBoot.far>0)
  records.push({frame:f,index:p.index,phase:p.phase??null,tag:p.tag,duration:p.duration,hash:hashImage(im),bounds:b,components:comp,crateY:p.crateY,visibleGrips:{left,right},isolatedGrips:{near:isolatedNear,far:isolatedFar},sole,support:p.support,travel:p.travel,visibleBoot,contacts:pose.contacts,solved:j})
  put(p.tag+'-'+p.index+'.png',png(im));blit(board,im,p.index*32,p.tag==='carry-idle'?0:32)
 }
 const walk=records.filter(r=>r.tag==='carry-walk'),contact={}
 for(const [side,start,end]of [['near',0,4],['far',4,8]]){
  const rows=walk.filter(r=>r.index>=start&&r.index<=end),samples=rows.map(r=>({index:r.index,...r.sole[side]}))
  if(end===8){const loop=carryPhase(gait.loopBoundary),r=walk[0],s=r.sole[side],native=loop.sole[side].map(Math.round);assert.deepEqual(s.native,native);samples.push({index:8,...s,continuousWorld:loop.sole[side].map((v,i)=>v+loop.travel[i]),nativeWorld:s.visible?native.map((v,i)=>v+loop.travel[i]):null})}
  const known=samples.filter(r=>r.visible),base=known[0]?.nativeWorld,continuous=samples[0].continuousWorld
  const drift=known.length>=2?Math.max(...known.map(r=>Math.hypot(r.nativeWorld[0]-base[0],r.nativeWorld[1]-base[1]))):null
  const physicalDrift=Math.max(...samples.map(r=>Math.hypot(r.continuousWorld[0]-continuous[0],r.continuousWorld[1]-continuous[1])))
  assert.ok(physicalDrift<1e-8);contact[side]={samples,known:known.length,unknown:samples.length-known.length,maxVisibleRasterDrift:drift,continuousGroundDrift:physicalDrift}
 }
 const result=data(go('project.export_file'));put('carry.spriteforge',result)
 const reopen=call('project.import_file',{data:result.toString('base64')}).id,again=e.store.load(reopen).p.assets[assetId]
 for(const r of records)assert.equal(hashImage(e.store.render(again,r.frame)),r.hash)
 assert.deepEqual(get(sourceId),original);for(const [d,id]of Object.entries(proof.sourceIds))assert.deepEqual(get(id),baseOriginal[d])
 put('carry-1x.png',png(board));put('carry-4x.png',png(resize(board,board.w*4,board.h*4)))
 put('carry-godot.zip',data(go('export.engine',{ids:[assetId],engine:'godot'})))
 for(const tag of ['carry-idle','carry-walk'])put(tag+'-sheet.zip',data(go('export.asset',{assetId,tag,format:'sheet',columns:8})))
 put('proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(result),assetId,sourceId,originalPickupExact:true,oldFramesExact:old,portableReopenExact:true,restRigExact:true,maxLengthDrift,maxContactError,screenSpeed,physicalWorldSpeed:gait.worldVelocity[1],frameMs:gait.frameMs,cycleDistance:gait.cycleDistance,contact,scope:'Rear-left diagonal loaded carry idle and slower 8-phase walk. All four actual 2D IK chains preserve native rest lengths. World ground markers real physical trajectory; visible exact raster marker drift/occlusion reported separately. No gameplay physics.',records},null,2))
 console.log('COMPLETE',assetId,sha(result), JSON.stringify(contact))
}finally{e.store.db.close()}
