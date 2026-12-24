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
const originals=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))])),sourceId=sourceIds.right,assetId=go('asset.duplicate',{assetId:sourceId,name:'Native fishing wait and reel / right'}).assetId
const a=get(assetId),old=a.frames.length,roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rest=go('skeleton.inspect_pose',{assetId,index:0}),points=Object.fromEntries(rest.joints.map(j=>[j.boneId,[j.x,j.y]])),aliases=proof.records.right.physicalAliases
const holder='near-hand',support='far-hand',holderChain='near-grip',supportChain='far-grip',nearFoot='near-plant',farFoot='far-plant'
assert.equal(aliases[holder],'right-hand');assert.equal(aliases[support],'left-hand')
// Native separate cel components: handle, tapering cane, slack or extended line, float.
// Every listed coordinate is whole native pixels. Pole projection shortens
// during forward snap; the loaded stance has a longer projected rod.
const P={dark:'#533b2b',wood:'#926b44',light:'#c8a36b',reel:'#374953',metal:'#a6b2ac',line:'#899893',shine:'#d2d0b2',red:'#b55c4e',redDark:'#773e37',white:'#eadac2'}
function add(m,x,y,c){assert.ok(x>=1&&x<=30&&y>=1&&y<=30,'Equipment margin '+x+','+y);m.set(y*32+x,c)}
function segment(a,b){let[x,y]=a,[x2,y2]=b,dx=Math.abs(x2-x),dy=-Math.abs(y2-y),sx=x<x2?1:-1,sy=y<y2?1:-1,err=dx+dy,out=[];for(;;){out.push([x,y]);if(x===x2&&y===y2)break;const e=err*2;if(e>=dy){err+=dy;x+=sx}if(e<=dx){err+=dx;y+=sy}}return out}
function chain(points){return points.flatMap((v,i)=>i===0?[v]:segment(points[i-1],v).slice(1))}
function equipment(p){
 const rod=new Map,line=new Map,bobber=new Map, [hx,hy]=p.hand, [bx,by]=p.float,rodPoints=chain([p.butt,p.hand,p.middle,p.tip]);
 for(let i=0;i<rodPoints.length;i++){const[x,y]=rodPoints[i],thick=i<=5;add(rod,x,y,thick?P.wood:i%5===0?P.dark:P.light);if(thick)add(rod,x,y+1,P.dark)}
 add(rod,hx+1,hy+2,P.reel);add(rod,hx+2,hy+2,P.metal);add(rod,hx+1,hy+3,P.dark)
 const linePoints=chain([p.tip,...p.line,p.float]);for(let i=1;i<linePoints.length;i++){const[x,y]=linePoints[i];add(line,x,y,i%3===0?P.shine:P.line)}
 add(bobber,bx,by,P.white);add(bobber,bx,by+1,P.red);add(bobber,bx-1,by+1,P.redDark);add(bobber,bx,by+2,P.redDark)
 return {rod,line,bobber,rodPoints,linePoints}
}
const phases=[
 // Wait starts at the exact native cast finish. Subtle float motion only.
 {tag:'fish-wait',name:'wait-rest',hip:0,flex:0,hand:[20,20],butt:[18,22],middle:[25,16],tip:[29,14],line:[[29,20],[29,24]],float:[29,27],duration:300},
 {tag:'fish-wait',name:'wait-rise',hip:0,flex:0,hand:[20,20],butt:[18,22],middle:[25,16],tip:[29,14],line:[[29,20],[29,23]],float:[29,26],duration:220},
 {tag:'fish-wait',name:'wait-settle',hip:0,flex:0,hand:[20,20],butt:[18,22],middle:[25,16],tip:[29,14],line:[[29,20],[29,24]],float:[29,27],duration:260},
 {tag:'fish-wait',name:'wait-drift',hip:0,flex:0,hand:[20,20],butt:[18,22],middle:[25,16],tip:[29,14],line:[[29,21],[30,24]],float:[30,27],duration:220},
 // Reel begins at wait-rest, then the far hand actually reaches the reel.
 {tag:'fish-reel',name:'reel-ready',hip:0,flex:0,hand:[20,20],butt:[18,22],middle:[25,16],tip:[29,14],line:[[29,20],[29,24]],float:[29,27],duration:140},
 {tag:'fish-reel',name:'reach-reel',hip:1,flex:1,hand:[20,17],support:[21,18],butt:[18,20],middle:[25,12],tip:[29,8],line:[[29,14],[29,18]],float:[29,21],duration:120},
 {tag:'fish-reel',name:'first-pull',hip:1,flex:1,hand:[20,16],support:[21,17],butt:[18,19],middle:[25,10],tip:[29,6],line:[[29,10],[29,13]],float:[29,17],event:'fishing_reel',duration:140},
 {tag:'fish-reel',name:'wind',hip:1,flex:1,hand:[20,17],support:[21,18],butt:[18,20],middle:[24,11],tip:[28,6],line:[[28,10],[28,13]],float:[28,16],duration:135},
 {tag:'fish-reel',name:'recover',hip:0,flex:0,hand:[20,19],butt:[18,22],middle:[23,12],tip:[24,6],line:[[26,9],[26,12]],float:[26,15],duration:170},
 {tag:'fish-reel',name:'ready-return',hip:0,flex:0,hand:[20,22],butt:[18,24],middle:[25,16],tip:[28,11],line:[[29,15],[29,18]],float:[28,20],duration:210},
]
const mapImage=m=>{const im=bitmap(W,W);for(const[i,c] of m)im.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return im}
const setPixels=im=>new Set(Array.from({length:W*W},(_,i)=>i).filter(i=>im.data[i*4+3]))
function components(values){const s=new Set(values),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(const[a,b]of[[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}out.push(n)}return out.sort((a,b)=>b-a)}
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-W,i+W].some(j=>b.has(j)&&Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W))<=1))
function stepsFor(layerId,index,m){const steps=[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}];for(let y=0;y<32;y++)for(let x=0;x<32;){const c=m.get(y*32+x);if(!c){x++;continue}let n=x+1;while(n<32&&m.get(y*32+n)===c)n++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}return steps}
function skinAt(j){
 const physical=structuredClone(canonical);physical.anchor=[16,28];const cos=Math.cos(Math.PI/6)
 for(const[alias,name]of Object.entries(aliases)){const v=j[alias],orig=physical.joints[name].position,X=orig[0];physical.joints[name].position=[X,v.x-16,(28-X*.5-v.y)/cos]}
 return baseArt('right',physical)
}
try{
 for(const [chainId,upperId,lowerId,endId,bend]of [
  [holderChain,'near-upper-arm','near-forearm',holder,-1],[supportChain,'far-upper-arm','far-forearm',support,1],
  [nearFoot,'near-thigh','near-shin','near-foot',-1],[farFoot,'far-thigh','far-shin','far-foot',1]
 ])go('skeleton.add_chain',{assetId,chainId,upperId,lowerId,endId,bend})
 const rodId=go('layer.create',{assetId,name:'Fishing rod'}).layerId,lineId=go('layer.create',{assetId,name:'Fishing line'}).layerId,bobberId=go('layer.create',{assetId,name:'Fishing bobber'}).layerId,ids={...roles,'Fishing rod':rodId,'Fishing line':lineId,'Fishing bobber':bobberId}
 for(let f=0;f<old;f++)for(const l of [rodId,lineId,bobberId])go('timeline.keyframe',{assetId,layerId:l,index:f,opacity:0})
 for(const [i,p]of phases.entries()){
  const f=old+i;go('timeline.frame',{assetId,index:f-1,action:'insert'})
  go('timeline.frame',{assetId,index:f,action:'update',tag:p.tag,duration:p.duration,...(p.event?{event:p.event}:{})})
  for(const bone of a.skeleton.bones)go('skeleton.pose',{assetId,index:f,boneId:bone.id,x:bone.id==='torso'&&p.flex?1:0,y:bone.id==='hips'?p.hip:bone.id==='torso'?p.flex:0,degrees:0})
  for(const side of ['near','far'])go('skeleton.target',{assetId,index:f,chainId:side+'-plant',target:points[side+'-foot']})
  const footPose=go('skeleton.inspect_pose',{assetId,index:f}).joints
  for(const side of ['near','far'])go('skeleton.pose',{assetId,index:f,boneId:side+'-foot',degrees:-footPose.find(j=>j.boneId===side+'-shin').angle})
  go('skeleton.target',{assetId,index:f,chainId:holderChain,target:p.hand})
  // Can rotates about the palm without changing extent of skin silhouette.
  const elbow=go('skeleton.inspect_pose',{assetId,index:f}).joints.find(j=>j.boneId==='near-forearm')
  go('skeleton.pose',{assetId,index:f,boneId:holder,degrees:-elbow.angle})
  go('skeleton.target',{assetId,index:f,chainId:supportChain,target:p.support??[points['far-hand'][0],points['far-hand'][1]+p.hip]})
  const farElbow=go('skeleton.inspect_pose',{assetId,index:f}).joints.find(j=>j.boneId==='far-forearm')
  go('skeleton.pose',{assetId,index:f,boneId:support,degrees:-farElbow.angle})
  const pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j]));assert.ok(pose.contacts.every(c=>c.error<1e-8),JSON.stringify({p,contacts:pose.contacts}))
  const s=skinAt(j);assert.equal(s.outside.length,0)
  const parts=equipment(p),order=[...s.order.filter(n=>!['Near hand','Neck','Head','Hair',...(p.support?['Far hand']:[])].includes(n)), 'Fishing line','Fishing bobber','Fishing rod','Near hand',...(p.support?['Far hand']:[]),'Neck','Head','Hair'],steps=[]
  for(const l of a.layers)steps.push(...stepsFor(l.id,f,s.layers[l.name]))
  for(const [id,m]of [[rodId,parts.rod],[lineId,parts.line],[bobberId,parts.bobber]])steps.push({tool:'timeline.keyframe',args:{assetId,layerId:id,index:f,opacity:1}},...stepsFor(id,f,m))
  for(let k=1;k<order.length;k++)steps.push({tool:'timeline.layer_order',args:{assetId,index:f,layerId:ids[order[k]],referenceId:ids[order[k-1]],position:'front'}})
  batch(steps);console.log('POSE',i,p.name,pose.contacts.map(c=>c.error))
 }
 for(const tag of ['fish-wait','fish-reel'])go('timeline.clip',{assetId,tag,direction:'right',loop:tag==='fish-wait',order:phases.flatMap((p,i)=>p.tag===tag?[old+i]:[])})
 const final=get(assetId),records=[],board=bitmap(phases.length*W,W),bodyBoard=bitmap(phases.length*W,W)
 for(const b of[board,bodyBoard])for(let i=0;i<b.data.length;i+=4)b.data.set([218,214,196,255],i)
 for(let i=0;i<old;i++)assert.deepEqual(e.store.render(final,i).data,e.store.render(a,i).data)
 assert.deepEqual(final.skeleton.bones,a.skeleton.bones)
 const pairs=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']]
 let maxLengthDrift=0,maxContactError=0
 for(const[i,p]of phases.entries()){
  const f=old+i,pose=go('skeleton.inspect_pose',{assetId,index:f}),j=Object.fromEntries(pose.joints.map(j=>[j.boneId,j])),im=e.store.render(final,f),rod=e.store.render(final,f,rodId),line=e.store.render(final,f,lineId),bobber=e.store.render(final,f,bobberId),owner=new Map,body=bitmap(W,W),parts=equipment(p)
  for(const [actual,m] of [[rod,parts.rod],[line,parts.line],[bobber,parts.bobber]])assert.deepEqual(actual.data,mapImage(m).data)
  for(const id of final.frames[f].layerOrder){const img=e.store.render(final,f,id);for(const k of setPixels(img))owner.set(k,id);if(![rodId,lineId,bobberId].includes(id))blit(body,img,0,0)}
  for(const n of ['Near boot','Far boot'])assert.deepEqual(e.store.render(final,f,roles[n]).data,e.store.render(final,old,roles[n]).data)
  for(const[u,v]of pairs){const actual=Math.hypot(j[u].x-j[v].x,j[u].y-j[v].y),base=Math.hypot(points[u][0]-points[v][0],points[u][1]-points[v][1]);maxLengthDrift=Math.max(maxLengthDrift,Math.abs(actual-base));assert.ok(Math.abs(actual-base)<1e-8)}
  maxContactError=Math.max(maxContactError,...pose.contacts.map(x=>x.error));assert.ok(pose.contacts.every(x=>x.error<1e-8))
  assert.ok(Math.hypot(j[holder].x-p.hand[0],j[holder].y-p.hand[1])<1e-8)
  for(const side of['near','far'])assert.ok(Math.hypot(j[side+'-foot'].x-points[side+'-foot'][0],j[side+'-foot'].y-points[side+'-foot'][1])<1e-8)
  const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([k])=>k)),rodCells=mine(rodId),lineCells=mine(lineId),bobberCells=mine(bobberId),palm=mine(roles['Near hand'])
  assert.ok(touch(rodCells,palm),'Lost actual held hand '+p.name)
  const supportPalm=mine(roles['Far hand']);if(p.support){const reelVisible=new Set([[p.hand[0]+1,p.hand[1]+2],[p.hand[0]+2,p.hand[1]+2],[p.hand[0]+1,p.hand[1]+3]].map(([x,y])=>y*32+x).filter(k=>rodCells.has(k)));assert.ok(touch(reelVisible,supportPalm),'Far hand missed visible reel '+p.name);assert.ok(Math.hypot(j[support].x-p.support[0],j[support].y-p.support[1])<1e-8)}
  assert.equal(components(setPixels(body)).length,1,'Body detached '+p.name)
  const b=bounds(im);assert.ok(b.x>=1&&b.y>=1&&b.x+b.w<=31&&b.y+b.h<=31,p.name+' edge')
  const tipIndex=p.tip[1]*32+p.tip[0],floatIndex=p.float[1]*32+p.float[0]
  assert.ok(rodCells.has(tipIndex),'Tip occluded '+p.name);assert.ok(bobberCells.has(floatIndex),'Float occluded '+p.name)
  const adjacent=(a,b)=>[...a].some(i=>[...b].some(k=>Math.abs(i%32-k%32)<=1&&Math.abs(Math.floor(i/32)-Math.floor(k/32))<=1))
  assert.ok(adjacent(new Set([tipIndex]),lineCells),'Line missing tip '+p.name);assert.ok(adjacent(new Set([floatIndex]),lineCells),'Line missing float '+p.name)
  records.push({frame:f,...p,hash:hashImage(im),rodHash:hashImage(rod),lineHash:hashImage(line),bobberHash:hashImage(bobber),bounds:b,bodyComponents:components(setPixels(body)),visibleRodPixels:rodCells.size,visibleLinePixels:lineCells.size,visibleBobberPixels:bobberCells.size,visiblePalmPixels:palm.size,visibleSupportPalmPixels:supportPalm.size,visibleSupportContact:p.support?touch(rodCells,supportPalm):null,lineLength:parts.linePoints.length-1,contacts:pose.contacts,solved:j})
  put('frame-'+i+'.png',png(im));put('body-'+i+'.png',png(body));blit(board,im,i*32,0);blit(bodyBoard,body,i*32,0)
  console.log('QA',i,p.name,'rod',rodCells.size,'line',lineCells.size,'float',bobberCells.size)
 }
 assert.equal(records.filter(r=>r.event==='fishing_reel').length,1)
 assert.ok(records[6].lineLength<records[5].lineLength)
 const castProof=JSON.parse(read('../fish-right/proof.json'));assert.equal(records[0].hash,castProof.records.at(-1).hash);assert.equal(records[4].hash,castProof.records.at(-1).hash);assert.equal(records.at(-1).hash,castProof.records[0].hash)
 const result=data(go('project.export_file'));put('fish-wait-reel.spriteforge',result)
 const reopen=call('project.import_file',{data:result.toString('base64')}).id,again=e.store.load(reopen).p.assets[assetId]
 for(const r of records)assert.equal(hashImage(e.store.render(again,r.frame)),r.hash)
 for(const[d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),originals[d])
 put('fish-1x.png',png(board));put('fish-4x.png',png(resize(board,board.w*4,board.h*4)));put('body-study-4x.png',png(resize(bodyBoard,bodyBoard.w*4,bodyBoard.h*4)))
 put('fish-godot.zip',data(go('export.engine',{ids:[assetId],engine:'godot'})));for(const tag of ['fish-wait','fish-reel'])put(tag+'-sheet.zip',data(go('export.asset',{assetId,tag,format:'sheet',columns:6})))
 put('proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(result),assetId,rodId,lineId,bobberId,sourceIds,sourceProtected:true,oldDuplicateFramesExact:old,portableReopenExact:true,restOffsetsExact:true,bootMasksExact:true,maxLengthDrift,maxContactError,scope:'Right-facing native fish-wait loop and fish-reel one-shot, same rod/line/bobber; near hand holds throughout, far hand reaches reel on three authored phases, one pull event, exact cast endpoint and return. Local 32px gesture only, no water, fish catch, gameplay or long-range line simulation.',records},null,2))
 console.log('COMPLETE',assetId,sha(result))
}finally{e.store.db.close()}
