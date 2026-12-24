import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {art as skin,palette} from './artist-model.mjs'
const here=new URL('./',import.meta.url),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const source=read('styled-neutral.spriteforge'),neutral=JSON.parse(read('proof.json')),motionBytes=read('../framing/walk-proof.json'),motion=JSON.parse(motionBytes);assert.equal(sha(source),neutral.projectHash)
const e=new Engine(':memory:'),call=(tool,args={})=>{const c=e.call(tool,args);assert.ok(c.ok,tool+JSON.stringify(c.error));return c.result},projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(tool,args={})=>call(tool,{projectId,...args}),inspect=id=>go('asset.inspect',{assetId:id}).asset,render=(assetId,frame=0,layerId)=>data(go('render.preview',{assetId,frame,...(layerId?{layerId}:{})})),batch=steps=>{for(let n=0;n<steps.length;n+=100)go('workflow.batch',{steps:steps.slice(n,n+100)})}
const cardinal=['down','up','right','left'],dirs=Object.keys(motion.directionYaw)
const canonicalRecord=d=>neutral.records[d]
const expectedBitmap=m=>{const b=bitmap(32,32);for(const [i,c]of m)b.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return b}
function drawSteps(assetId,layerId,frame,points){
 const steps=[{tool:'timeline.cel',args:{assetId,layerId,index:frame,op:'clear'}}]
 for(let y=0;y<32;y++)for(let x=0;x<32;){
  const color=points.get(y*32+x);if(!color){x++;continue}
  let n=x+1;while(n<32&&points.get(y*32+n)===color)n++
  steps.push({tool:'draw.stroke',args:{assetId,layerId,frame,kind:'pencil',points:[[x,y],[n-1,y]],color}});x=n
 }
 return steps
}
function visibleSole(s,pose,d){
 const result={}
 for(const side of ['left','right']){
  const info=pose.views[d].contacts[side],alias=Object.keys(s.physicalAliases).find(k=>s.physicalAliases[k]===side+'-foot'),role=alias.startsWith('near')?'Near boot':'Far boot'
  const [ex,ey]=info.local,marker=info.native,owner=s.owner.get(marker[1]*32+marker[0])??null
  // This is the explicit physical sole point quantized to a real owned native
  // boot pixel, not a guessed bounding-box foot or invisible contact.
  const visible=owner===role
  result[side]={planted:info.planted,expected:info.local,native:marker,physicalWorld:info.world,nativeWorld:visible?info.nativeWorld:null,owner,expectedRole:role,visible,reason:visible?null:owner?'occluded-or-other-surface':'no-pixel-at-exact-native-sole'}
 }
 return result
}
try{
 const oldSources=Object.fromEntries(neutral.order.map(d=>[d,{asset:inspect(neutral.group[d]),hash:sha(render(neutral.group[d])),layers:Object.fromEntries(inspect(neutral.group[d]).layers.map(l=>[l.name,sha(render(neutral.group[d],0,l.id))]))}]))
 const records={},views={},artIds={}
 const sheet=bitmap(8*32,dirs.length*32);for(let i=0;i<sheet.data.length;i+=4)sheet.data.set([218,214,196,255],i)
 for(const [di,d]of dirs.entries()){
  const id=neutral.group[d],assetId=go('asset.duplicate',{assetId:id,name:'Native-cluster herbalist Walk '+d}).assetId
  const a=inspect(assetId),layers=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),restOrder=a.layers.map(l=>l.name)
  const rest=canonicalRecord(d).solvedJoints
  assert.equal(sha(render(assetId)),canonicalRecord(d).hash)
  go('timeline.frame',{assetId,index:0,action:'update',tag:'idle',duration:200})
  for(const f of motion.frames){const index=f.index+1;go('timeline.frame',{assetId,index:index-1,action:'insert'});go('timeline.frame',{assetId,index,action:'update',tag:'walk',duration:motion.frameMs})}
  const rows=[]
  for(const f of motion.frames){
   const frame=f.index+1,s=skin(d,f.rig),target={}
   assert.equal(s.connected.length,1,d+' pose '+f.index+' disconnected');assert.equal(s.outside.length,0,d+' pose '+f.index+' cropped')
   for(const [alias,physical]of Object.entries(s.physicalAliases)){target[alias]=f.views[d].physicalJoints[physical].screen.map(Math.round);assert.deepEqual(target[alias],f.views[d].nativeJoints[physical])}
   const poseSteps=[]
   for(const bone of a.skeleton.bones){const current=target[bone.id],parent=bone.parentId?target[bone.parentId]:[0,0],delta=current.map((v,i)=>v-parent[i]-bone.offset[i]);poseSteps.push({tool:'skeleton.pose',args:{assetId,index:frame,boneId:bone.id,x:delta[0],y:delta[1],degrees:0}})}
   batch(poseSteps)
   const steps=[],celLayers=[]
   for(const l of a.layers){const current=decode(render(assetId,frame,l.id)),want=s.layers[l.name],desired=expectedBitmap(want)
    if(current.data.equals(desired.data))continue
    assert.ok(!['Head','Hair'].includes(l.name),'Rigid head source unexpectedly needs a cel '+d+' '+frame+' '+l.name);celLayers.push(l.name);steps.push(...drawSteps(assetId,l.id,frame,want))
   }
   if(s.order.join('|')!==restOrder.join('|'))for(let j=1;j<s.order.length;j++)steps.push({tool:'timeline.layer_order',args:{assetId,index:frame,layerId:layers[s.order[j]],referenceId:layers[s.order[j-1]],position:'front'}})
   batch(steps)
   const bytes=render(assetId,frame),im=decode(bytes),expected=expectedBitmap(new Map([...s.composite].map(([i,x])=>[i,x.c])))
   assert.deepEqual(im.data,expected.data,d+' frame '+frame+' expected composite')
   for(const l of a.layers)assert.deepEqual(decode(render(assetId,frame,l.id)).data,expectedBitmap(s.layers[l.name]).data,d+' '+frame+' '+l.name)
   const solved=Object.fromEntries(go('skeleton.inspect_pose',{assetId,index:frame}).joints.map(j=>[j.boneId,[j.x,j.y]]));assert.deepEqual(solved,target)
   assert.equal(sha(render(assetId)),canonicalRecord(d).hash)
   const eye=Object.entries(s.eyeMarkers).filter(([k])=>k.endsWith('eye')).map(([name,v])=>({name,...v})),sole=visibleSole(s,f,d)
   rows.push({frame,tag:'walk',position:f.index,phase:f.phase,duration:motion.frameMs,hash:sha(bytes),bounds:bounds(im),joints:solved,physicalAliases:s.physicalAliases,celLayers,headMarkers:s.eyeMarkers,visibleLayerPixels:s.visibleCounts,connected:s.connected,clipped:s.outside,sole,depthTrim:s.trimmed})
   blit(sheet,im,f.index*32,di*32)
   put(d+'-walk-'+f.index+'.png',bytes)
  }
  go('timeline.clip',{assetId,tag:'idle',direction:d,loop:true,order:[0]})
  go('timeline.clip',{assetId,tag:'walk',direction:d,loop:true,order:[1,2,3,4,5,6,7,8]})
  const final=inspect(assetId);assert.equal(final.frames.length,9);assert.equal(final.skeleton.bindings.length,16);assert.deepEqual(final.skeleton,a.skeleton)
  records[d]={assetId,restHash:canonicalRecord(d).hash,frames:[{frame:0,tag:'idle',duration:200,hash:canonicalRecord(d).hash},...rows],clips:final.clips,anchor:final.anchor,pivot:final.pivot,projectedVelocity:motion.frames[0].views[d].projectedVelocity,physicalAliases:rows[0].physicalAliases}
  artIds[d]=assetId;views[d]={kind:'asset',assetId}
  console.log('DONE',d,assetId,'8 exact actual cells, visible support samples',rows.reduce((n,r)=>n+Object.values(r.sole).filter(c=>c.planted&&c.visible).length,0))
 }
 const group=go('character.create_direction_set',{name:'Native-cluster herbalist eight Walk',views,directionCount:8}).directionSet.members
 for(const d of dirs){records[d].assetId=group[d];for(const r of records[d].frames)assert.equal(sha(render(group[d],r.frame)),r.hash)}
 const directional=go('character.export_direction_set',{assetId:group.down,tags:['idle','walk'],columns:8});put('styled-walk-directional.zip',data(directional))
 const godot=go('export.engine',{ids:Object.values(group),engine:'godot'});put('styled-walk-godot.zip',data(godot))
 const project=data(go('project.export_file'));put('styled-walk.spriteforge',project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(const [d,r]of Object.entries(records))for(const f of r.frames)assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:r.assetId,frame:f.frame}))),f.hash)
 for(const [d,v]of Object.entries(oldSources)){const id=neutral.group[d];assert.deepEqual(inspect(id),v.asset);assert.equal(sha(render(id)),v.hash);for(const l of v.asset.layers)assert.equal(sha(render(id,0,l.id)),v.layers[l.name])}
 for(const [d,v]of Object.entries(neutral.baseline)){assert.equal(sha(render(v.id)),v.sha);for(const l of inspect(v.id).layers)assert.equal(sha(render(v.id,0,l.id)),v.layers[l.name])}
 const contact={}
 for(const [d,r]of Object.entries(records)){
  const intervals=[{side:'left',start:0,end:4},{side:'right',start:4,end:8}],reports=[]
  for(const i of intervals){const rows=r.frames.filter(f=>f.tag==='walk'&&f.position>=i.start&&f.position<=i.end),items=rows.map(f=>({position:f.position,...f.sole[i.side]}));if(i.end===8){const f=r.frames.find(x=>x.tag==='walk'&&x.position===0),old=f.sole[i.side],loop=motion.loopBoundary.views[d].contacts[i.side];assert.deepEqual(old.native,loop.native);items.push({...old,position:8,planted:loop.planted,physicalWorld:loop.world,nativeWorld:old.visible?loop.nativeWorld:null,reusedActualFrame:1})}const known=items.filter(x=>x.visible&&x.planted),start=known[0]?.nativeWorld
   reports.push({...i,samples:items.length,visibleSamples:known.length,unknownSamples:items.length-known.length,maxVisibleMarkerDrift:known.length>=2?Math.max(...known.map(x=>Math.hypot(x.nativeWorld[0]-start[0],x.nativeWorld[1]-start[1]))):null,items})
  }
  contact[d]=reports
 }
 put('walk-native-1x.png',png(sheet));put('walk-native-4x.png',png(resize(sheet,sheet.w*4,sheet.h*4)))
 put('walk-art-proof.json',JSON.stringify({sourceHash:sha(source),motionProofHash:sha(motionBytes),projectHash:sha(project),sourceProtected:true,portableReopenExact:true,cardinal,dirs,group,artIds,records,contact,frameMs:motion.frameMs,frameCount:motion.frameCount,palette,exportMetadata:directional.metadata,godotMetadata:godot.metadata,scope:'64 native Walk cels and 8 original Idle, eight directions. Explicit uniform anchor reframe [16,28]. Fixed physical identity per direction, rigid translated head and hair without cel overrides, pose-specific native limb contours and draw order. Sole marker actual boot pixel owner; occluded samples unknown. Native frame-onset contact only; not universal 3D deformation.'},null,2))
 console.log('FINISHED',JSON.stringify(group))
}finally{e.store.db.close()}
