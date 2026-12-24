import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,resize,decode,bounds} from '../../../core/raster.js'
import {art as baseArt} from '../../character-stylized-walk-pro/art/artist-model.mjs'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
const here=new URL('./',import.meta.url),src=new URL('../../character-stylized-walk-pro/art/',here),read=(n,d=here)=>fs.readFileSync(new URL(n,d)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64'),W=32
const source=read('styled-walk.spriteforge',src),proof=JSON.parse(read('walk-art-proof.json',src));assert.equal(sha(source),proof.projectHash)
const e=new Engine(':memory:'),call=(t,a={})=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId,...a}),get=id=>e.store.load(projectId).p.assets[id],hashImage=im=>sha(im.data),sourceIds=proof.group,batch=s=>{for(let i=0;i<s.length;i+=100)go('workflow.batch',{steps:s.slice(i,i+100)})}
const originals=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))])),sourceId=sourceIds.left,assetId=go('asset.duplicate',{assetId:sourceId,name:'Native garden spade / left'}).assetId
const a=get(assetId),old=a.frames.length,roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rest=go('skeleton.inspect_pose',{assetId,index:0}),points=Object.fromEntries(rest.joints.map(j=>[j.boneId,[j.x,j.y]])),aliases=proof.records.left.physicalAliases
const holder='near-hand',support='far-hand',holderChain='near-grip',supportChain='far-grip',nearFoot='near-plant',farFoot='far-plant'
assert.equal(aliases[holder],'left-hand');assert.equal(aliases[support],'right-hand')
const mapImage=m=>{const im=bitmap(W,W);for(const [i,c] of m)im.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return im}
const setPixels=im=>new Set(Array.from({length:W*W},(_,i)=>i).filter(i=>im.data[i*4+3]))
function components(values){const s=new Set(values),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(let [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}out.push(n)}return out.sort((a,b)=>b-a)}
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-W,i+W].some(j=>b.has(j)&&Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W))<=1))
function stepsFor(layerId,index,m){const steps=[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}];for(let y=0;y<32;y++)for(let x=0;x<32;){const c=m.get(y*32+x);if(!c){x++;continue}let n=x+1;while(n<32&&m.get(y*32+n)===c)n++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}return steps}

