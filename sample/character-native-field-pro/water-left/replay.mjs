import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,resize,bounds} from '../../../core/raster.js'
import {art as baseArt} from '../../character-stylized-walk-pro/art/artist-model.mjs'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
const here=new URL('./',import.meta.url),src=new URL('../../character-stylized-walk-pro/art/',here),read=(n,d=here)=>fs.readFileSync(new URL(n,d)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64'),W=32
const source=read('styled-walk.spriteforge',src),proof=JSON.parse(read('walk-art-proof.json',src));assert.equal(sha(source),proof.projectHash)
const e=new Engine(':memory:'),call=(t,a={})=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId,...a}),get=id=>e.store.load(projectId).p.assets[id],hashImage=im=>sha(im.data),sourceIds=proof.group,batch=s=>{for(let i=0;i<s.length;i+=100)go('workflow.batch',{steps:s.slice(i,i+100)})}
const originals=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))])),sourceId=sourceIds.left,assetId=go('asset.duplicate',{assetId:sourceId,name:'Native water / left'}).assetId
const a=get(assetId),old=a.frames.length,roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rest=go('skeleton.inspect_pose',{assetId,index:0}),points=Object.fromEntries(rest.joints.map(j=>[j.boneId,[j.x,j.y]])),aliases=proof.records.left.physicalAliases
const holder='near-hand',support='far-hand',holderChain='near-grip',supportChain='far-grip',nearFoot='near-plant',farFoot='far-plant'
assert.equal(aliases[holder],'left-hand');assert.equal(aliases[support],'right-hand')
// Dedicated native 1:1 authored tool silhouettes. Three poses share one
// wrist pivot. The spout deliberately moves from the high/up state to the
// right/lower state; no whole-image rotation or scaling is used.
const C={o:'#344451',d:'#415760',b:'#54757e',B:'#658a91',L:'#9fbbb9',l:'#c5d6d0',w:'#439bc4',W:'#83c8e4',q:'#c1e9ed'}
// Left-facing tool silhouette, authored material rows retain screen-left
// highlights and screen-right recesses, rather than mirroring painted light.
const templates={
  0:{rows:['.....ooooo..','oo...o...o..','Lbo..o...o..','oLB.oohhho..','..oboLBBBdo.','..ooLBBBBdo.','...oBBBBBdo.','...obbbbddo.','....oooooo..'],pivot:[8,1],spout:[0,2]},
  30:{rows:['......ooooo.','......o...o.','......o...o.','.oooooLLLLho','oLbboLBBBBdo','ooooLBBBBBdo','....oBBBBddo','....obbbddo.','.....ooooo..'],pivot:[8,1],spout:[0,4]},
  55:{rows:['......ooooo.','......o...o.','......o...o.','.....oLLLLho','...oLBBBBBdo','...oLBBBBddo','.ooooBBBddo.','oLBboooooo..','oBbo........','.oL.........'],pivot:[8,1],spout:[1,9]}
}
const color=v=>C[v==='h'?'B':v]
function toolMap(p){
 const t=templates[p.tilt],m=new Map,origin=[p.hand[0]-t.pivot[0],p.hand[1]-t.pivot[1]]
 for(const [y,row]of t.rows.entries())for(const [x,k]of [...row].entries())if(k!=='.'){
  const a=origin[0]+x,b=origin[1]+y
  assert.ok(a>=0&&a<32&&b>=0&&b<32,'Can extends outside canvas')
  assert.ok(color(k),k);m.set(b*32+a,color(k))
 }
 return {m,spout:[origin[0]+t.spout[0],origin[1]+t.spout[1]]}
}
// Separate attached stream and falling droplets, only during active pour.
// Water is intentional FX, never a disconnected character body.
function waterMap(p,spout){
 const m=new Map
 if(p.spray===undefined)return m
 const [x,y]=spout
 const variants=[
 [[0,1,'W'],[0,2,'q'],[-1,3,'w'],[0,3,'W'],[-1,4,'W'],[1,4,'w'],[-2,5,'w'],[0,5,'W']],
 [[0,1,'q'],[-1,2,'W'],[-1,3,'w'],[0,3,'W'],[-2,4,'W'],[-1,5,'w'],[1,5,'W']],
 [[0,1,'W'],[0,2,'q'],[-1,3,'W'],[1,3,'w'],[-1,5,'w'],[0,5,'W']]
 ]
 for(const [dx,dy,k]of variants[p.spray]){const a=x-dx,b=y+dy;assert.ok(a>=0&&a<32&&b>=0&&b<32,'Water drops outside canvas '+[a,b]);m.set(b*32+a,C[k])}
 return m
}
const mapImage=m=>{const im=bitmap(W,W);for(const [i,c] of m)im.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return im}
const setPixels=im=>new Set(Array.from({length:W*W},(_,i)=>i).filter(i=>im.data[i*4+3]))
function components(values){const s=new Set(values),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(const[a,b]of[[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}out.push(n)}return out.sort((a,b)=>b-a)}
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-W,i+W].some(j=>b.has(j)&&Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W))<=1))
function stepsFor(layerId,index,m){const steps=[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}];for(let y=0;y<32;y++)for(let x=0;x<32;){const c=m.get(y*32+x);if(!c){x++;continue}let n=x+1;while(n<32&&m.get(y*32+n)===c)n++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}return steps}
const phases=[
 {name:'ready',hip:0,flex:0,hand:[12,22],tilt:0,duration:180},
 {name:'raise',hip:0,flex:0,hand:[12,19],tilt:0,duration:125},
 {name:'tip',hip:1,flex:1,hand:[11,18],tilt:30,duration:120},
 {name:'pour-start',hip:1,flex:1,hand:[11,17],tilt:55,spray:0,event:'pour',duration:160},
 {name:'pour-flow',hip:1,flex:1,hand:[11,17],tilt:55,spray:1,duration:170},
 {name:'pour-end',hip:1,flex:1,hand:[11,17],tilt:55,spray:2,duration:130},
 {name:'return',hip:0,flex:0,hand:[12,19],tilt:30,duration:145},
 {name:'ready-end',hip:0,flex:0,hand:[12,22],tilt:0,duration:180},
]
function skinAt(j){
 const physical=structuredClone(canonical);physical.anchor=[16,28];const cos=Math.cos(Math.PI/6)
 for(const[alias,name]of Object.entries(aliases)){const v=j[alias],orig=physical.joints[name].position,X=orig[0];physical.joints[name].position=[X,16-v.x,(28+X*.5-v.y)/cos]}
 return baseArt('left',physical)
}
try{
 for(const [chainId,upperId,lowerId,endId,bend]of [
  [holderChain,'near-upper-arm','near-forearm',holder,1],[supportChain,'far-upper-arm','far-forearm',support,-1],
  [nearFoot,'near-thigh','near-shin','near-foot',1],[farFoot,'far-thigh','far-shin','far-foot',-1]
 ])go('skeleton.add_chain',{assetId,chainId,upperId,lowerId,endId,bend})
 const canId=go('layer.create',{assetId,name:'Watering can'}).layerId,fxId=go('layer.create',{assetId,name:'Water drops'}).layerId,ids={...roles,'Watering can':canId,'Water drops':fxId}
 for(let f=0;f<old;f++)for(const l of [canId,fxId])go('timeline.keyframe',{assetId,layerId:l,index:f,opacity:0})
 for(const [i,p]of phases.entries()){
  const f=old+i;go('timeline.frame',{assetId,index:f-1,action:'insert'})
  go('timeline.frame',{assetId,index:f,action:'update',tag:'water',duration:p.duration,...(p.event?{event:p.event}:{})})
  for(const bone of a.skeleton.bones)go('skeleton.pose',{assetId,index:f,boneId:bone.id,x:bone.id==='torso'&&p.flex?-1:0,y:bone.id==='hips'?p.hip:bone.id==='torso'?p.flex:0,degrees:0})
  for(const side of ['near','far'])go('skeleton.target',{assetId,index:f,chainId:side+'-plant',target:points[side+'-foot']})
  const footPose=go('skeleton.inspect_pose',{assetId,index:f}).joints
  for(const side of ['near','far'])go('skeleton.pose',{assetId,index:f,boneId:side+'-foot',degrees:-footPose.find(j=>j.boneId===side+'-shin').angle})
  go('skeleton.target',{assetId,index:f,chainId:holderChain,target:p.hand})
  // Can rotates about the palm without changing extent of skin silhouette.
  const elbow=go('skeleton.inspect_pose',{assetId,index:f}).joints.find(j=>j.boneId==='near-forearm')
  go('skeleton.pose',{assetId,index:f,boneId:holder,degrees:-elbow.angle})
  go('skeleton.target',{assetId,index:f,chainId:supportChain,target:[points['far-hand'][0],points['far-hand'][1]+p.hip]})
  const farElbow=go('skeleton.inspect_pose',{assetId,index:f}).joints.find(j=>j.boneId==='far-forearm')
  go('skeleton.pose',{assetId,index:f,boneId:support,degrees:-farElbow.angle})
  const pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j]));assert.ok(pose.contacts.every(c=>c.error<1e-8),JSON.stringify({p,contacts:pose.contacts}))
  const s=skinAt(j);assert.equal(s.outside.length,0)
  const tool=toolMap(p),fx=waterMap(p,tool.spout),order=[...s.order.filter(n=>!['Near hand','Neck','Head','Hair'].includes(n)), 'Watering can','Near hand','Water drops','Neck','Head','Hair'],steps=[]
  for(const l of a.layers)steps.push(...stepsFor(l.id,f,s.layers[l.name]))
  for(const [id,m]of [[canId,tool.m],[fxId,fx]])steps.push({tool:'timeline.keyframe',args:{assetId,layerId:id,index:f,opacity:1}},...stepsFor(id,f,m))
  for(let k=1;k<order.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index:f,layerId:ids[order[k]],referenceId:ids[order[k-1]],position:'front'}})
  batch(steps);console.log('POSE',i,p.name,pose.contacts.map(c=>c.error))
 }
 go('timeline.clip',{assetId,tag:'water',direction:'left',loop:false,order:phases.map((_,i)=>old+i)})
 const final=get(assetId),records=[],board=bitmap(phases.length*W,W),bodyBoard=bitmap(phases.length*W,W)
 for(const b of[board,bodyBoard])for(let i=0;i<b.data.length;i+=4)b.data.set([218,214,196,255],i)
 for(let i=0;i<old;i++)assert.deepEqual(e.store.render(final,i).data,e.store.render(a,i).data)
 assert.deepEqual(final.skeleton.bones,a.skeleton.bones)
 const pairs=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']]
 let maxLengthDrift=0,maxContactError=0
 for(const[i,p]of phases.entries()){
  const f=old+i,pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j])),im=e.store.render(final,f),can=e.store.render(final,f,canId),fx=e.store.render(final,f,fxId),owner=new Map,body=bitmap(W,W),equipmentBody=bitmap(W,W)
  const tool=toolMap(p),expectedFx=waterMap(p,tool.spout)
  assert.deepEqual(can.data,mapImage(tool.m).data);assert.deepEqual(fx.data,mapImage(expectedFx).data)
  for(const id of final.frames[f].layerOrder){const img=e.store.render(final,f,id);for(const k of setPixels(img))owner.set(k,id);if(id!==fxId)blit(equipmentBody,img,0,0);if(![canId,fxId].includes(id))blit(body,img,0,0)}
  for(const n of ['Near boot','Far boot'])assert.deepEqual(e.store.render(final,f,roles[n]).data,e.store.render(final,old,roles[n]).data)
  for(const[u,v]of pairs){const actual=Math.hypot(j[u].x-j[v].x,j[u].y-j[v].y),base=Math.hypot(points[u][0]-points[v][0],points[u][1]-points[v][1]);maxLengthDrift=Math.max(maxLengthDrift,Math.abs(actual-base));assert.ok(Math.abs(actual-base)<1e-8)}
  maxContactError=Math.max(maxContactError,...pose.contacts.map(x=>x.error));assert.ok(pose.contacts.every(x=>x.error<1e-8))
  assert.ok(Math.hypot(j[holder].x-p.hand[0],j[holder].y-p.hand[1])<1e-8)
  for(const side of['near','far'])assert.ok(Math.hypot(j[side+'-foot'].x-points[side+'-foot'][0],j[side+'-foot'].y-points[side+'-foot'][1])<1e-8)
  const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([i])=>i)),canCells=mine(canId),palm=mine(roles['Near hand']),fxCells=mine(fxId)
  assert.ok(touch(canCells,palm),'Lost actual held hand '+p.name)
  const bodyComp=components(setPixels(body)),toolComp=components(setPixels(equipmentBody));assert.equal(bodyComp.length,1,'Body detached '+p.name);assert.equal(toolComp.length,1,'Tool detached '+p.name)
  assert.equal(components(setPixels(can)).length,1,'Can itself detached '+p.name)
  assert.equal(fxCells.size>0,p.spray!==undefined);if(p.spray!==undefined){const[x,y]=tool.spout;assert.ok(canCells.has(y*32+x),'No visible nozzle '+p.name);assert.ok(fxCells.has((y+1)*32+x),'No water at nozzle '+p.name)}
  const b=bounds(im);assert.ok(b.x>=1&&b.y>=1&&b.x+b.w<=31&&b.y+b.h<=31,p.name+' edge')
  records.push({frame:f,...p,spout:tool.spout,hash:hashImage(im),bounds:b,bodyComponents:bodyComp,equipmentBodyComponents:toolComp,fxPixels:fxCells.size,fxComponents:components(fxCells),visibleToolPixels:canCells.size,visiblePalmPixels:palm.size,contacts:pose.contacts,solved:j})
  put('frame-'+i+'.png',png(im));put('body-'+i+'.png',png(body));blit(board,im,i*32,0);blit(bodyBoard,body,i*32,0)
  console.log('QA',i,p.name,'tool',canCells.size,'water',fxCells.size,'body',bodyComp,'tool+body',toolComp)
 }
 const result=data(go('project.export_file'));put('water.spriteforge',result)
 const reopen=call('project.import_file',{data:result.toString('base64')}).id,again=e.store.load(reopen).p.assets[assetId]
 for(const r of records)assert.equal(hashImage(e.store.render(again,r.frame)),r.hash)
 for(const[d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),originals[d])
 put('water-1x.png',png(board));put('water-4x.png',png(resize(board,board.w*4,board.h*4)));put('body-study-4x.png',png(resize(bodyBoard,bodyBoard.w*4,bodyBoard.h*4)))
 put('water-godot.zip',data(go('export.engine',{ids:[assetId],engine:'godot'})));put('water-sheet.zip',data(go('export.asset',{assetId,tag:'water',format:'sheet',columns:8})))
 put('proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(result),assetId,canId,fxId,sourceIds,sourceProtected:true,oldDuplicateFramesExact:old,portableReopenExact:true,restOffsetsExact:true,bootMasksExact:true,maxLengthDrift,maxContactError,scope:'Left native watering animation, separate editable tool and purposeful FX, planted feet. No gameplay simulation; three manually authored native tool poses around wrist pivot.',records},null,2))
 console.log('COMPLETE',assetId,sha(result))
}finally{e.store.db.close()}
