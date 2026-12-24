// One actual physical left elbow bend projected to native authored FK+cel.
// No rigid 2D bitmap rotation claim and no new animation clips.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
import {canonical,leftElbowFlex,projectRig,directionYaw} from '../canonical-rig.mjs'
import {skin} from './skin-model.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const src=read('canonical-skin.spriteforge'),proof=JSON.parse(read('proof.json'));assert.equal(sha(src),proof.projectHash)
const e=new Engine(':memory:'),call=(tool,args={})=>{const c=e.call(tool,args);assert.ok(c.ok,tool+JSON.stringify(c.error));return c.result},projectId=call('project.import_file',{data:src.toString('base64')}).id,go=(tool,args={})=>call(tool,{projectId,...args}),inspect=id=>go('asset.inspect',{assetId:id}).asset,render=(assetId,frame=0,layerId)=>data(go('render.preview',{assetId,frame,...(layerId?{layerId}:{})})),batch=steps=>{for(let n=0;n<steps.length;n+=100)go('workflow.batch',{steps:steps.slice(n,n+100)})}
try{
 // Facing left exposes anatomical left arm as camera-near; one visible pose.
 const d='left',orig=proof.group[d],srcAsset=inspect(orig),oldHash=sha(render(orig));assert.equal(oldHash,proof.records[d].hash)
 const copy=go('asset.duplicate',{assetId:orig,name:'Canonical left elbow 45° fit demo'}).assetId
 const a=inspect(copy),posedPhysical=leftElbowFlex(canonical,45),p=projectRig(directionYaw[d],posedPhysical),target=skin(d,posedPhysical)
 const nearAlias=Object.keys(p.aliases).find(k=>p.aliases[k]==='left-hand');assert.equal(nearAlias,'near-hand')
 const old=proof.records[d].solvedJoints[nearAlias],to=p.physicalJoints['left-hand'].screen.map(Math.round)
 go('timeline.frame',{assetId:copy,index:0,action:'duplicate'})
 // Native FK translation reflects the projected 3D position. Re-authored
 // forearm/hand contour follows that endpoint without aliasy rigid rotation.
 go('skeleton.pose',{assetId:copy,index:1,boneId:nearAlias,x:to[0]-old[0],y:to[1]-old[1],degrees:0})
 const steps=[],changedLayers=[]
 const layerIds=Object.fromEntries(a.layers.map(l=>[l.name,l.id]))
 for(const l of a.layers){
  const oldIm=decode(render(copy,1,l.id)),want=target.layers[l.name],im=bitmap(32,32)
  for(const [i,c]of want)im.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4)
  if(oldIm.data.equals(im.data))continue
  changedLayers.push(l.name)
  steps.push({tool:'timeline.cel',args:{assetId:copy,index:1,layerId:l.id,op:'clear'}})
  for(const [i,color]of want)steps.push({tool:'draw.stroke',args:{assetId:copy,frame:1,layerId:l.id,kind:'pencil',points:[[i%32,Math.floor(i/32)]],color}})
 }
 if(target.order.join('|')!==a.layers.map(l=>l.name).join('|')){
  for(let j=1;j<target.order.length;j++)steps.push({tool:'timeline.layer_order',args:{assetId:copy,index:1,layerId:layerIds[target.order[j]],referenceId:layerIds[target.order[j-1]],position:'front'}})
 }
 batch(steps)
 const posed=render(copy,1),im=decode(posed),expected=bitmap(32,32)
 for(const [i,{c}]of target.composite)expected.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4)
 assert.deepEqual(im.data,expected.data)
 const joints=Object.fromEntries(go('skeleton.inspect_pose',{assetId:copy,index:1}).joints.map(j=>[j.boneId,[j.x,j.y]]))
 for(const [alias,physical]of Object.entries(p.aliases))assert.deepEqual(joints[alias],p.physicalJoints[physical].screen.map(Math.round))
 assert.equal(sha(render(copy)),oldHash);assert.equal(sha(render(orig)),oldHash)
 const project=data(go('project.export_file'));put('elbow-skin-demo.spriteforge',project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(let i=0;i<2;i++)assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:copy,frame:i}))),sha(render(copy,i)))
 const board=bitmap(76,32);for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
 blit(board,decode(render(copy)),3,0);blit(board,im,41,0)
 put('elbow-1x.png',png(board));put('elbow-4x.png',png(resize(board,board.w*4,128)))
 put('elbow-proof.json',JSON.stringify({sourceHash:sha(src),sourceUnchanged:true,assetId:copy,direction:d,physicalPose:'left elbow 45°',nativeAlias:nearAlias,handBefore:old,nativeHandTarget:to,actualHand:joints[nearAlias],allProjectedJointsExact:true,nativeChangedLayers:changedLayers,neutralHash:oldHash,posedHash:sha(posed),projectHash:sha(project),portableReopenExact:true,connectedComponents:target.connected,outsidePixels:target.outside,limitation:'Manual projected FK target and native redraw of a single pose, not automatic 3D rig deformation or a playback clip.'},null,2))
 console.log({old,to,changedLayers,connected:target.connected,outside:target.outside})
}finally{e.store.db.close()}