// Original native hand-spade geometry. Its shaft/grip positions are rigid local
// coordinates for all poses. Angle changes rasterize new native cells, never
// scale a composite sprite or interpolate smooth pixels.
// Independently solved LEFT native profile using physical left hand as near.
// New tool raster, left-side authoring and light-facing surface clusters;
// no image flip of the right composite.
const phases=[
 {name:'ready',hip:0,back:0,lean:-2,headX:1,flex:0,headFlex:0,origin:[11,12],angle:110,duration:150},
 {name:'anticipation',hip:0,back:0,lean:-2,headX:1,flex:0,headFlex:0,origin:[12,11.3],angle:122,duration:150},
 {name:'drive',hip:1,back:0,lean:-2,headX:1,flex:1,headFlex:1,origin:[10.9,12.5],angle:110,duration:90},
 {name:'ground-contact',hip:3,back:2,lean:-4,headX:2,flex:2,headFlex:1,origin:[10.2,14],angle:115,duration:170,event:'dig_ground',impact:true},
 {name:'scoop-lift',hip:2,back:1,lean:-4,headX:2,flex:1,headFlex:1,origin:[10.3,12.2],angle:114,duration:120},
 {name:'recover',hip:1,back:0,lean:-2,headX:1,flex:0,headFlex:0,origin:[11,11.8],angle:110,duration:140},
 {name:'ready',hip:0,back:0,lean:-2,headX:1,flex:0,headFlex:0,origin:[11,12],angle:110,duration:180}
]
const wood={shaft:'#b58e56',highlight:'#e7c589',edge:'#493238'},steel={edge:'#444352',body:'#929ba0',highlight:'#d1d7d2',shadow:'#606c75'}
const local=(p,u,v=0)=>{const t=p.angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t);return [p.origin[0]+c*u-s*v,p.origin[1]+s*u+c*v]}
function toolMap(p){
 const m=new Map,blade=new Set,shaft=new Set,edge=[],outside=[]
 const t=p.angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t)
 for(let y=-3;y<35;y++)for(let x=-3;x<35;x++){
  const dx=x-p.origin[0],dy=y-p.origin[1],u=dx*c+dy*s,v=-dx*s+dy*c
  let color,role
  // Thick short D-handle, wooden stem, blunt broad native spade.
  if(u>=-.8&&u<=1.55&&Math.abs(v)<=1.5){role='shaft';color=Math.abs(v)>.7||u<0?wood.edge:wood.highlight}
  else if(u>=1.25&&u<=12.3&&Math.abs(v)<=1.0){role='shaft';color=v>.15?wood.highlight:wood.shaft}
  if(u>=11.5&&u<=17.5&&Math.abs(v)<=((u<12.5)?1.4:u>16.5?1.65:2.3)){
   role='blade';color=Math.abs(v)>1.25||u>17?steel.edge:v>.2?steel.highlight:u<12.4?steel.shadow:steel.body
  }
  if(!color)continue
  if(x<0||x>=32||y<0||y>=32){outside.push([x,y,role]);continue}
  const k=y*32+x;m.set(k,color);(role==='blade'?blade:shaft).add(k)
 }
 return {m,blade,shaft,outside,grips:{near:local(p,9.5),far:local(p,2)},tip:local(p,17.5)}
}
function soilMap(p,tool){
 const m=new Map;if(!p.impact)return m;
 // A separate togglable one-frame soil-contact cue, not burned into the tool.
 // Surface y=30 at the authored left-front ground position.
 const x=Math.round(tool.tip[0]),y=30;
 for(const [dx,dy,c]of [[-2,0,'#694936'],[-1,0,'#896047'],[0,0,'#ae8154'],[1,0,'#896047'],[2,0,'#694936'],[-1,1,'#694936'],[0,1,'#896047'],[1,1,'#694936']]){
  const xx=x+dx,yy=y+dy;assert.ok(xx>=0&&xx<32&&yy>=0&&yy<32);m.set(yy*32+xx,c)
 }
 return m
}
function skinAt(j,p){
 const physical=structuredClone(canonical);physical.anchor=[16,28]
 const cos=Math.cos(Math.PI/6)
 for(const [alias,name] of Object.entries(aliases)){
  const v=j[alias],orig=physical.joints[name].position,X=orig[0]
  physical.joints[name].position=[X,16-v.x,(28+X*.5-v.y)/cos]
 }
 const s=baseArt('left',physical),m=s.layers.Torso
 // A closed upper glove-like palm around the native shaft. The narrow
 // silhouette and dark right-facing (face-side) edge distinguish this hand
 // from the facial landmarks when lifting/striking. Body rig stays fixed.
 const gp=j['far-hand'],gx=Math.round(gp.x)-1,gy=Math.round(gp.y)-1,grip=new Map
 const gripRows=['.r.','osd','.oo'],gripColors={r:'#b87a63',s:'#e1ae7c',o:'#342a32',d:'#493238'}
 for(const [dy,row]of gripRows.entries())for(const [dx,k]of [...row].entries())if(k!=='.')grip.set((gy+dy)*32+gx+dx,gripColors[k])
 s.layers['Far hand']=grip
 // A forward pitch shortens the visible vertical chest plane. Redraw the
 // existing native cloth/belt clusters as fewer native rows, preserving
 // top shoulder and bottom hem, never squeezing raster pixels.
 const cut=p.flex?new Set(p.flex===1?[5]:[4,6]):new Set
 if(cut.size){const min=Math.min(...[...m.keys()].map(i=>Math.floor(i/32))),n=new Map
  for(const [i,c] of m){const x=i%32,y=Math.floor(i/32),r=y-min;if(!cut.has(r))n.set((y-[...cut].filter(v=>v<r).length)*32+x,c)}s.layers.Torso=n}
 return s
}

