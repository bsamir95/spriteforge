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
const originals=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))])),sourceId=sourceIds["up-right"],assetId=go('asset.duplicate',{assetId:sourceId,name:'Native floor pickup & putdown / up-right'}).assetId
const a=get(assetId),old=a.frames.length,roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rest=go('skeleton.inspect_pose',{assetId,index:0}),points=Object.fromEntries(rest.joints.map(j=>[j.boneId,[j.x,j.y]])),aliases=proof.records["up-right"].physicalAliases
const holder='near-hand',support='far-hand',holderChain='near-grip',supportChain='far-grip',nearFoot='near-plant',farFoot='far-plant'
assert.equal(aliases[holder],'right-hand');assert.equal(aliases[support],'left-hand')
const colors={o:'#493238',d:'#694936',b:'#896047',B:'#ae8154',L:'#d7af70',g:'#6f8053',G:'#9ca66a'}
const crateRows=['..oooo...', '.ooBBLoo.', 'oodBBBBLo', 'oddBbbbBo', 'oddBGBGBo', 'oddBbbbBo', 'ooddddddo', '.ooooooo.']
function crateMap(y,x0){const m=new Map;for(let v=0;v<crateRows.length;v++)for(let x=0;x<9;x++){const c=crateRows[v][x];if(c!=='.')m.set((y+v)*32+x0+x,colors[c])}return m}
const mapImage=m=>{const im=bitmap(W,W);for(const [i,c] of m)im.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return im}
const setPixels=im=>new Set(Array.from({length:W*W},(_,i)=>i).filter(i=>im.data[i*4+3]))
function components(values){const s=new Set(values),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(let [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}out.push(n)}return out.sort((a,b)=>b-a)}
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-W,i+W].some(j=>b.has(j)&&Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W))<=1))
function stepsFor(layerId,index,m){const steps=[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}];for(let y=0;y<32;y++)for(let x=0;x<32;){const c=m.get(y*32+x);if(!c){x++;continue}let n=x+1;while(n<32&&m.get(y*32+n)===c)n++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}return steps}
// Ground crate top y=17, base y=24, farther from camera than feet.
// Ground and hand occlusion are separated. The pre-grasp phase never changes this raster or the floor position.
const phases=[
 {tag:'floor-pickup',name:'ready',hip:0,back:0,lean:0,flex:0,headFlex:0,crateY:17,crateX:22,reach:[18,22],far:[12,18],held:false,duration:200},
 {tag:'floor-pickup',name:'bend-knees',hip:2,back:0,lean:2,flex:0,headFlex:1,crateY:17,crateX:22,reach:[19,24],far:[16,19],held:false,duration:120},
 {tag:'floor-pickup',name:'deep-reach',hip:3,back:1,lean:3,flex:1,headFlex:1,crateY:17,crateX:22,reach:[19,25],far:[18,19],held:false,duration:120},
 {tag:'floor-pickup',name:'grasp-ground',hip:3,back:1,lean:3,flex:1,headFlex:1,crateY:17,crateX:22,reach:[28,21],held:true,event:'crate_grasp',duration:160},
 {tag:'floor-pickup',name:'lift-clear',hip:2,back:0,lean:2,flex:1,headFlex:1,crateY:15,crateX:21,reach:[27,19],held:true,event:'crate_lifted',duration:140},
 {tag:'floor-pickup',name:'rise',hip:1,back:0,lean:2,flex:0,headFlex:0,crateY:12,crateX:21,reach:[27,16],held:true,duration:120},
 {tag:'floor-pickup',name:'waist-hold',hip:0,back:0,lean:2,flex:0,headFlex:0,crateY:11,crateX:21,reach:[27,15],held:true,duration:250},
 {tag:'floor-putdown',name:'waist-hold',hip:0,back:0,lean:2,flex:0,headFlex:0,crateY:11,crateX:21,reach:[27,15],held:true,duration:140},
 {tag:'floor-putdown',name:'bend-lower',hip:2,back:0,lean:2,flex:1,headFlex:1,crateY:15,crateX:21,reach:[27,19],held:true,duration:130},
 {tag:'floor-putdown',name:'set-on-ground',hip:3,back:1,lean:3,flex:1,headFlex:1,crateY:17,crateX:22,reach:[28,21],held:true,event:'crate_grounded',duration:150},
 {tag:'floor-putdown',name:'release-ground',hip:3,back:1,lean:3,flex:1,headFlex:1,crateY:17,crateX:22,reach:[19,25],far:[18,19],held:false,event:'crate_release',duration:160},
 {tag:'floor-putdown',name:'stand',hip:0,back:0,lean:0,flex:0,headFlex:0,crateY:17,crateX:22,reach:[18,22],far:[12,18],held:false,duration:200},
]
// Source canonical 3D is only used to reproduce native head/shirt/primitives
// at the actual 2D solved joints. Arm and leg IK length proof is independent.
function skinAt(j,p){
 const physical=structuredClone(canonical);physical.anchor=[16,28]
 const cos=Math.cos(Math.PI/6),yaw=135*Math.PI/180,C=Math.cos(yaw),S=Math.sin(yaw)
 for(const [alias,name] of Object.entries(aliases)){
  const v=j[alias],orig=physical.joints[name].position,D=orig[1]*C-orig[0]*S,U=v.x-16
  physical.joints[name].position=[U*C-D*S,U*S+D*C,(28+D*.5-v.y)/cos]
 }
 const s=baseArt('up-right',physical),m=s.layers.Torso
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
   [holderChain,'near-upper-arm','near-forearm',holder,-1],[supportChain,'far-upper-arm','far-forearm',support,-1],
   [nearFoot,'near-thigh','near-shin','near-foot',-1],[farFoot,'far-thigh','far-shin','far-foot',1]
 ])go('skeleton.add_chain',{assetId,chainId,upperId,lowerId,endId,bend})
 const crateId=go('layer.create',{assetId,name:'Wooden floor crate'}).layerId
 // The crate is an independent floor/held component, not rigidly attached
 // before the actual grasp. Original frames remain byte-identical.
 for(let f=0;f<old;f++)go('timeline.keyframe',{assetId,layerId:crateId,index:f,opacity:0})
 for(const [i,p]of phases.entries()){
  const f=old+i
  go('timeline.frame',{assetId,index:f-1,action:'insert'})
  go('timeline.frame',{assetId,index:f,action:'update',tag:p.tag,duration:p.duration,...(p.event?{event:p.event}:{})})
  // Existing artwork remains untouched; rest offsets never changed.
  for(const bone of a.skeleton.bones)go('skeleton.pose',{assetId,index:f,boneId:bone.id,x:bone.id==='hips'?p.back:bone.id==='torso'?p.lean:bone.id==='head'?p.lean>1?1:0:0,y:bone.id==='hips'?p.hip:bone.id==='torso'?p.flex:bone.id==='head'?p.headFlex:0,degrees:0})
  go('skeleton.target',{assetId,index:f,chainId:nearFoot,target:points['near-foot']})
  go('skeleton.target',{assetId,index:f,chainId:farFoot,target:points['far-foot']})
  // Pin the boot orientation as well as its ankle location so the raster
  // remains flat on the ground while the solved knee/shin bends.
  const footPose=go('skeleton.inspect_pose',{assetId,index:f}).joints
  for(const side of ['near','far']){
   const shin=footPose.find(j=>j.boneId===side+'-shin')
   go('skeleton.pose',{assetId,index:f,boneId:side+'-foot',degrees:-shin.angle})
  }
  if(p.reach){
   go('skeleton.target',{assetId,index:f,chainId:holderChain,target:p.reach})
   const elbow=go('skeleton.inspect_pose',{assetId,index:f}).joints.find(j=>j.boneId==='near-forearm')
   go('skeleton.pose',{assetId,index:f,boneId:holder,degrees:-elbow.angle})
   go('skeleton.target',{assetId,index:f,chainId:supportChain,target:p.held?{boneId:holder,offset:[-6,-3],align:true}:p.far})
  }else{
   go('skeleton.target',{assetId,index:f,chainId:holderChain})
   go('skeleton.target',{assetId,index:f,chainId:supportChain})
  }
  const pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j]))
  assert.ok(pose.contacts.every(c=>c.error<1e-5),JSON.stringify({i,p,contacts:pose.contacts}))
  const s=skinAt(j,p);assert.equal(s.outside.length,0)
  // Deliberate native diagonal-facing layering: crate in front of lower body; palm
  // grips remain in front of crate, so visible ownership can be verified.
  const order=['Wooden floor crate',...s.order]
  const steps=[]
  for(const l of a.layers)steps.push(...stepsFor(l.id,f,s.layers[l.name]))
  steps.push({tool:'timeline.keyframe',args:{assetId,layerId:crateId,index:f,opacity:1}},...stepsFor(crateId,f,crateMap(p.crateY,p.crateX)))
  const ids={...roles,'Wooden floor crate':crateId}
  for(let k=1;k<order.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index:f,layerId:ids[order[k]],referenceId:ids[order[k-1]],position:'front'}})
  batch(steps)
  console.log('POSE',i,p.name,'hips',j.hips.y,'torso',j.torso.y,'head',j.head.y,'max error',Math.max(...pose.contacts.map(c=>c.error)))
 }
 for(const tag of ['floor-pickup','floor-putdown'])go('timeline.clip',{assetId,tag,direction:'up-right',loop:false,order:phases.flatMap((p,i)=>p.tag===tag?[old+i]:[])})
 const final=get(assetId),records=[],board=bitmap(phases.length*W,W),bodyBoard=bitmap(phases.length*W,W)
 for(const b of [board,bodyBoard])for(let i=0;i<b.data.length;i+=4)b.data.set([218,214,196,255],i)
 for(let i=0;i<old;i++)assert.deepEqual(e.store.render(final,i).data,e.store.render(a,i).data)
 assert.deepEqual(final.skeleton.bones,a.skeleton.bones)
 for(const [i,p]of phases.entries()){
  const f=old+i,pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j])),actual=e.store.render(final,f),crateImage=e.store.render(final,f,crateId),order=final.frames[f].layerOrder??final.layers.map(l=>l.id),owned=new Map,body=bitmap(32,32)
  for(const id of order){const im=e.store.render(final,f,id);for(const k of setPixels(im))owned.set(k,id);if(id!==crateId)blit(body,im,0,0)}
  const ownedCells=id=>new Set([...owned].filter(([_,v])=>v===id).map(([k])=>k)),crate=ownedCells(crateId),lh=ownedCells(roles['Near hand']),rh=ownedCells(roles['Far hand']),component=components(setPixels(actual)),bodyParts=components(setPixels(body)),b=bounds(actual)
  assert.deepEqual(crateImage.data,mapImage(crateMap(p.crateY,p.crateX)).data)
  for(const n of ['Near boot','Far boot'])assert.deepEqual(e.store.render(final,f,roles[n]).data,e.store.render(final,old,roles[n]).data)
  if(p.held){assert.ok(Math.hypot(j[holder].x-(p.crateX+6),j[holder].y-(p.crateY+4))<1e-6);assert.ok(Math.hypot(j[support].x-(p.crateX),j[support].y-(p.crateY+1))<1e-6)}
  const lengths={}
  for(const [name,u,l,tip]of [[holderChain,'near-upper-arm','near-forearm',holder],[supportChain,'far-upper-arm','far-forearm',support],[nearFoot,'near-thigh','near-shin','near-foot'],[farFoot,'far-thigh','far-shin','far-foot']]){
   const lens=[[u,l],[l,tip]].map(([a,b])=>Math.hypot(j[a].x-j[b].x,j[a].y-j[b].y)),baseLens=[[u,l],[l,tip]].map(([a,b])=>Math.hypot(points[a][0]-points[b][0],points[a][1]-points[b][1]))
   assert.ok(lens.every((v,i)=>Math.abs(v-baseLens[i])<1e-6))
   lengths[name]={actual:lens,rest:baseLens}
  }
  const grip={leftVisible:touch(crate,lh),rightVisible:touch(crate,rh),leftPixels:lh.size,rightPixels:rh.size,cratePixels:crate.size}
  const feet={near:[j['near-foot'].x,j['near-foot'].y],far:[j['far-foot'].x,j['far-foot'].y],nearVisible:ownedCells(roles['Near boot']).size,farVisible:ownedCells(roles['Far boot']).size}
  assert.deepEqual(feet.near.map(Math.round),points['near-foot']);assert.deepEqual(feet.far.map(Math.round),points['far-foot'])
  assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=32&&b.y+b.h<=32)
  assert.equal(bodyParts.length,1,'Disconnected body '+p.name+' '+bodyParts)
  const isolatedContact={left:touch(setPixels(crateImage),setPixels(e.store.render(final,f,roles['Near hand']))),right:touch(setPixels(crateImage),setPixels(e.store.render(final,f,roles['Far hand'])))}; if(!p.held){assert.ok(!isolatedContact.left&&!isolatedContact.right,'false contact '+p.name)};if(p.held){assert.ok(isolatedContact.left&&isolatedContact.right,'Missing isolated contact '+p.name);assert.equal(component.length,1); assert.ok(Math.abs(j[holder].x-(p.crateX+6))<1e-6&&Math.abs(j[support].x-(p.crateX))<1e-6); assert.ok(Math.abs(j[holder].y-(p.crateY+4))<1e-6&&Math.abs(j[support].y-(p.crateY+1))<1e-6)}; // project visibility is independently measured, never inferred from contact
  for(const n of ['Near boot','Far boot'])assert.deepEqual(e.store.render(final,f,roles[n]).data,e.store.render(final,old,roles[n]).data); records.push({frame:f,...p,isolatedContact,hash:hashImage(actual),bounds:b,components:component,bodyComponents:bodyParts,contacts:pose.contacts,lengths,solved:j,grip,feet})
  put('crate-'+i+'.png',png(crateImage));put('frame-'+i+'.png',png(actual));put('body-'+i+'.png',png(body));blit(board,actual,i*32,0);blit(bodyBoard,body,i*32,0)
  console.log('QA',i,p.name,grip,component,bodyParts,feet)
 }
 const result=data(go('project.export_file'));put('floor-pickup.spriteforge',result)
 const reopened=call('project.import_file',{data:result.toString('base64')}).id,again=e.store.load(reopened).p.assets[assetId]
 for(const r of records)assert.equal(hashImage(e.store.render(again,r.frame)),r.hash)
 for(const [d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),originals[d])
 put('floor-pickup-1x.png',png(board));put('floor-pickup-4x.png',png(resize(board,board.w*4,board.h*4)));put('body-study-4x.png',png(resize(bodyBoard,bodyBoard.w*4,bodyBoard.h*4)))
 put('floor-pickup-godot.zip',data(go('export.engine',{ids:[assetId],engine:'godot'})))
 for(const tag of ['floor-pickup','floor-putdown'])put(tag+'-sheet.zip',data(go('export.asset',{assetId,tag,format:'sheet',columns:7})))
 put('proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(result),assetId,crateLayerId:crateId,sourceProtected:true,oldDuplicateFramesExact:true,portableReopenExact:true,restOffsetsExact:true,bootLayerPixelsExact:true,heldGripRelativeToCrateExact:true,scope:'Back-right native floor pickup and putdown; diagonal projection with retained view depth, projected two hand and foot IK, diagonal crate native surface. Not full 3D/runtime proof.',records,sourceIds,holderChain,supportChain},null,2))
 console.log('COMPLETE',assetId,sha(result))
}finally{e.store.db.close()}
