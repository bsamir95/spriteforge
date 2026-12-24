import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,resize,bounds} from '../../../core/raster.js'
import {art as baseArt} from '../../character-stylized-walk-pro/art/artist-model.mjs'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
const here=new URL('./',import.meta.url),src=new URL('../../character-stylized-walk-pro/art/',import.meta.url),read=(n,d=here)=>fs.readFileSync(new URL(n,d)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64'),W=32
const source=read('styled-walk.spriteforge',src),proof=JSON.parse(read('walk-art-proof.json',src));assert.equal(sha(source),proof.projectHash)
const e=new Engine(':memory:'),call=(t,a={})=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId,...a}),get=id=>e.store.load(projectId).p.assets[id],hashImage=im=>sha(im.data),sourceIds=proof.group,batch=s=>{for(let i=0;i<s.length;i+=100)go('workflow.batch',{steps:s.slice(i,i+100)})}
const originals=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))])),sourceId=sourceIds.down,assetId=go('asset.duplicate',{assetId:sourceId,name:'Native planting / front'}).assetId
const a=get(assetId),old=a.frames.length,roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rest=go('skeleton.inspect_pose',{assetId,index:0}),points=Object.fromEntries(rest.joints.map(j=>[j.boneId,[j.x,j.y]])),aliases=proof.records.down.physicalAliases
const holder='near-hand',support='far-hand',holderChain='near-grip',supportChain='far-grip',nearFoot='near-plant',farFoot='far-plant'
assert.equal(aliases[holder],'left-hand');assert.equal(aliases[support],'right-hand')

// A small hand-held seed pouch, warm earth/burlap material. Native
// hand-relative placement only; the pouch never appears in another clip.
const C={o:'#493238',d:'#694936',b:'#896047',B:'#b47b52',L:'#e0b969',s:'#f5c78b',t:'#775f44',g:'#63503f'}
const pouchRows=['..oo..','.oLdo.','.odbo.','oLBBdo','oLBBbo','obbbdo','.oooo.']
function pouchMap(p){
 const m=new Map,origin=[p.far[0]-3,p.far[1]-1]
 for(const [y,row]of pouchRows.entries())for(const [x,k]of [...row].entries())if(k!=='.'){
   const a=origin[0]+x,b=origin[1]+y
   assert.ok(a>=0&&a<32&&b>=0&&b<32,'Pouch out of bounds');m.set(b*32+a,C[k])
 }
 return m
}
// The seed itself is editable: pre-release held grain touches near hand;
// at release an upright falling grain is adjacent to the palm and near
// the static planted grain/soil mark. Settled grains retain the same spot.
function seedMap(p){
 const m=new Map,put=(x,y,c)=>{assert.ok(x>=0&&x<32&&y>=0&&y<32);m.set(y*32+x,C[c])}
 if(p.seed==='held'){put(p.hand[0]+2,p.hand[1]+1,'L');put(p.hand[0]+2,p.hand[1]+2,'d')}
 if(p.seed==='release'){
  put(27,28,'s');put(27,29,'L');put(26,30,'g');put(27,30,'B');put(28,30,'t')
 }
 if(p.seed==='settled'){put(26,30,'g');put(27,30,'B');put(28,30,'t')}
 return m
}
const mapImage=m=>{const im=bitmap(W,W);for(const [i,c] of m)im.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return im}
const setPixels=im=>new Set(Array.from({length:W*W},(_,i)=>i).filter(i=>im.data[i*4+3]))
function components(values){const s=new Set(values),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(const[a,b]of[[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}out.push(n)}return out.sort((a,b)=>b-a)}
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-W,i+W].some(j=>b.has(j)&&Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W))<=1))
function stepsFor(layerId,index,m){const steps=[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}];for(let y=0;y<32;y++)for(let x=0;x<32;){const c=m.get(y*32+x);if(!c){x++;continue}let n=x+1;while(n<32&&m.get(y*32+n)===c)n++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}return steps}

const phases=[
 {name:'ready',hip:0,flex:0,lean:0,far:[9,20],hand:[23,20],duration:180},
 {name:'take-seed',hip:0,flex:0,lean:0,far:[13,19],hand:[17,18],seed:'held',duration:145},
 {name:'reach',hip:1,flex:1,lean:1,far:[11,20],hand:[23,22],seed:'held',duration:140},
 {name:'seed-release',hip:2,flex:3,lean:2,far:[11,22],hand:[25,26],seed:'release',event:'plant_seed',duration:180},
 {name:'settled',hip:2,flex:2,lean:1,far:[11,22],hand:[23,22],seed:'settled',duration:130},
 {name:'recover',hip:1,flex:1,lean:0,far:[10,21],hand:[22,21],seed:'settled',duration:135},
 {name:'ready-end',hip:0,flex:0,lean:0,far:[9,20],hand:[23,20],duration:180},
]
function skinAt(j){
 const physical=structuredClone(canonical);physical.anchor=[16,28];const cos=Math.cos(Math.PI/6)
 for(const[alias,name]of Object.entries(aliases)){const v=j[alias],orig=physical.joints[name].position,Y=orig[1];physical.joints[name].position=[v.x-16,Y,(28+Y*.5-v.y)/cos]}
 return baseArt('down',physical)
}

