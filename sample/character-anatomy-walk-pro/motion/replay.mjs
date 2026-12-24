import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {framePlacements} from '../../../core/layer-placement.js'
import {solveSkeleton} from '../../../core/skeleton.js'
const here=new URL('./',import.meta.url),art=new URL('../art/',here),old=new URL('../../character-animation-original-pro/motion/',here)
const read=(dir,name)=>readFileSync(new URL(name,dir)),put=(name,v)=>writeFileSync(new URL(name,here),v),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const manifest=JSON.parse(read(art,'proof.json')),previous=JSON.parse(read(old,'proof.json'))
const palette=manifest.palette,dirs=['down','up','right','left'],tags=['idle','walk','run','water'],vector={down:[0,1],up:[0,-1],right:[1,0],left:[-1,0]},speed={walk:24,run:2/.065}
const e=new Engine(':memory:'),call=(tool,args={})=>{let r=e.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result}
const projectId=call('project.import_file',{data:read(art,'worker-original.spriteforge').toString('base64')}).id
const oldId=call('project.import_file',{data:read(old,'worker-motion.spriteforge').toString('base64')}).id
const go=(tool,args={})=>call(tool,{projectId,...args})
const inspect=assetId=>go('asset.inspect',{assetId}).asset
const render=(assetId,frame=0,layerId)=>data(go('render.preview',{assetId,frame,...(layerId?{layerId}:{})}))
const layerToBone={'thigh':'thigh','shin':'shin','boot':'foot','upper sleeve':'upper-arm','forearm':'forearm','glove':'hand'}
const short=n=>n[0].toUpperCase()+n.slice(1)
function snap(n){return Math.round(n+1e-8)}
function nearestPoint(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy
 const t=length?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)):0
 const center=[a[0]+dx*t,a[1]+dy*t]
 return {distance:Math.hypot(p[0]-center[0],p[1]-center[1]),t,center}
}
// Continuous, crisp 1px outer silhouette; split at projected native joint into
// separately editable thigh/shin or upper sleeve/forearm. No antialiasing.
// Exact per-pose FK drawing intentionally avoids donor rotation aliasing and
// permits top-down projection shortening. Bone joints remain inspectable.
function strip(a,b,c,near,kind,dir){
 const cells=new Map,parts=[new Map,new Map],isArm=kind==='arm'
 const P=[a,b,c].map(v=>v.map(snap))
 const radius=isArm?[1.6,1.45,1.2]:[2.0,1.7,1.5]
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const f=nearestPoint([x,y],P[0],P[1]),g=nearestPoint([x,y],P[1],P[2])
  const r1=radius[0]+(radius[1]-radius[0])*f.t,r2=radius[1]+(radius[2]-radius[1])*g.t
  const a1=f.distance-r1,a2=g.distance-r2
  if(Math.min(a1,a2)>.15)continue
  // Explicit seam priority keeps knee pixel pair continuous.
  const i=a2<a1?1:0,F=i?g:f
  cells.set(y*32+x,{i,F})
 }
 const color=(x,y,data)=>{
  // Do not outline the internal joint; only the continuous segment silhouette.
  const edge=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx<0||x+dx>31||y+dy<0||y+dy>31||!cells.has((y+dy)*32+x+dx))
  if(edge)return 'd'
  const dx=x-data.F.center[0]
  if(isArm){if(data.i&&data.F.t>.56)return near?'p':'k';return near?(dx<-.15?'l':'m'):(dx<0?'m':'g')}
  return near?(dx<-.15?'f':'e'):(dx<-.15?'e':'s')
 }
 for(const [i,v]of cells){parts[v.i].set(i,color(i%32,Math.floor(i/32),v))}
 return parts
}
function rowsAt(rows,x,y){const result=new Map;for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){const k=rows[j][i];if(k!=='.'&&x+i>=0&&x+i<32&&y+j>=0&&y+j<32)result.set((y+j)*32+x+i,k)}return result}
function bootAt(ankle,near,d){
 const [x,y]=ankle.map(snap),side=d==='right'||d==='left'
 const h=near?'b':'h',k=near?'k':'b'
 if(side){
  const rows=['.ddd..','d'+k+h+'hd.','d'+h+'hhbd','.ddddd']
  if(d==='left')return rowsAt(rows.map(r=>r.split('').reverse().join('')),x-3,y-1)
  return rowsAt(rows,x-2,y-1)
 }
 return rowsAt(['.ddd.','d'+k+h+'hd','d'+h+'hbd','.dddd'],x-2,y-1)
}
function canAt(hand,d,pos){
 const [x,y]=hand.map(snap),tilt=pos===2||pos===3
 const rows=tilt?['.ddd.....','.d.td....','dttedd...','dtefddd..','dttfedddd','dfeggd.dd','.ddddd...']:['.ddd.....','.d.td..dd','dttedd.dd','dtefdddd.','dttfed...','dfeggd...','.ddddd...']
 return (d==='left'||d==='up')?rowsAt(rows.map(r=>r.split('').reverse().join('')),x-6,y-1):rowsAt(rows,x-2,y-1)
}
function handAt(hand,near){
 const [x,y]=hand.map(snap);return rowsAt(['.d.','d'+(near?'p':'k')+'d','d'+(near?'k':'b')+'d','.d.'],x-1,y-1)
}
function stance(d,tag,pos){
 const c=manifest.coords[d],side=d==='right'||d==='left',bob=tag==='idle'?[0,-1,0,0][pos]:tag==='walk'?[0,0,-1,0,0,0,-1,0][pos]:tag==='run'?[0,-1,-2,0,0,-1,-2,0][pos]:[0,0,-1,-1,0,0][pos]
 const pose={head:[c.head[0],c.head[1]+bob],torso:[c.torso[0],c.torso[1]+bob],hips:[c.torso[0],20+bob]}
 for(const s of ['far','near']){
  const near=s==='near',sc=c[s],q=(pos+(near?0:4))%8
  let hip=[sc.hip[0],sc.hip[1]-1+bob],ankle=[...sc.ankle],knee=[...sc.knee],shoulder=[sc.shoulder[0],sc.shoulder[1]+bob],hand=[...sc.hand],elbow=[...sc.elbow]
  if(tag==='walk'||tag==='run'){
   const run=tag==='run',step=run?2:2.28
   if(!side){
    const base=d==='down'?27:23
    const yy=d==='down'?[base,base-step,base-2*step,23,24,25,26,26.5]:[base,base+step,base+2*step,27.5,26.5,25.5,24.5,23.5]
    ankle=[sc.ankle[0],yy[q]-(run&&q>=3?1:0)]
    knee=[hip[0]+(q===3||q===4?(near?-1:1):0),Math.max(hip[1]+1.2,(hip[1]+ankle[1])/2)]
    hand=[sc.hand[0],23+[0,1,0,-1,-2,-1,0,0][q]+bob]
    elbow=[sc.elbow[0],(shoulder[1]+hand[1])/2]
   }else{
    const x=d==='right'?1:-1,base=19+(near?1:0)
    const xx=[base,base-step,base-2*step,base-3*step,base-3*step+.6,base-2*step,base-step,base-.8]
    const footX=d==='right'?xx[q]:31-xx[q]
    const footY=(near?27:26)+(q<4?0:[-1,-2,-2,-1][q-4])-(run&&q>=3?1:0)
    ankle=[footX,footY]
    knee=[(hip[0]+ankle[0])/2+x*(q>=3?1:0),(hip[1]+ankle[1])/2]
    const swing=[-2,-1,0,1,2,1,0,-1][q]
    hand=[sc.hand[0]+x*swing,22+bob+(q===0||q===4?-1:0)]
    elbow=[(shoulder[0]+hand[0])/2-x*.7,(shoulder[1]+hand[1])/2]
   }
  }else if(tag==='water'){
   if(side){
    const x=d==='right'?1:-1
    if(near){hand=[(d==='right'?20:11)+x*[0,1,2,2,1,0][pos],21+[0,-1,-2,-2,-1,0][pos]];elbow=[shoulder[0]+x*2,19+bob]}
    else{hand=[sc.hand[0]+x,22+bob];elbow=[(shoulder[0]+hand[0])/2,19+bob]}
   }else{
    if(near){hand=[d==='down'?18:13,21+[0,-1,-2,-2,-1,0][pos]];elbow=[d==='down'?22:10,20+bob]}
    else{hand=[sc.hand[0],23+bob];elbow=[sc.elbow[0],20+bob]}
   }
  }
  pose[s]={hip,knee,ankle,shoulder,elbow,hand}
 }
 return pose
}
function drawMaps(d,pose){
 const maps={}
 for(const s of ['far','near']){
  const near=s==='near',p=pose[s],pre=short(s)+' '
  const [thigh,shin]=strip(p.hip,p.knee,p.ankle,near,'leg',d)
  const [upper,fore]=strip(p.shoulder,p.elbow,p.hand,near,'arm',d)
  Object.assign(maps,{[pre+'thigh']:thigh,[pre+'shin']:shin,[pre+'boot']:bootAt(p.ankle,near,d),[pre+'upper sleeve']:upper,[pre+'forearm']:fore,[pre+'glove']:handAt(p.hand,near)})
 }
 return maps
}
function stepsForMaps(assetId,frame,layers,maps){
 const steps=[]
 for(const [name,points]of Object.entries(maps)){
  const layerId=layers[name]
  steps.push({tool:'timeline.cel',args:{assetId,index:frame,layerId,op:'clear'}})
  for(let y=0;y<32;y++)for(let x=0;x<32;){
   const col=points.get(y*32+x);if(!col){x++;continue}
   let end=x+1;while(end<32&&points.get(y*32+end)===col)end++
   steps.push({tool:'draw.stroke',args:{assetId,layerId,frame,kind:'pencil',points:[[x,y],[end-1,y]],color:palette[col]}})
   x=end
  }
 }
 return steps
}
function batch(steps){for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})}
const look=(assetId,d)=>{
 const a=inspect(assetId),c=manifest.coords[d],root=d==='left'?[15,29]:[16,29]
 const rest={root,hips:[c.torso[0],20],torso:c.torso,head:c.head}
 for(const s of ['near','far']){const k=c[s];Object.assign(rest,{[s+'-thigh']:[k.hip[0],k.hip[1]-1],[s+'-shin']:k.knee,[s+'-foot']:k.ankle,[s+'-upper-arm']:k.shoulder,[s+'-forearm']:k.elbow,[s+'-hand']:k.hand})}
 const bones=new Map(a.skeleton.bones.map(x=>[x.id,x]))
 const steps=[]
 for(const [boneId,pt]of Object.entries(rest)){
  const parent=bones.get(boneId).parentId,origin=parent?rest[parent]:[0,0]
  steps.push({tool:'skeleton.rest_pose',args:{assetId,boneId,offset:pt.map((v,i)=>v-origin[i])}})
 }
 for(const [name,pivot]of Object.entries(manifest.pivots[d])){
  const layerId=a.layers.find(l=>l.name===name).id
  let boneId=a.skeleton.bindings.find(b=>b.layerId===layerId)?.boneId
  if(name==='Watering can')boneId='near-hand'
  steps.push({tool:'skeleton.bind_layer',args:{assetId,layerId,boneId,pivot}})
 }
 batch(steps)
 return rest
}
const oldArt=Object.fromEntries(dirs.map(d=>[d,sha(call('render.preview',{projectId:oldId,assetId:previous.group[d],frame:0}).data)]))
const oldUnmodified=Object.fromEntries(dirs.map(d=>[d,inspect(manifest.assets[d])]))
const donor=go('generator.create_character',{character:'orchard-keeper',motion:'modular-study',facing:'all'}).directionSet.members
const rigged={},contactsByView={},poseRecords={}
try{
 for(const d of dirs){
  const id=manifest.assets[d],rig=go('skeleton.reuse',{assetId:id,templateId:donor[d],tags,name:'Worker V3 motion '+d}).assetId
  const rest=look(rig,d)
  let a=inspect(rig),layers=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),can=layers['Watering can']
  go('layer.update',{assetId:rig,layerId:can,patch:{visible:true}})
  const before=call('asset.inspect',{projectId:oldId,assetId:previous.group[d]}).asset
  assert.deepEqual(a.frames.map(f=>[f.tag,f.duration,f.event]),before.frames.map(f=>[f.tag,f.duration,f.event]))
  poseRecords[d]=[]
  for(const [frame,f]of a.frames.entries()){
   const pos=a.frames.slice(0,frame).filter(x=>x.tag===f.tag).length,pose=stance(d,f.tag,pos)
   const world={root:rest.root,head:pose.head,torso:pose.torso,hips:pose.hips}
   for(const s of ['near','far']){let p=pose[s];Object.assign(world,{[s+'-thigh']:p.hip,[s+'-shin']:p.knee,[s+'-foot']:p.ankle,[s+'-upper-arm']:p.shoulder,[s+'-forearm']:p.elbow,[s+'-hand']:p.hand})}
   const steps=a.skeleton.chains.map(({id:chainId})=>({tool:'skeleton.target',args:{assetId:rig,index:frame,chainId}}))
   for(const bone of a.skeleton.bones){const p=world[bone.id];if(!p){steps.push({tool:'skeleton.pose',args:{assetId:rig,index:frame,boneId:bone.id,x:0,y:0,degrees:0}});continue}
    const parent=world[bone.parentId]??[0,0],origin=rest[bone.parentId]??[0,0],r=rest[bone.id],translation=p.map((v,i)=>v-parent[i]-(r[i]-origin[i]))
    steps.push({tool:'skeleton.pose',args:{assetId:rig,index:frame,boneId:bone.id,x:translation[0],y:translation[1],degrees:0}})
   }
   steps.push({tool:'timeline.layer_order',args:{assetId:rig,index:frame,layerId:can,position:'reset'}},{tool:'timeline.keyframe',args:{assetId:rig,index:frame,layerId:can,opacity:f.tag==='water'?1:0}})
   if(f.tag==='water')steps.push({tool:'timeline.layer_order',args:{assetId:rig,index:frame,layerId:layers['Near glove'],referenceId:can,position:'front'}})
   batch(steps)
   const maps=drawMaps(d,pose);if(f.tag==='water')maps['Watering can']=canAt(pose.near.hand,d,pos)
   batch(stepsForMaps(rig,frame,layers,maps))
   poseRecords[d].push({frame,tag:f.tag,position:pos,pose})
  }
  const contactSpecs=['walk','run'].flatMap(tag=>[[0,'near-foot'],[4,'far-foot']].map(([start,boneId])=>({assetId:rig,tag,boneId,start,end:start+((d==='right'||d==='left')&&tag==='walk'?3:2),velocity:vector[d].map(x=>x*speed[tag]),axis:'xy',tolerance:.01})))
  const validation=go('quality.audit_animation',{assetId:rig,tags,contacts:contactSpecs}).validation
  console.log('CONTACT',d,JSON.stringify(validation.contacts.map(c=>({tag:c.tag,boneId:c.boneId,drift:c.drift,range:[c.start,c.end]}))))
  contactsByView[d]={after:validation.contacts,specs:contactSpecs}
  assert.ok(validation.contacts.every(c=>c.drift<=.01),JSON.stringify(validation.contacts))
  assert.deepEqual(inspect(id),oldUnmodified[d])
  rigged[d]=rig
  console.log('DONE',d,rig)
 }
 const group=go('character.create_direction_set',{name:'Orchard Worker V3 anatomy walk',views:Object.fromEntries(dirs.map(d=>[d,{kind:'asset',assetId:rigged[d]}]))}).directionSet.members
 const duplicate=go('character.duplicate_direction_set',{assetId:group.down,name:'Worker V3 editable copy'}).directionSet.members
 const sheet=bitmap(32*8,32*dirs.length*tags.length),walkComparison=bitmap(32*8,32*dirs.length*2),reports={},visibility={}
 for(const [di,d]of dirs.entries()){
  const a=inspect(group[d]);reports[d]={frames:[],bindings:a.skeleton.bindings.length,anchor:a.anchor,pivot:a.pivot,clips:a.clips};visibility[d]=[]
  for(const [ti,tag]of tags.entries()){
   for(const [pos,frame]of a.frames.flatMap((f,i)=>f.tag===tag?[i]:[]).entries()){
    const bytes=render(group[d],frame),im=decode(bytes),dupe=render(duplicate[d],frame),oldBytes=data(call('render.preview',{projectId:oldId,assetId:previous.group[d],frame}))
    assert.deepEqual(dupe,bytes)
    blit(sheet,im,pos*32,(di*tags.length+ti)*32)
    if(tag==='walk'){blit(walkComparison,decode(oldBytes),pos*32,(di*2)*32);blit(walkComparison,im,pos*32,(di*2+1)*32)}
    const p=e.store.load(projectId).p,aa=p.assets[group[d]],layer=framePlacements(aa,aa.frames[frame])
    const composite=bitmap(32,32),owners=Array(1024).fill(null),isolated={}
    for(const {layer:l,over}of layer){let r=e.store.render(aa,frame,l.id);if(!l.visible||l.opacity*(over.opacity??1)===0)continue
     isolated[l.name]=bounds(r);for(let i=0;i<1024;i++)if(r.data[4*i+3])owners[i]=l.name;blit(composite,r,0,0)}
    assert.deepEqual(composite.data,im.data)
    let visible=Object.fromEntries(a.layers.map(l=>[l.name,owners.filter(x=>x===l.name).length]))
    const joints=solveSkeleton(aa.skeleton,aa.frames[frame]),sole={}
    for(const s of ['far','near']){let name=short(s)+' boot',pix=owners.flatMap((z,i)=>z===name?[[i%32,Math.floor(i/32)]]:[]);let y=Math.max(...pix.map(p=>p[1]));const bottom=pix.filter(p=>p[1]===y);sole[s]=bottom.length?{y,x:bottom.reduce((s,p)=>s+p[0],0)/bottom.length,n:bottom.length}:null}
    const b=bounds(im);assert.ok(b&&b.x>0&&b.y>0&&b.x+b.w<32&&b.y+b.h<32)
    const pose=e.store.load(projectId).p.assets[group[d]].frames[frame]
    reports[d].frames.push({frame,tag,duration:a.frames[frame].duration,event:a.frames[frame].event??null,hash:sha(bytes),bounds:b,maxIK:null,activeIKContacts:0})
    visibility[d].push({frame,tag,position:pos,visible,isolated,sole,footJoints:Object.fromEntries(['near','far'].map(k=>[k,joints.get(k+'-foot')])),celOverrides:Object.keys(pose.overrides).filter(key=>pose.overrides[key].pixels).length})
   }
  }
  assert.deepEqual(inspect(manifest.assets[d]),oldUnmodified[d])
  assert.equal(sha(call('render.preview',{projectId:oldId,assetId:previous.group[d],frame:0}).data),oldArt[d])
 }
 const exported=go('character.export_direction_set',{assetId:group.down,tags,columns:8}),godot=go('export.engine',{ids:Object.values(group),engine:'godot'})
 put('worker-directional.zip',data(exported));put('worker-godot.zip',data(godot))
 const project=data(go('project.export_file'));put('worker-motion.spriteforge',project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(const d of dirs){for(const {frame,hash}of reports[d].frames)assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:group[d],frame}))),hash)}
 const water=bitmap(32*6,32*dirs.length)
 for(const [di,d]of dirs.entries())for(let i=0;i<6;i++)blit(water,decode(render(group[d],12+i)),i*32,di*32)
 put('water-native-1x.png',png(water));put('water-native-4x.png',png(resize(water,water.w*4,water.h*4)))
 put('walk-before-after-1x.png',png(walkComparison));put('walk-before-after-4x.png',png(resize(walkComparison,walkComparison.w*4,walkComparison.h*4)))
 put('motion-native-1x.png',png(sheet));put('motion-comparison-3x.png',png(resize(sheet,sheet.w*3,sheet.h*3)))
 put('proof.json',JSON.stringify({projectId,sourceIds:manifest.assets,group,duplicate,rigged,donor,tags,speed,palette,contactsByView,reports,exportMetadata:exported.metadata,godotMetadata:godot.metadata,interaction:'manual projected FK (no active IK contacts; planted joint & visible pixels measured separately) + native pixel cel overrides and separately bound can',nativeSheet:{w:sheet.w,h:sheet.h},poseRecords,visibility},null,2))
 console.log('FINISHED',JSON.stringify(group))
}finally{e.store.db.close()}
