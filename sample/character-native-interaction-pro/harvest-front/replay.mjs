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
const originals=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))])),sourceId=sourceIds.down,assetId=go('asset.duplicate',{assetId:sourceId,name:'Native turnip harvest / front'}).assetId
const a=get(assetId),old=a.frames.length,roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rest=go('skeleton.inspect_pose',{assetId,index:0}),points=Object.fromEntries(rest.joints.map(j=>[j.boneId,[j.x,j.y]])),aliases=proof.records.down.physicalAliases
const phases=[
 {name:'ready',hip:0,flex:0,headFlex:0,near:null,far:null,crop:[27,23],held:false,duration:180},
 {name:'bend-knees',hip:2,flex:1,headFlex:1,near:[22,22],far:[12,21],crop:[27,23],held:false,duration:130},
 {name:'reach-leaves',hip:4,flex:2,headFlex:2,near:[23,22],far:[12,23],crop:[27,23],held:false,duration:110},
 {name:'grasp',hip:4,flex:2,headFlex:2,near:[27,25],far:[12,23],crop:[27,23],held:true,event:'harvest_grasp',duration:160},
 {name:'pull-free',hip:3,flex:1,headFlex:1,near:[24,21],far:[12,22],crop:[24,19],held:true,duration:130},
 {name:'lift',hip:1,flex:1,headFlex:1,near:[23,18],far:[11,21],crop:[23,16],held:true,duration:130},
 {name:'upright-held',hip:0,flex:0,headFlex:0,near:[23,19],far:null,crop:[23,17],held:true,duration:240}
]
// Turnip crop drawn as rigid native row clusters. World and held occupancy
// use exactly the same 6×8 source art; the leaf stem is the hand grip.
const colors={o:'#493238',d:'#526447',g:'#6f8053',G:'#9ca66a',l:'#b9c07d',p:'#91617b',P:'#b77b96',W:'#e5d5c0',w:'#c4aa9c',s:'#976d7f'}
const rows=['..G.g.','..gGd.','..dg..','.oPpo.','oPPpso','oWWwso','.oWwo.','..oo..']
function cropMap([x,y]){const m=new Map;for(let v=0;v<rows.length;v++)for(let u=0;u<6;u++){const c=rows[v][u],px=x+u-2,py=y+v;assert.ok(px>=0&&px<32&&py>=0&&py<32);if(c!=='.')m.set(py*32+px,colors[c])}return m}
const mapImage=m=>{const im=bitmap(W,W);for(const [i,c] of m)im.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return im}
const setPixels=im=>new Set(Array.from({length:W*W},(_,i)=>i).filter(i=>im.data[i*4+3]))
function components(values){const s=new Set(values),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(let [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}out.push(n)}return out.sort((a,b)=>b-a)}
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-W,i+W].some(j=>b.has(j)&&Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W))<=1))
function stepsFor(layerId,index,m){const steps=[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}];for(let y=0;y<32;y++)for(let x=0;x<32;){const c=m.get(y*32+x);if(!c){x++;continue}let n=x+1;while(n<32&&m.get(y*32+n)===c)n++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}return steps}
function skinAt(j,p){
 const physical=structuredClone(canonical);physical.anchor=[16,28]
 const cos=Math.cos(Math.PI/6)
 for(const [alias,name] of Object.entries(aliases)){
  const v=j[alias],orig=physical.joints[name].position,Y=orig[1]
  physical.joints[name].position=[v.x-16,Y,(28+Y*.5-v.y)/cos]
 }
 const s=baseArt('down',physical),m=s.layers.Torso
 const cut=p.flex?new Set(p.flex===1?[5]:[4,6]):new Set
 if(cut.size){const min=Math.min(...[...m.keys()].map(i=>Math.floor(i/32))),n=new Map
  for(const [i,c] of m){const x=i%32,y=Math.floor(i/32),r=y-min;if(!cut.has(r))n.set((y-[...cut].filter(v=>v<r).length)*32+x,c)}s.layers.Torso=n}
 return s
}
try{
 for(const [chainId,upperId,lowerId,endId,bend]of [['near-grip','near-upper-arm','near-forearm','near-hand',-1],['far-grip','far-upper-arm','far-forearm','far-hand',1],['near-plant','near-thigh','near-shin','near-foot',-1],['far-plant','far-thigh','far-shin','far-foot',1]])go('skeleton.add_chain',{assetId,chainId,upperId,lowerId,endId,bend})
 const worldId=go('layer.create',{assetId,name:'Harvest planted turnip'}).layerId,heldId=go('layer.create',{assetId,name:'Harvest held turnip'}).layerId
 const ids={...roles,'Harvest planted turnip':worldId,'Harvest held turnip':heldId}
 for(let f=0;f<old;f++)for(const layerId of [worldId,heldId])go('timeline.keyframe',{assetId,layerId,index:f,opacity:0})
 for(const [i,p]of phases.entries()){
  const f=old+i
  go('timeline.frame',{assetId,index:f-1,action:'insert'});go('timeline.frame',{assetId,index:f,action:'update',tag:'harvest',duration:p.duration,...(p.event?{event:p.event}:{})})
  for(const bone of a.skeleton.bones)go('skeleton.pose',{assetId,index:f,boneId:bone.id,x:0,y:bone.id==='hips'?p.hip:bone.id==='torso'?p.flex:bone.id==='head'?p.headFlex:0,degrees:0})
  for(const side of ['near','far'])go('skeleton.target',{assetId,index:f,chainId:side+'-plant',target:points[side+'-foot']})
  const footPose=go('skeleton.inspect_pose',{assetId,index:f}).joints
  for(const side of ['near','far'])go('skeleton.pose',{assetId,index:f,boneId:side+'-foot',degrees:-footPose.find(j=>j.boneId===side+'-shin').angle})
  for(const side of ['near','far'])go('skeleton.target',{assetId,index:f,chainId:side+'-grip',...(p[side]?{target:p[side]}:{})})
  const pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j]))
  assert.ok(pose.contacts.every(c=>c.error<1e-8),JSON.stringify({i,p,contacts:pose.contacts}))
  const s=skinAt(j,p);assert.equal(s.outside.length,0)
  const order=[...s.order.filter(n=>!['Far hand','Near hand','Neck','Head','Hair'].includes(n)),'Harvest planted turnip','Harvest held turnip','Far hand','Near hand','Neck','Head','Hair']
  const steps=[];for(const l of a.layers)steps.push(...stepsFor(l.id,f,s.layers[l.name]))
  for(const [layerId,m] of [[worldId,p.held?new Map:cropMap(p.crop)],[heldId,p.held?cropMap(p.crop):new Map]])steps.push({tool:'timeline.keyframe',args:{assetId,layerId,index:f,opacity:1}},...stepsFor(layerId,f,m))
  for(let k=1;k<order.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index:f,layerId:ids[order[k]],referenceId:ids[order[k-1]],position:'front'}})
  batch(steps)
 }
 go('timeline.clip',{assetId,tag:'harvest',direction:'down',loop:false,order:phases.map((_,i)=>old+i)})
 const final=get(assetId),records=[],board=bitmap(phases.length*W,W),bodyBoard=bitmap(phases.length*W,W)
 for(const b of [board,bodyBoard])for(let i=0;i<b.data.length;i+=4)b.data.set([218,214,196,255],i)
 for(let i=0;i<old;i++){assert.deepEqual(e.store.render(final,i).data,e.store.render(a,i).data);assert.equal(setPixels(e.store.render(final,i,worldId)).size,0);assert.equal(setPixels(e.store.render(final,i,heldId)).size,0)}
 assert.deepEqual(final.skeleton.bones,a.skeleton.bones)
 let maxLengthDrift=0,maxIkError=0
 for(const [i,p]of phases.entries()){
  const f=old+i,pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j])),actual=e.store.render(final,f),crop=mapImage(cropMap(p.crop)),activeId=p.held?heldId:worldId,inactiveId=p.held?worldId:heldId,active=e.store.render(final,f,activeId),order=final.frames[f].layerOrder,owned=new Map,body=bitmap(32,32)
  assert.deepEqual(active.data,crop.data);assert.equal(setPixels(e.store.render(final,f,inactiveId)).size,0)
  for(const id of order){const im=e.store.render(final,f,id);for(const k of setPixels(im))owned.set(k,id);if(id!==worldId&&id!==heldId)blit(body,im,0,0)}
  const mine=id=>new Set([...owned].filter(([_,v])=>v===id).map(([k])=>k)),cropVisible=mine(activeId),near=mine(roles['Near hand']),far=mine(roles['Far hand']),component=components(setPixels(actual)),bodyParts=components(setPixels(body)),b=bounds(actual)
  for(const side of ['near','far']){
   assert.ok(Math.hypot(j[side+'-foot'].x-points[side+'-foot'][0],j[side+'-foot'].y-points[side+'-foot'][1])<1e-8)
   const boot=roles[side==='near'?'Near boot':'Far boot'];assert.deepEqual(e.store.render(final,f,boot).data,e.store.render(final,old,boot).data)
   for(const [u,v]of [['upper-arm','forearm'],['forearm','hand'],['thigh','shin'],['shin','foot']]){
    const aa=side+'-'+u,c=side+'-'+v,d=Math.abs(Math.hypot(j[aa].x-j[c].x,j[aa].y-j[c].y)-Math.hypot(points[aa][0]-points[c][0],points[aa][1]-points[c][1]));maxLengthDrift=Math.max(maxLengthDrift,d);assert.ok(d<1e-8)
   }
  }
  maxIkError=Math.max(maxIkError,...pose.contacts.map(c=>c.error))
  const grip={near:touch(cropVisible,near),far:touch(cropVisible,far),nearPixels:near.size,farPixels:far.size,visibleCropPixels:cropVisible.size}
  console.log('QA',i,p.name,grip,component,bodyParts,b)
  assert.ok(grip.near===p.held,'Incorrect visible crop contact '+p.name)
  assert.ok(cropVisible.size>=12)
  assert.equal(bodyParts.length,1);assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=32&&b.y+b.h<=32)
  if(p.held)assert.equal(component.length,1,'held crop must be connected')
  records.push({frame:f,...p,hash:hashImage(actual),bounds:b,components:component,bodyComponents:bodyParts,contacts:pose.contacts,solved:j,grip,cropHash:hashImage(active),cropPixels:setPixels(active).size,ownership:p.held?'held':'world'})
  put('frame-'+i+'.png',png(actual));put('body-'+i+'.png',png(body));blit(board,actual,i*32,0);blit(bodyBoard,body,i*32,0)
 }
 assert.equal(records.filter(r=>r.event==='harvest_grasp').length,1);assert.equal(records[2].cropHash,records[3].cropHash)
 const result=data(go('project.export_file'));put('harvest.spriteforge',result)
 const reopened=call('project.import_file',{data:result.toString('base64')}).id,again=e.store.load(reopened).p.assets[assetId]
 for(const r of records)assert.equal(hashImage(e.store.render(again,r.frame)),r.hash)
 for(const [d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),originals[d])
 put('harvest-1x.png',png(board));put('harvest-4x.png',png(resize(board,board.w*4,board.h*4)));put('body-study-4x.png',png(resize(bodyBoard,bodyBoard.w*4,bodyBoard.h*4)))
 put('harvest-godot.zip',data(go('export.engine',{ids:[assetId],engine:'godot'})))
 put('harvest-sheet.zip',data(go('export.asset',{assetId,tag:'harvest',format:'sheet',columns:7})))
 put('proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(result),assetId,sourceIds,worldLayerId:worldId,heldLayerId:heldId,sourceProtected:true,oldDuplicateFramesExact:true,portableReopenExact:true,restOffsetsExact:true,isolatedBootMasksExact:true,maxLengthDrift,maxIkError,scope:'Native front hand harvest. One harvest_grasp event at actual visible grasp; planted crop transfers to exclusive held layer, unchanged pixels at contact. Ends in held pose, no gameplay inventory or state claim.',records},null,2))
 console.log('COMPLETE',assetId,sha(result))
}finally{e.store.db.close()}
