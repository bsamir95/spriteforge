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
const originals=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))])),sourceId=sourceIds.right,assetId=go('asset.duplicate',{assetId:sourceId,name:'Native woodcutting axe / right'}).assetId
const a=get(assetId),old=a.frames.length,roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rest=go('skeleton.inspect_pose',{assetId,index:0}),points=Object.fromEntries(rest.joints.map(j=>[j.boneId,[j.x,j.y]])),aliases=proof.records.right.physicalAliases
const holder='near-hand',support='far-hand',holderChain='near-grip',supportChain='far-grip',nearFoot='near-plant',farFoot='far-plant'
assert.equal(aliases[holder],'right-hand');assert.equal(aliases[support],'left-hand')
const mapImage=m=>{const im=bitmap(W,W);for(const [i,c] of m)im.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return im}
const setPixels=im=>new Set(Array.from({length:W*W},(_,i)=>i).filter(i=>im.data[i*4+3]))
function components(values){const s=new Set(values),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(let [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}out.push(n)}return out.sort((a,b)=>b-a)}
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-W,i+W].some(j=>b.has(j)&&Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W))<=1))
function stepsFor(layerId,index,m){const steps=[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}];for(let y=0;y<32;y++)for(let x=0;x<32;){const c=m.get(y*32+x);if(!c){x++;continue}let n=x+1;while(n<32&&m.get(y*32+n)===c)n++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}return steps}

