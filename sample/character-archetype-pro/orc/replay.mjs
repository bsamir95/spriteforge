import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
import {art,palette} from './design.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64'),sourceDir='../../character-stylized-walk-pro/'
const src=read(sourceDir+'art/styled-walk.spriteforge'),sourceProof=JSON.parse(read(sourceDir+'art/walk-art-proof.json')),motion=JSON.parse(read(sourceDir+'framing/walk-proof.json')),physical=structuredClone(canonical);physical.anchor=[16,28]
assert.equal(sha(src),sourceProof.projectHash)
const e=new Engine(':memory:'),call=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:src.toString('base64')}).id,go=(t,args={})=>call(t,{projectId,...args}),inspect=id=>go('asset.inspect',{assetId:id}).asset,render=(assetId,frame=0,layerId)=>data(go('render.preview',{assetId,frame,...(layerId?{layerId}:{})})),batch=steps=>{for(let n=0;n<steps.length;n+=100)go('workflow.batch',{steps:steps.slice(n,n+100)})}
const dirs=Object.keys(motion.directionYaw),board=bitmap(9*32,8*32),neutral=bitmap(8*32,64)
for(const b of [board,neutral])for(let i=0;i<b.data.length;i+=4)b.data.set([218,214,196,255],i)
const expected=m=>{const b=bitmap(32,32);for(const [i,c]of m)b.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return b}
function drawSteps(assetId,layerId,frame,m){const steps=[{tool:'timeline.cel',args:{assetId,layerId,index:frame,op:'clear'}}]
 for(let y=0;y<32;y++)for(let x=0;x<32;){const c=m.get(y*32+x);if(!c){x++;continue}let n=x+1;while(n<32&&m.get(y*32+n)===c)n++;steps.push({tool:'draw.stroke',args:{assetId,layerId,frame,kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}
 return steps}
const base=sourceProof.group,proof={sourceHash:sha(src),motionHash:sha(read(sourceDir+'framing/walk-proof.json')),frames:72,frameMs:motion.frameMs,anchor:[16,28],projectionY:.5,worldVelocity:motion.worldVelocity,records:{},palette,scope:'Eight Idle + sixty-four Walk native editable cels. Canonical physical joint pose / speed / contact geometry preserved; new original silhouette and materials. No new movement clips or automatic 3D art transformation.'}
try{
 const set=go('character.duplicate_direction_set',{assetId:base.down,name:'Original broad orc eight directions'}).directionSet.members
 for(const [di,d] of dirs.entries()){
  const assetId=set[d],sourceId=base[d],before=inspect(sourceId),a=inspect(assetId),roles=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rows=[]
  assert.deepEqual(a.skeleton,before.skeleton);assert.deepEqual(a.clips,before.clips);assert.equal(a.frames.length,9)
  const sourceFrames=before.frames.map((_,i)=>sha(render(sourceId,i)));for(const [i,f] of sourceProof.records[d].frames.entries())assert.equal(sourceFrames[i],f.hash)
  for(const [frame,pose]of [physical,...motion.frames.map(f=>f.rig)].entries()){
   const artPose=art(d,pose);assert.equal(artPose.components.length,1);assert.equal(artPose.outside.length,0)
   const steps=[]
   for(const l of a.layers)steps.push(...drawSteps(assetId,l.id,frame,artPose.layers[l.name]))
   const oldOrder=a.layers.map(l=>l.name)
   // Cel order first set explicitly (source's physical per-pose order is the same).
   for(let i=1;i<artPose.order.length;i++)steps.push({tool:'timeline.layer_order',args:{assetId,index:frame,layerId:roles[artPose.order[i]],referenceId:roles[artPose.order[i-1]],position:'front'}})
   batch(steps)
   const bytes=render(assetId,frame),im=decode(bytes),b=bounds(im);assert.deepEqual(im.data,expected(artPose.composite).data,d+' frame'+frame+' composite')
   for(const l of a.layers)assert.deepEqual(decode(render(assetId,frame,l.id)).data,expected(artPose.layers[l.name]).data)
   const joints=Object.fromEntries(go('skeleton.inspect_pose',{assetId,index:frame}).joints.map(j=>[j.boneId,[j.x,j.y]])),oldJoints=Object.fromEntries(go('skeleton.inspect_pose',{assetId:sourceId,index:frame}).joints.map(j=>[j.boneId,[j.x,j.y]]));assert.deepEqual(joints,oldJoints)
   assert.ok(b.x>=1&&b.y>=1&&b.x+b.w<=31&&b.y+b.h<=32,JSON.stringify({d,frame,b}))
   const tag=frame===0?'idle':'walk',name=d+'-'+tag+'-'+(frame===0?0:frame-1)+'.png',vis={}
   for(const role of artPose.order)vis[role]=[...artPose.owner.values()].filter(x=>x===role).length
   // Native contact marker ownership is inspected independently of bone equality.
   let sole=null
   if(frame>0){sole={};for(const side of ['left','right']){const f=motion.frames[frame-1],info=f.views[d].contacts[side],alias=Object.keys(artPose.physicalAliases).find(k=>artPose.physicalAliases[k]===side+'-foot'),role=alias.startsWith('near')?'Near boot':'Far boot',native=info.native,owner=artPose.owner.get(native[1]*32+native[0])??null;sole[side]={planted:info.planted,expectedRole:role,owner,native,visible:owner===role,nativeWorld:owner===role?info.nativeWorld:null}}}
   rows.push({frame,tag,duration:a.frames[frame].duration,hash:sha(bytes),sourceHash:sourceFrames[frame],bounds:b,joints,visibleLayerPixels:vis,components:artPose.components,sole})
   put(name,bytes);blit(board,im,frame*32,di*32);if(frame===0){blit(neutral,decode(render(sourceId)),di*32,0);blit(neutral,im,di*32,32)}
  }
  const after=inspect(assetId);assert.deepEqual(after.skeleton,before.skeleton);assert.deepEqual(after.clips,before.clips);assert.deepEqual(after.anchor,before.anchor);assert.deepEqual(after.pivot,before.pivot)
  for(const [i,h]of sourceFrames.entries())assert.equal(sha(render(sourceId,i)),h)
  proof.records[d]={assetId,sourceId,frames:rows,clips:after.clips,anchor:after.anchor,pivot:after.pivot,projectedVelocity:sourceProof.records[d].projectedVelocity,layers:after.layers.map(l=>l.name)}
  console.log('NATIVE ORC',d,'9/9 layer+pose exact, source unchanged')
 }
 proof.group=set
 const zip=go('character.export_direction_set',{assetId:set.down,tags:['idle','walk'],columns:8});put('orc-directional.zip',data(zip));proof.exportMetadata=zip.metadata
 const godot=go('export.engine',{ids:Object.values(set),engine:'godot'});put('orc-godot.zip',data(godot))
 const project=data(go('project.export_file'));put('orc.spriteforge',project);proof.projectHash=sha(project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id;for(const r of Object.values(proof.records))for(const f of r.frames){assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:r.assetId,frame:f.frame}))),f.hash);assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:r.sourceId,frame:f.frame}))),f.sourceHash)}
 proof.portableReopenExact=true;proof.sourceProtected=true
 put('walk-1x.png',png(board));put('walk-4x.png',png(resize(board,board.w*4,board.h*4)));put('comparison-1x.png',png(neutral));put('comparison-4x.png',png(resize(neutral,neutral.w*4,neutral.h*4)))
 put('proof.json',JSON.stringify(proof,null,2));console.log('COMPLETE',proof.projectHash)
}finally{e.store.db.close()}