try{
 for(const [chainId,upperId,lowerId,endId,bend]of [
 [holderChain,'near-upper-arm','near-forearm',holder,1],
 [supportChain,'far-upper-arm','far-forearm',support,-1],
 [nearFoot,'near-thigh','near-shin','near-foot',1],[farFoot,'far-thigh','far-shin','far-foot',-1]
 ])go('skeleton.add_chain',{assetId,chainId,upperId,lowerId,endId,bend})
 const toolId=go('layer.create',{assetId,name:'Gardening spade'}).layerId,soilId=go('layer.create',{assetId,name:'Soil contact cue'}).layerId
 const ids={...roles,'Gardening spade':toolId,'Soil contact cue':soilId}
 for(let f=0;f<old;f++)for(const layerId of [toolId,soilId])go('timeline.keyframe',{assetId,layerId,index:f,opacity:0})
 const tools=[]
 for(const [i,p]of phases.entries()){
  const f=old+i,t=toolMap(p),soil=soilMap(p,t);tools.push(t)
  assert.equal(t.outside.length,0);assert.equal(components(t.m.keys()).length,1,'Tool disconnected '+p.name);assert.ok(t.blade.size>5)
  assert.equal(touch(t.blade,soil),!!p.impact,'Ground contact '+p.name)
  go('timeline.frame',{assetId,index:f-1,action:'insert'})
  go('timeline.frame',{assetId,index:f,action:'update',tag:'dig',duration:p.duration,...(p.event?{event:p.event}:{})})
  for(const bone of a.skeleton.bones)go('skeleton.pose',{assetId,index:f,boneId:bone.id,x:bone.id==='hips'?p.back:bone.id==='torso'?p.lean:bone.id==='head'?p.headX:0,y:bone.id==='hips'?p.hip:bone.id==='torso'?p.flex:bone.id==='head'?p.headFlex:0,degrees:0})
  for(const side of ['near','far'])go('skeleton.target',{assetId,index:f,chainId:side+'-plant',target:points[side+'-foot']})
  const footPose=go('skeleton.inspect_pose',{assetId,index:f}).joints
  for(const side of ['near','far'])go('skeleton.pose',{assetId,index:f,boneId:side+'-foot',degrees:-footPose.find(j=>j.boneId===side+'-shin').angle})
  go('skeleton.target',{assetId,index:f,chainId:holderChain,target:t.grips.near})
  go('skeleton.target',{assetId,index:f,chainId:supportChain,target:t.grips.far})
  const pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j]))
  console.log('POSE',i,p.name,JSON.stringify(pose.contacts));assert.ok(pose.contacts.every(c=>c.error<1e-8))
  const s=skinAt(j,p);assert.equal(s.outside.length,0)
  const order=['Soil contact cue',...s.order.filter(n=>!['Far hand','Near hand','Neck','Head','Hair'].includes(n)),'Gardening spade','Far hand','Near hand','Neck','Head','Hair']
  const steps=[];for(const l of a.layers)steps.push(...stepsFor(l.id,f,s.layers[l.name]))
  for(const [layerId,m] of [[toolId,t.m],[soilId,soil]])steps.push({tool:'timeline.keyframe',args:{assetId,layerId,index:f,opacity:1}},...stepsFor(layerId,f,m))
  for(let k=1;k<order.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index:f,layerId:ids[order[k]],referenceId:ids[order[k-1]],position:'front'}})
  batch(steps)
 }
 go('timeline.clip',{assetId,tag:'dig',direction:'left',loop:false,order:phases.map((_,i)=>old+i)})
 const final=get(assetId),records=[],board=bitmap(phases.length*W,W),bodyBoard=bitmap(phases.length*W,W)
 for(const b of [board,bodyBoard])for(let i=0;i<b.data.length;i+=4)b.data.set([218,214,196,255],i)
 for(let i=0;i<old;i++)assert.deepEqual(e.store.render(final,i).data,e.store.render(a,i).data)
 assert.deepEqual(final.skeleton.bones,a.skeleton.bones)
 let maxLengthDrift=0,maxIkError=0
 for(const [i,p]of phases.entries()){
  const f=old+i,t=tools[i],soil=soilMap(p,t),pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j])),actual=e.store.render(final,f),tool=e.store.render(final,f,toolId),order=final.frames[f].layerOrder??final.layers.map(l=>l.id),owned=new Map,body=bitmap(32,32)
  for(const id of order){const im=e.store.render(final,f,id);for(const k of setPixels(im))owned.set(k,id);if(id!==toolId&&id!==soilId)blit(body,im,0,0)}
  const mine=id=>new Set([...owned].filter(([_,v])=>v===id).map(([k])=>k)),toolVisible=mine(toolId),left=mine(roles['Near hand']),right=mine(roles['Far hand']),component=components(setPixels(actual)),bodyParts=components(setPixels(body)),b=bounds(actual)
  assert.deepEqual(tool.data,mapImage(t.m).data);assert.deepEqual(e.store.render(final,f,soilId).data,mapImage(soil).data)
  for(const side of ['near','far']){
   assert.ok(Math.hypot(j[side+'-foot'].x-points[side+'-foot'][0],j[side+'-foot'].y-points[side+'-foot'][1])<1e-8)
   const boot=roles[side==='near'?'Near boot':'Far boot'];assert.deepEqual(e.store.render(final,f,boot).data,e.store.render(final,old,boot).data)
   assert.ok(Math.hypot(j[side+'-hand'].x-t.grips[side][0],j[side+'-hand'].y-t.grips[side][1])<1e-8)
   for(const [u,v]of [['upper-arm','forearm'],['forearm','hand'],['thigh','shin'],['shin','foot']]){
    const a=side+'-'+u,c=side+'-'+v,d=Math.abs(Math.hypot(j[a].x-j[c].x,j[a].y-j[c].y)-Math.hypot(points[a][0]-points[c][0],points[a][1]-points[c][1]));maxLengthDrift=Math.max(maxLengthDrift,d);assert.ok(d<1e-8)
   }
  }
  maxIkError=Math.max(maxIkError,...pose.contacts.map(c=>c.error))
  const grip={near:touch(toolVisible,left),far:touch(toolVisible,right),leftPixels:left.size,rightPixels:right.size,visibleToolPixels:toolVisible.size}
  console.log('QA',i,p.name,grip,component,bodyParts,b)
  assert.ok(grip.near&&grip.far,'Visible grip missing '+p.name)
  assert.equal(bodyParts.length,1);assert.equal(component.length,1,'Composite disconnected '+p.name)
  assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=32&&b.y+b.h<=32)
  assert.equal(touch(new Set([...toolVisible].filter(k=>t.blade.has(k))),mine(soilId)),!!p.impact,'Visual ground contact '+p.name)
  records.push({frame:f,...p,hash:hashImage(actual),bounds:b,components:component,bodyComponents:bodyParts,contacts:pose.contacts,solved:j,grip,toolHash:hashImage(tool),toolGeometry:{grips:t.grips,tip:t.tip,bladePixels:[...t.blade],shaftPixels:[...t.shaft],outside:t.outside.length},soilPixels:soil.size,visibleSoilPixels:mine(soilId).size,groundContact:!!p.impact})
  put('frame-'+i+'.png',png(actual));put('body-'+i+'.png',png(body));blit(board,actual,i*32,0);blit(bodyBoard,body,i*32,0)
 }
 assert.equal(records[0].hash,records.at(-1).hash)
 assert.equal(records.filter(r=>r.event==='dig_ground').length,1)
 const result=data(go('project.export_file'));put('dig.spriteforge',result)
 const reopened=call('project.import_file',{data:result.toString('base64')}).id,again=e.store.load(reopened).p.assets[assetId]
 for(const r of records)assert.equal(hashImage(e.store.render(again,r.frame)),r.hash)
 for(const [d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),originals[d])
 put('dig-1x.png',png(board));put('dig-4x.png',png(resize(board,board.w*4,board.h*4)));put('body-study-4x.png',png(resize(bodyBoard,bodyBoard.w*4,bodyBoard.h*4)))
 put('dig-godot.zip',data(go('export.engine',{ids:[assetId],engine:'godot'})))
 put('dig-sheet.zip',data(go('export.asset',{assetId,tag:'dig',format:'sheet',columns:7})))
 put('proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(result),assetId,sourceIds,toolLayerId:toolId,soilLayerId:soilId,sourceProtected:true,oldDuplicateFramesExact:true,portableReopenExact:true,restOffsetsExact:true,isolatedBootMasksExact:true,maxLengthDrift,maxIkError,scope:'Native left-side garden spade action; one dig_ground event on visible tool-and-soil contact. Tool and one-frame soil cue separate native layers. No game soil editing or physics claim.',records},null,2))
 console.log('COMPLETE',assetId,sha(result))
}finally{e.store.db.close()}
