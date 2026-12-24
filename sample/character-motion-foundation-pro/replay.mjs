import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../core/raster.js'
import {framePlacements} from '../../core/layer-placement.js'
import {solveSkeleton} from '../../core/skeleton.js'
import {stance,dirs,phases,speed,contactSpecs,vectors} from './phase-recipe.mjs'
import {drawMaps,stepsForMaps} from './native-limbs.mjs'
const here=new URL('./',import.meta.url),old=new URL('../character-anatomy-walk-pro/',here)
const read=(dir,name)=>readFileSync(new URL(name,dir)),put=(name,b)=>writeFileSync(new URL(name,here),b)
const sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const art=JSON.parse(read(old,'art/proof.json')),v3=JSON.parse(read(old,'motion/proof.json')),source=read(old,'motion/worker-motion.spriteforge')
const palette=art.palette,e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result}
const projectId=call('project.import_file',{data:source.toString('base64')}).id
const go=(tool,args={})=>call(tool,{projectId,...args}),inspect=assetId=>go('asset.inspect',{assetId}).asset,render=(assetId,frame,layerId)=>data(go('render.preview',{assetId,frame,...(layerId?{layerId}:{})}))
const batch=steps=>{for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})}
const oldViews=Object.fromEntries(dirs.map(d=>[d,inspect(v3.group[d])]))
const oldHashes=Object.fromEntries(dirs.map(d=>[d,oldViews[d].frames.map((_,i)=>sha(render(v3.group[d],i)))]))
const description={phases,poseSource:'Original native projection recipe; no reference artwork used',speed,phaseBob:[0,1,-1,0,0,1,-1,0],directionalPolicy:'Axial planted samples 0–2 and 4–6; side 0–3 and 4–7. Contact measured in world space at frame starts, not both soles fixed Y.',palette}
const plans=Object.fromEntries(dirs.map(d=>[d,phases.map((_,i)=>stance(art.coords,d,i))]))
function setPose(a,d,frame,pose){
 // Actual native FK offsets preserve rig inspection; no active IK claims.
 const world={root:d==='left'?[15,29]:[16,29],head:pose.head,torso:pose.torso,hips:pose.hips}
 for(const s of ['near','far']){const p=pose[s];Object.assign(world,{[s+'-thigh']:p.hip,[s+'-shin']:p.knee,[s+'-foot']:p.ankle,[s+'-upper-arm']:p.shoulder,[s+'-forearm']:p.elbow,[s+'-hand']:p.hand})}
 const steps=a.skeleton.chains.map(({id:chainId})=>({tool:'skeleton.target',args:{assetId:a.id,index:frame,chainId}}))
 for(const bone of a.skeleton.bones){
  if(!world[bone.id]){steps.push({tool:'skeleton.pose',args:{assetId:a.id,index:frame,boneId:bone.id,x:0,y:0,degrees:0}});continue}
  const parent=world[bone.parentId]??[0,0],delta=world[bone.id].map((v,i)=>v-parent[i]-bone.offset[i])
  steps.push({tool:'skeleton.pose',args:{assetId:a.id,index:frame,boneId:bone.id,x:delta[0],y:delta[1],degrees:0}})
 }
 batch(steps)
}
function mapMask(im,c){const map=new Map;for(let i=0;i<im.w*im.h;i++)if(im.data[i*4+3])map.set(i,c);return map}
const dummyColors={'Far thigh':'m','Far shin':'l','Far boot':'v','Near thigh':'r','Near shin':'u','Near boot':'y','Far upper sleeve':'g','Far forearm':'e','Far glove':'f','Near upper sleeve':'o','Near forearm':'s','Near glove':'p','Face':'q','Tunic':'t'}
const walkNative=bitmap(32*8,32*4),dummyNative=bitmap(32*8,32*4),compare=bitmap(32*8,32*8)
function exportWalkBoard(members,board){
 for(const [di,d] of dirs.entries()){
  const a=inspect(members[d]),walk=a.frames.flatMap((f,i)=>f.tag==='walk'?[i]:[]);assert.equal(walk.length,8)
  for(const [pos,frame]of walk.entries())blit(board,decode(render(members[d],frame)),pos*32,di*32)
 }
}
function paintDummy(){
 const dummy=go('character.duplicate_direction_set',{assetId:v3.group.down,name:'V4 native solid-part motion study'}).directionSet.members
 for(const d of dirs){
  const a=inspect(dummy[d]),layers=Object.fromEntries(a.layers.map(l=>[l.name,l.id]))
  // Remove unrelated frames on the separate mannequin, never on V3 or final actor.
  for(let i=a.frames.length-1;i>=0;i--)if(a.frames[i].tag!=='walk')go('timeline.frame',{assetId:a.id,index:i,action:'delete'})
  const x=inspect(a.id);assert.equal(x.frames.length,8)
  for(const name of ['Backpack','Hood','Hair','Watering can'])go('layer.update',{assetId:a.id,layerId:layers[name],patch:{visible:false}})
  for(let pos=0;pos<8;pos++){
   const pose=plans[d][pos];setPose(x,d,pos,pose)
   const maps=drawMaps(d,pose)
   // Actual face and tunic silhouettes rendered under the same rig pose, then
   // flattened to one solid training color each. The original outfit is not reused as detail.
   maps.Face=mapMask(decode(render(a.id,pos,layers.Face)),dummyColors.Face)
   maps.Tunic=mapMask(decode(render(a.id,pos,layers.Tunic)),dummyColors.Tunic)
   for(const [name,map]of Object.entries(maps)){for(const k of map.keys())map.set(k,dummyColors[name])}
   batch(stepsForMaps(a.id,pos,layers,maps,palette))
  }
  console.log('MANNEQUIN',d)
 }
 exportWalkBoard(dummy,dummyNative)
 put('mannequin-walk-1x.png',png(dummyNative));put('mannequin-walk-4x.png',png(resize(dummyNative,dummyNative.w*4,dummyNative.h*4)))
 put('mannequin-directional.zip',data(go('character.export_direction_set',{assetId:dummy.down,tags:['walk'],columns:8})))
 return dummy
}
function visible(a,frame,im){
 const aa=e.store.load(projectId).p.assets[a.id],layers=framePlacements(aa,aa.frames[frame]),owners=Array(1024).fill(null),comp=bitmap(32,32)
 for(const {layer:l,over}of layers){if(!l.visible||l.opacity*(over.opacity??1)===0)continue;const r=e.store.render(aa,frame,l.id);for(let i=0;i<1024;i++)if(r.data[4*i+3])owners[i]=l.name;blit(comp,r,0,0)}
 assert.deepEqual(comp.data,im.data)
 const counts=Object.fromEntries(a.layers.map(l=>[l.name,owners.filter(x=>x===l.name).length]))
 const sole={}
 for(const s of ['far','near']){
  const name=s[0].toUpperCase()+s.slice(1)+' boot',pix=owners.flatMap((z,i)=>z===name?[[i%32,Math.floor(i/32)]]:[]),y=Math.max(...pix.map(p=>p[1])),bottom=pix.filter(p=>p[1]===y)
  sole[s]=bottom.length?{y,x:bottom.reduce((sum,p)=>sum+p[0],0)/bottom.length,n:bottom.length}:null
 }
 const joints=solveSkeleton(aa.skeleton,aa.frames[frame])
 return {visible:counts,sole,footJoints:Object.fromEntries(['far','near'].map(k=>[k,joints.get(k+'-foot')]))}
}
try{
 const dummy=paintDummy()
 // Save actual editable mannequin before applying detailed actor pass.
 put('mannequin-study.spriteforge',data(go('project.export_file')))
 put('phase-study.json',JSON.stringify({...description,dummyColors,dummy,poseRecords:plans},null,2))
 console.log('DUMMY READY',JSON.stringify(dummy))
 const group=go('character.duplicate_direction_set',{assetId:v3.group.down,name:'Orchard Worker V4 phase foundation'}).directionSet.members
 for(const d of dirs){
  const a=inspect(group[d]),layers=Object.fromEntries(a.layers.map(l=>[l.name,l.id]))
  const walk=a.frames.flatMap((f,i)=>f.tag==='walk'?[i]:[]);assert.equal(walk.length,8)
  for(const [pos,frame]of walk.entries()){
   const pose=plans[d][pos];setPose(a,d,frame,pose);batch(stepsForMaps(a.id,frame,layers,drawMaps(d,pose),palette))
  }
  console.log('ACTOR',d)
 }
 const duplicate=go('character.duplicate_direction_set',{assetId:group.down,name:'Worker V4 review copy'}).directionSet.members
 exportWalkBoard(group,walkNative)
 const reports={},visibility={},contactsByView={},summary={},sourceIds=v3.sourceIds
 let changed=0,nonWalkExact=0
 for(const [di,d]of dirs.entries()){
  const a=inspect(group[d]),oldView=oldViews[d],walk=a.frames.flatMap((f,i)=>f.tag==='walk'?[i]:[])
  assert.equal(a.layers.length,18);assert.equal(a.skeleton.bindings.length,18)
  assert.deepEqual(a.frames.map(f=>[f.tag,f.duration,f.event]),oldView.frames.map(f=>[f.tag,f.duration,f.event]))
  assert.deepEqual(a.anchor,oldView.anchor);assert.deepEqual(a.pivot,oldView.pivot)
  const specs=contactSpecs(a.id,d),validation=go('quality.audit_animation',{assetId:a.id,tags:['walk'],contacts:specs}).validation
  contactsByView[d]={specs,after:validation.contacts}
  reports[d]={frames:[],anchor:a.anchor,pivot:a.pivot,bindings:a.skeleton.bindings.length,clips:a.clips};visibility[d]=[]
  for(const [i,f]of a.frames.entries()){
   const bytes=render(a.id,i),im=decode(bytes),hash=sha(bytes),b=bounds(im)
   assert.deepEqual(bytes,render(duplicate[d],i));assert.ok(b&&b.x>0&&b.y>0&&b.x+b.w<32&&b.y+b.h<32)
   if(f.tag!=='walk'){assert.equal(hash,oldHashes[d][i]);nonWalkExact++}
   else {assert.notEqual(hash,oldHashes[d][i]);changed++;const pos=walk.indexOf(i);blit(compare,decode(render(v3.group[d],i)),pos*32,di*64);blit(compare,im,pos*32,di*64+32)}
   for(let p=0;p<im.data.length;p+=4)assert.ok([0,255].includes(im.data[p+3]))
   reports[d].frames.push({frame:i,tag:f.tag,duration:f.duration,event:f.event??null,hash,bounds:b,maxIK:null,activeIKContacts:0})
   const row=visible(a,i,im)
   visibility[d].push({frame:i,tag:f.tag,position:a.frames.slice(0,i).filter(x=>x.tag===f.tag).length,...row,celOverrides:Object.keys(e.store.load(projectId).p.assets[a.id].frames[i].overrides).filter(k=>e.store.load(projectId).p.assets[a.id].frames[i].overrides[k].pixels).length})
  }
  assert.deepEqual(inspect(v3.group[d]),oldView);assert.ok(oldView.frames.every((_,i)=>sha(render(v3.group[d],i))===oldHashes[d][i]))
  // Visible sole measurement using actual topmost rendered boot pixels.
  const vw=visibility[d].filter(r=>r.tag==='walk'),soleMetrics=[]
  for(const spec of specs){
   const leg=spec.boneId.split('-')[0];let first=null,max=0,unmeasurable=[]
   for(let i=spec.start;i<=spec.end;i++){
    const point=vw[i].sole[leg],t=(i-spec.start)*95/1000;if(!point){unmeasurable.push(i);continue}
    const p=[point.x+spec.velocity[0]*t,point.y+spec.velocity[1]*t];first??=p;max=Math.max(max,Math.hypot(p[0]-first[0],p[1]-first[1]))
   }
   soleMetrics.push({leg,start:spec.start,end:spec.end,maxDrift:max,unmeasurable})
  }
  const along=vectors[d],gaps=plans[d].map(p=>Math.abs((p.near.ankle[0]-p.far.ankle[0])*along[0]+(p.near.ankle[1]-p.far.ankle[1])*along[1]))
  summary[d]={soleMetrics,gaps,bootMin:Math.min(...vw.map(r=>r.visible['Far boot']+r.visible['Near boot'])),zeroOneBoot:vw.filter(r=>!r.visible['Far boot']||!r.visible['Near boot']).length,zeroBothThighs:vw.filter(r=>!r.visible['Far thigh']&&!r.visible['Near thigh']).length,headY:plans[d].map(p=>p.head[1])}
  console.log('QA',d,JSON.stringify(summary[d]))
 }
 assert.equal(changed,32);assert.equal(nonWalkExact,72);assert.equal(sha(read(old,'motion/worker-motion.spriteforge')),sha(source))
 const tags=['idle','walk','run','water'],exported=go('character.export_direction_set',{assetId:group.down,tags,columns:8}),godot=go('export.engine',{ids:Object.values(group),engine:'godot'})
 put('worker-directional.zip',data(exported));put('worker-godot.zip',data(godot))
 const project=data(go('project.export_file'));put('worker-motion.spriteforge',project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(const d of dirs)for(const f of reports[d].frames){assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:group[d],frame:f.frame}))),f.hash)}
 put('walk-1x.png',png(walkNative));put('walk-4x.png',png(resize(walkNative,walkNative.w*4,walkNative.h*4)))
 put('walk-before-after-1x.png',png(compare));put('walk-before-after-4x.png',png(resize(compare,compare.w*4,compare.h*4)))
 for(const d of dirs)for(const scale of [1,4])put(d+'-walk-'+scale+'x.gif',data(go('export.asset',{assetId:group[d],tag:'walk',format:'gif',scale})))
 const proof={...description,sourceSha256:sha(source),projectId,group,sourceIds,duplicate,dummy,tags,speed:{walk:speed,run:v3.speed.run},poseRecords:Object.fromEntries(dirs.map(d=>[d,plans[d].map((pose,position)=>({frame:position+4,tag:'walk',position,pose,phase:phases[position]}))])),reports,visibility,contactsByView,summary,changed,nonWalkExact,duplicateExact:true,portableReopenExact:true,exportMetadata:exported.metadata,godotMetadata:godot.metadata}
 put('proof.json',JSON.stringify(proof,null,2));console.log('COMPLETE',JSON.stringify({group,changed,nonWalkExact}))
}finally{e.store.db.close()}