// Original asymmetric woodland axe: each frame is rendered as native pixel
// clusters around a rigid shaft, not a scaled/mirrored sprite. Two palms
// follow distinct sockets. Tool head swings around the body into a wood cue.
const phases=[
 {name:'ready',hip:0,back:0,lean:2,headX:-1,flex:0,headFlex:0,origin:[16.8,21],angle:-55,duration:170},
 {name:'draw-back',hip:1,back:-1,lean:1,headX:-1,flex:0,headFlex:0,origin:[16.6,20.2],angle:-135,duration:120},
 {name:'wind-up',hip:1,back:-1,lean:1,headX:-1,flex:0,headFlex:0,origin:[18.8,18.5],angle:-155,duration:170},
 {name:'swing',hip:1,back:0,lean:3,headX:-1,flex:1,headFlex:0,origin:[21.5,21],angle:-75,duration:75},
 {name:'wood-contact',hip:1,back:0,lean:3,headX:-1,flex:1,headFlex:1,origin:[13.8,18],angle:-28,duration:170,event:'chop_wood',impact:true},
 {name:'follow-through',hip:2,back:-1,lean:4,headX:-1,flex:1,headFlex:1,origin:[15.5,18],angle:-8,duration:100},
 {name:'recover',hip:1,back:0,lean:2,headX:-1,flex:0,headFlex:0,origin:[17.4,20.5],angle:-47,duration:140},
 {name:'ready',hip:0,back:0,lean:2,headX:-1,flex:0,headFlex:0,origin:[16.8,21],angle:-55,duration:180}
]
const wood={shaft:'#b58e56',highlight:'#e7c589',edge:'#493238'},steel={edge:'#444352',body:'#929ba0',highlight:'#d1d7d2',shadow:'#606c75'}
const local=(p,u,v=0)=>{const t=p.angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t);return [p.origin[0]+c*u-s*v,p.origin[1]+s*u+c*v]}
function toolMap(p){
 const m=new Map,blade=new Set,shaft=new Set,outside=[];
 const t=p.angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t)
 for(let y=-3;y<35;y++)for(let x=-3;x<35;x++){
  const dx=x-p.origin[0],dy=y-p.origin[1],u=dx*c+dy*s,v=-dx*s+dy*c
  let color,role
  // Narrow warm ash handle with thickened pommel.
  if(u>=-.8&&u<=1.2&&Math.abs(v)<=1.0){role='shaft';color=Math.abs(v)>.55||u<0?wood.edge:wood.highlight}
  else if(u>1.2&&u<=12.1&&Math.abs(v)<=.8){role='shaft';color=v<-.15?wood.highlight:wood.shaft}
  // Asymmetric crescent blade with a compact rear poll.
  const head=u>=10.1&&u<=13.25&&v>=-1.6&&v<=1.5
  const edgeV=4.6-.19*(u-11.7)**2
  const flare=v>0.5&&v<=edgeV&&u>=10.15-.65*v&&u<=13.0+.48*v
  if(head||flare){
   role='blade';color=v<-1.0?steel.edge:v>=edgeV-0.85?steel.highlight:u<10.15-.65*v+.72||u>13+.48*v-.75?steel.shadow:v<.35?steel.shadow:steel.body
  }
  if(!color)continue
  if(x<0||x>=32||y<0||y>=32){outside.push([x,y,role]);continue}
  const k=y*32+x;m.set(k,color);(role==='blade'?blade:shaft).add(k)
 }
 return {m,blade,shaft,outside,grips:{near:local(p,2.5),far:local(p,7.5)},tip:local(p,12.2,4.0)}
}
function woodMap(p,tool){
 const m=new Map;if(!p.impact)return m;
 // Separate tiny struck bark cue at the visible cutting edge, not a world
 // tree sprite, and not generated outside the native canvas.
 const edge=[...tool.blade].sort((a,b)=>b%32-a%32||Math.abs(Math.floor(a/32)-tool.tip[1])-Math.abs(Math.floor(b/32)-tool.tip[1]))[0]
 const x=edge%32+1,y=Math.floor(edge/32)
 assert.ok(x<32)
 for(const [dx,dy,c]of [[0,-1,'#896047'],[0,0,'#694936'],[0,1,'#b47b52'],[0,2,'#896047'],[1,1,'#ae8154']]){
  const xx=x+dx,yy=y+dy;assert.ok(xx>=0&&xx<32&&yy>=0&&yy<32);m.set(yy*32+xx,c)
 }
 return m
}
function skinAt(j,p){
 const physical=structuredClone(canonical);physical.anchor=[16,28]
 const cos=Math.cos(Math.PI/6)
 for(const [alias,name] of Object.entries(aliases)){
  const v=j[alias],orig=physical.joints[name].position,X=orig[0]
  physical.joints[name].position=[X,v.x-16,(28-X*.5-v.y)/cos]
 }
 const s=baseArt('right',physical),m=s.layers.Torso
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
 [holderChain,'near-upper-arm','near-forearm',holder,-1],
 [supportChain,'far-upper-arm','far-forearm',support,1],
 [nearFoot,'near-thigh','near-shin','near-foot',-1],[farFoot,'far-thigh','far-shin','far-foot',1]
 ])go('skeleton.add_chain',{assetId,chainId,upperId,lowerId,endId,bend})
 const toolId=go('layer.create',{assetId,name:'Woodcutting axe'}).layerId,woodId=go('layer.create',{assetId,name:'Wood contact cue'}).layerId
 const ids={...roles,'Woodcutting axe':toolId,'Wood contact cue':woodId}
 for(let f=0;f<old;f++)for(const layerId of [toolId,woodId])go('timeline.keyframe',{assetId,layerId,index:f,opacity:0})
 const tools=[]
 for(const [i,p]of phases.entries()){
  const f=old+i,t=toolMap(p),soil=woodMap(p,t);tools.push(t)
  assert.equal(t.outside.length,0);assert.equal(components(t.m.keys()).length,1,'Tool disconnected '+p.name);assert.ok(t.blade.size>5)
  assert.equal(touch(t.blade,soil),!!p.impact,'Ground contact '+p.name)
  go('timeline.frame',{assetId,index:f-1,action:'insert'})
  go('timeline.frame',{assetId,index:f,action:'update',tag:'chop',duration:p.duration,...(p.event?{event:p.event}:{})})
  for(const bone of a.skeleton.bones)go('skeleton.pose',{assetId,index:f,boneId:bone.id,x:bone.id==='hips'?p.back:bone.id==='torso'?p.lean:bone.id==='head'?p.headX:0,y:bone.id==='hips'?p.hip:bone.id==='torso'?p.flex:bone.id==='head'?p.headFlex:0,degrees:0})
  for(const side of ['near','far'])go('skeleton.target',{assetId,index:f,chainId:side+'-plant',target:points[side+'-foot']})
  const footPose=go('skeleton.inspect_pose',{assetId,index:f}).joints
  for(const side of ['near','far'])go('skeleton.pose',{assetId,index:f,boneId:side+'-foot',degrees:-footPose.find(j=>j.boneId===side+'-shin').angle})
  go('skeleton.target',{assetId,index:f,chainId:holderChain,target:t.grips.near})
  go('skeleton.target',{assetId,index:f,chainId:supportChain,target:t.grips.far})
  const pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j]))
  console.log('POSE',i,p.name,JSON.stringify(pose.contacts));assert.ok(pose.contacts.every(c=>c.error<1e-8))
  const s=skinAt(j,p);assert.equal(s.outside.length,0)
  const order=['Wood contact cue',...s.order.filter(n=>!['Far hand','Near hand','Neck','Head','Hair'].includes(n)),'Woodcutting axe','Far hand','Near hand','Neck','Head','Hair']
  const steps=[];for(const l of a.layers)steps.push(...stepsFor(l.id,f,s.layers[l.name]))
  for(const [layerId,m] of [[toolId,t.m],[woodId,soil]])steps.push({tool:'timeline.keyframe',args:{assetId,layerId,index:f,opacity:1}},...stepsFor(layerId,f,m))
  for(let k=1;k<order.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index:f,layerId:ids[order[k]],referenceId:ids[order[k-1]],position:'front'}})
  batch(steps)
 }
 go('timeline.clip',{assetId,tag:'chop',direction:'right',loop:false,order:phases.map((_,i)=>old+i)})
 const final=get(assetId),records=[],board=bitmap(phases.length*W,W),bodyBoard=bitmap(phases.length*W,W)
 for(const b of [board,bodyBoard])for(let i=0;i<b.data.length;i+=4)b.data.set([218,214,196,255],i)
 for(let i=0;i<old;i++)assert.deepEqual(e.store.render(final,i).data,e.store.render(a,i).data)
 assert.deepEqual(final.skeleton.bones,a.skeleton.bones)
 let maxLengthDrift=0,maxIkError=0
 for(const [i,p]of phases.entries()){
  const f=old+i,t=tools[i],soil=woodMap(p,t),pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j])),actual=e.store.render(final,f),tool=e.store.render(final,f,toolId),order=final.frames[f].layerOrder??final.layers.map(l=>l.id),owned=new Map,body=bitmap(32,32)
  for(const id of order){const im=e.store.render(final,f,id);for(const k of setPixels(im))owned.set(k,id);if(id!==toolId&&id!==woodId)blit(body,im,0,0)}
  const mine=id=>new Set([...owned].filter(([_,v])=>v===id).map(([k])=>k)),toolVisible=mine(toolId),left=mine(roles['Near hand']),right=mine(roles['Far hand']),component=components(setPixels(actual)),bodyParts=components(setPixels(body)),b=bounds(actual)
  assert.deepEqual(tool.data,mapImage(t.m).data);assert.deepEqual(e.store.render(final,f,woodId).data,mapImage(soil).data)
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
  assert.equal(touch(new Set([...toolVisible].filter(k=>t.blade.has(k))),mine(woodId)),!!p.impact,'Visual ground contact '+p.name)
  records.push({frame:f,...p,hash:hashImage(actual),bounds:b,components:component,bodyComponents:bodyParts,contacts:pose.contacts,solved:j,grip,toolHash:hashImage(tool),toolGeometry:{grips:t.grips,tip:t.tip,bladePixels:[...t.blade],shaftPixels:[...t.shaft],outside:t.outside.length},woodPixels:soil.size,visibleWoodPixels:mine(woodId).size,woodContact:!!p.impact})
  put('frame-'+i+'.png',png(actual));put('body-'+i+'.png',png(body));blit(board,actual,i*32,0);blit(bodyBoard,body,i*32,0)
 }
 assert.equal(records[0].hash,records.at(-1).hash)
 assert.equal(records.filter(r=>r.event==='chop_wood').length,1)
 const result=data(go('project.export_file'));put('chop.spriteforge',result)
 const reopened=call('project.import_file',{data:result.toString('base64')}).id,again=e.store.load(reopened).p.assets[assetId]
 for(const r of records)assert.equal(hashImage(e.store.render(again,r.frame)),r.hash)
 for(const [d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),originals[d])
 put('chop-1x.png',png(board));put('chop-4x.png',png(resize(board,board.w*4,board.h*4)));put('body-study-4x.png',png(resize(bodyBoard,bodyBoard.w*4,bodyBoard.h*4)))
 put('chop-godot.zip',data(go('export.engine',{ids:[assetId],engine:'godot'})))
 put('chop-sheet.zip',data(go('export.asset',{assetId,tag:'chop',format:'sheet',columns:8})))
 put('proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(result),assetId,sourceIds,toolLayerId:toolId,woodLayerId:woodId,sourceProtected:true,oldDuplicateFramesExact:true,portableReopenExact:true,restOffsetsExact:true,isolatedBootMasksExact:true,maxLengthDrift,maxIkError,scope:'Native right-side woodcutting action; one chop_wood event on the visible axe blade and separate authored bark cue. Not world-tree collision or tree felling.',records},null,2))
 console.log('COMPLETE',assetId,sha(result))
}finally{e.store.db.close()}