try{
 for(const [chainId,upperId,lowerId,endId,bend]of [
  [holderChain,'near-upper-arm','near-forearm',holder,-1],[supportChain,'far-upper-arm','far-forearm',support,1],
  [nearFoot,'near-thigh','near-shin','near-foot',-1],[farFoot,'far-thigh','far-shin','far-foot',1]
 ])go('skeleton.add_chain',{assetId,chainId,upperId,lowerId,endId,bend})
 const pouchId=go('layer.create',{assetId,name:'Seed pouch'}).layerId,seedId=go('layer.create',{assetId,name:'Planting seed'}).layerId,ids={...roles,'Seed pouch':pouchId,'Planting seed':seedId}
 for(let f=0;f<old;f++)for(const l of [pouchId,seedId])go('timeline.keyframe',{assetId,layerId:l,index:f,opacity:0})
 for(const [i,p]of phases.entries()){
  const f=old+i;go('timeline.frame',{assetId,index:f-1,action:'insert'})
  go('timeline.frame',{assetId,index:f,action:'update',tag:'plant',duration:p.duration,...(p.event?{event:p.event}:{})})
  for(const bone of a.skeleton.bones)go('skeleton.pose',{assetId,index:f,boneId:bone.id,x:bone.id==='torso'?p.lean:0,y:bone.id==='hips'?p.hip:bone.id==='torso'?p.flex:0,degrees:0})
  for(const side of ['near','far'])go('skeleton.target',{assetId,index:f,chainId:side+'-plant',target:points[side+'-foot']})
  const footPose=go('skeleton.inspect_pose',{assetId,index:f}).joints
  for(const side of ['near','far'])go('skeleton.pose',{assetId,index:f,boneId:side+'-foot',degrees:-footPose.find(j=>j.boneId===side+'-shin').angle})
  go('skeleton.target',{assetId,index:f,chainId:holderChain,target:p.hand})
  const elbow=go('skeleton.inspect_pose',{assetId,index:f}).joints.find(j=>j.boneId==='near-forearm')
  go('skeleton.pose',{assetId,index:f,boneId:holder,degrees:-elbow.angle})
  go('skeleton.target',{assetId,index:f,chainId:supportChain,target:p.far})
  const farElbow=go('skeleton.inspect_pose',{assetId,index:f}).joints.find(j=>j.boneId==='far-forearm')
  go('skeleton.pose',{assetId,index:f,boneId:support,degrees:-farElbow.angle})
  const pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j]));assert.ok(pose.contacts.every(c=>c.error<1e-8),JSON.stringify({p,contacts:pose.contacts}))
  const s=skinAt(j);assert.equal(s.outside.length,0)
  if(p.seed==='release'){
   // Open the native fingers rather than reusing the neutral closed hand.
   const m=s.layers['Near hand'];m.clear()
   const rows=['.sr.','oLsr','.sss','..o.'],colors={s:'#e1ae7c',r:'#b87a63',o:'#342a32',L:'#f5c78b'}
   for(const [y,row] of rows.entries())for(const [x,k]of [...row].entries())if(k!=='.')m.set((p.hand[1]-1+y)*32+p.hand[0]-1+x,colors[k])
  }
  const pouch=pouchMap(p),seed=seedMap(p),order=[...s.order.filter(n=>!['Far hand','Near upper arm','Near forearm','Near hand','Neck','Head','Hair'].includes(n)), 'Seed pouch','Far hand','Near upper arm','Near forearm','Near hand','Planting seed','Neck','Head','Hair'],steps=[]
  for(const l of a.layers)steps.push(...stepsFor(l.id,f,s.layers[l.name]))
  for(const [id,m]of [[pouchId,pouch],[seedId,seed]])steps.push({tool:'timeline.keyframe',args:{assetId,layerId:id,index:f,opacity:1}},...stepsFor(id,f,m))
  for(let k=1;k<order.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index:f,layerId:ids[order[k]],referenceId:ids[order[k-1]],position:'front'}})
  batch(steps);console.log('POSE',i,p.name,pose.contacts.map(c=>c.error))
 }
 go('timeline.clip',{assetId,tag:'plant',direction:'down',loop:false,order:phases.map((_,i)=>old+i)})
 const final=get(assetId),records=[],board=bitmap(phases.length*W,W),bodyBoard=bitmap(phases.length*W,W)
 for(const b of[board,bodyBoard])for(let i=0;i<b.data.length;i+=4)b.data.set([218,214,196,255],i)
 for(let i=0;i<old;i++)assert.deepEqual(e.store.render(final,i).data,e.store.render(a,i).data)
 assert.deepEqual(final.skeleton.bones,a.skeleton.bones)
 const pairs=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']]
 let maxLengthDrift=0,maxContactError=0,actualRelease=0
 for(const[i,p]of phases.entries()){
  const f=old+i,pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j])),im=e.store.render(final,f),pouch=e.store.render(final,f,pouchId),seed=e.store.render(final,f,seedId),owner=new Map,body=bitmap(W,W),equipmentBody=bitmap(W,W)
  assert.deepEqual(pouch.data,mapImage(pouchMap(p)).data);assert.deepEqual(seed.data,mapImage(seedMap(p)).data)
  for(const id of final.frames[f].layerOrder){const img=e.store.render(final,f,id);for(const k of setPixels(img))owner.set(k,id);if(id!==seedId)blit(equipmentBody,img,0,0);if(![pouchId,seedId].includes(id))blit(body,img,0,0)}
  for(const n of ['Near boot','Far boot'])assert.deepEqual(e.store.render(final,f,roles[n]).data,e.store.render(final,old,roles[n]).data)
  for(const[u,v]of pairs){const actual=Math.hypot(j[u].x-j[v].x,j[u].y-j[v].y),base=Math.hypot(points[u][0]-points[v][0],points[u][1]-points[v][1]);maxLengthDrift=Math.max(maxLengthDrift,Math.abs(actual-base));assert.ok(Math.abs(actual-base)<1e-8)}
  maxContactError=Math.max(maxContactError,...pose.contacts.map(x=>x.error));assert.ok(pose.contacts.every(x=>x.error<1e-8))
  assert.ok(Math.hypot(j[holder].x-p.hand[0],j[holder].y-p.hand[1])<1e-8)
  for(const side of['near','far'])assert.ok(Math.hypot(j[side+'-foot'].x-points[side+'-foot'][0],j[side+'-foot'].y-points[side+'-foot'][1])<1e-8)
  const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([i])=>i)),pouchCells=mine(pouchId),farPalm=mine(roles['Far hand']),nearPalm=mine(roles['Near hand']),seedCells=mine(seedId)
  assert.ok(touch(pouchCells,farPalm),'Lost actual pouch grip '+p.name)
  const bodyComp=components(setPixels(body)),toolComp=components(setPixels(equipmentBody));assert.equal(bodyComp.length,1,'Body detached '+p.name);assert.equal(toolComp.length,1,'Pouch detached '+p.name)
  if(p.seed==='held')assert.ok(touch(seedCells,nearPalm),'Held seed lost contact '+p.name)
  if(p.seed==='release'){assert.ok(touch(seedCells,nearPalm),'No visible release contact');assert.ok(seedCells.has(30*32+27),'No visible planting contact');actualRelease++}
  assert.equal(p.event==='plant_seed',p.seed==='release');assert.equal(seedCells.size>0,!!p.seed)
  assert.ok(![...setPixels(im)].some(k=>im.data[k*4+3]!==255))
  const b=bounds(im);assert.ok(b.x>=1&&b.y>=1&&b.x+b.w<=31&&b.y+b.h<=31,p.name+' edge')
  records.push({frame:f,...p,hash:hashImage(im),bounds:b,bodyComponents:bodyComp,equipmentBodyComponents:toolComp,seedPixels:seedCells.size,visibleSeedCoordinates:[...seedCells].map(k=>[k%32,Math.floor(k/32)]),visiblePouchPixels:pouchCells.size,visiblePalmPixels:[nearPalm.size,farPalm.size],contacts:pose.contacts,solved:j})
  put('frame-'+i+'.png',png(im));put('body-'+i+'.png',png(body));blit(board,im,i*32,0);blit(bodyBoard,body,i*32,0)
  console.log('QA',i,p.name,'pouch',pouchCells.size,'seed',seedCells.size,'body',bodyComp,'pouch+body',toolComp)
 }
 assert.equal(actualRelease,1);assert.equal(records[0].hash,records.at(-1).hash)
 const result=data(go('project.export_file'));put('plant.spriteforge',result)
 const reopen=call('project.import_file',{data:result.toString('base64')}).id,again=e.store.load(reopen).p.assets[assetId]
 for(const r of records)assert.equal(hashImage(e.store.render(again,r.frame)),r.hash)
 for(const[d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),originals[d])
 put('plant-1x.png',png(board));put('plant-4x.png',png(resize(board,board.w*4,board.h*4)));put('body-study-4x.png',png(resize(bodyBoard,bodyBoard.w*4,bodyBoard.h*4)))
 put('plant-godot.zip',data(go('export.engine',{ids:[assetId],engine:'godot'})));put('plant-sheet.zip',data(go('export.asset',{assetId,tag:'plant',format:'sheet',columns:7})))
 put('proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(result),assetId,pouchId,seedId,sourceIds,sourceProtected:true,oldDuplicateFramesExact:old,portableReopenExact:true,restOffsetsExact:true,bootMasksExact:true,maxLengthDrift,maxContactError,actualRelease,scope:'Front native planting animation with separate editable pouch and seed, one visible release/contact, planted feet. No gameplay simulation.',records},null,2))
 console.log('COMPLETE',assetId,sha(result))
}finally{e.store.db.close()}
