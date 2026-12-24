// Append independent authored Run to an isolated copy of matched eight-view
// neutral/Walk/Idle source. Supports later Idle integration via --source and
// --group-proof; existing source clips are preserved exactly.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,decode,resize,bounds} from '../../../core/raster.js'
import {art} from '../../character-stylized-walk-pro/art/artist-model.mjs'
import {clipOrder} from '../../../core/clips.js'
import {frameGameMetadata} from '../../../core/game-metadata.js'
import {makeRun} from './run-cycle.mjs'
const here=new URL('./',import.meta.url),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex')
const arg=key=>{const i=process.argv.indexOf(key);return i<0?undefined:resolve(process.argv[i+1])}
const sourcePath=arg('--source')??new URL('../../character-stylized-walk-pro/art/styled-walk.spriteforge',here),proofPath=arg('--group-proof')??new URL('../../character-stylized-walk-pro/art/walk-art-proof.json',here)
const source=fs.readFileSync(sourcePath),sourceHash=sha(source),sourceProof=JSON.parse(fs.readFileSync(proofPath)),sourceGroup=sourceProof.group
assert.equal(sourceHash,sourceProof.projectHash)
const motion=makeRun(),dirs=Object.keys(motion.directionYaw),e=new Engine(':memory:')
put('run-proof.json',JSON.stringify(motion,null,2)+'\n')
const call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
const pid=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId:pid,...a}),get=id=>e.store.load(pid).p.assets[id],inspect=id=>go('asset.inspect',{assetId:id}).asset,render=(assetId,frame=0,layerId)=>Buffer.from(go('render.preview',{assetId,frame,...(layerId?{layerId}:{})}).data,'base64'),batch=steps=>{for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})}
const image=m=>{const b=bitmap(32,32);for(const [i,c]of m)b.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return b}
const composite=s=>image(new Map([...s.composite].map(([i,v])=>[i,v.c])))
const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]),norm=a=>Math.atan2(Math.sin(a),Math.cos(a)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),rotate=([x,y],t)=>[x*Math.cos(t)-y*Math.sin(t),x*Math.sin(t)+y*Math.cos(t)]
function poseSteps(a,rest,target,index){
 // A nonzero projected limb rotation was tested, but inverse-mapped cel
 // painting aliases diagonally (exact native composite test rejected it).
 // Preserve the already-reviewed native hybrid workflow: exact joint
 // positions plus pose-specific discrete pixel cels, no raster rotation.
 return a.skeleton.bones.map(b=>{
  const p=target[b.id],parent=target[b.parentId]??[0,0],offset=p.map((x,i)=>x-parent[i]-b.offset[i])
  return {tool:'skeleton.pose',args:{assetId:a.id,index,boneId:b.id,x:offset[0],y:offset[1],degrees:0}}
 })
}

function draw(assetId,layerId,index,points){
 const steps=[{tool:'timeline.cel',args:{assetId,layerId,index,op:'clear'}}]
 for(let y=0;y<32;y++)for(let x=0;x<32;){
  const c=points.get(y*32+x);if(!c){x++;continue};let end=x+1
  while(end<32&&points.get(y*32+end)===c)end++
  steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[x,y],[end-1,y]],color:c}});x=end
 }
 return steps
}
const sheet=bitmap(32*8,32*8),comparison=bitmap(32*8,32*8*2),records={},views={},sourceState={}
try{
 for(const [row,d]of dirs.entries()){
  const sourceId=sourceGroup[d],src=get(sourceId);assert.ok(src&&src.width===32&&src.height===32&&src.skeleton.bones.length===16&&src.anchor[0]===.5&&src.anchor[1]===.875)
  assert.ok(!src.frames.some(f=>f.tag==='run'),'Refuse to overwrite an existing Run')
  const oldFrames=src.frames.map((f,i)=>({index:i,tag:f.tag,duration:f.duration,event:f.event??null,hash:sha(render(sourceId,i)),game:frameGameMetadata(src,i)}))
  sourceState[sourceId]={asset:structuredClone(src),frames:oldFrames}
  const walkOrder=clipOrder(src,'walk');assert.equal(walkOrder.length,8)
  for(const [i,index]of walkOrder.entries())blit(comparison,decode(render(sourceId,index)),i*32,row*64)
  const dup=go('asset.duplicate',{assetId:sourceId,name:'Native herbalist Run '+d}),assetId=dup.assetId,a=get(assetId),layers=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),baseCount=a.frames.length
  const rest=Object.fromEntries(go('skeleton.inspect_pose',{assetId,index:0}).joints.map(j=>[j.boneId,[j.x,j.y]]))
  for(const f of oldFrames)assert.equal(sha(render(assetId,f.index)),f.hash)
  for(let i=0;i<8;i++){const frame=baseCount+i;go('timeline.frame',{assetId,index:frame-1,action:'duplicate'});go('timeline.frame',{assetId,index:frame,action:'update',tag:'run',duration:motion.frameMs,...(i===0?{event:'run_contact_left'}:i===4?{event:'run_contact_right'}:{event:''})})}
  const rows=[]
  for(const f of motion.frames){
   const index=baseCount+f.index,s=art(d,f.rig),target=Object.fromEntries(Object.entries(s.physicalAliases).map(([alias,p])=>[alias,f.views[d].nativeJoints[p]]));assert.equal(s.outside.length,0);assert.equal(s.connected.length,1)
   batch(poseSteps(get(assetId),rest,target,index))
   const steps=[],celLayers=[]
   for(const l of a.layers){
    const wanted=image(s.layers[l.name]),actual=decode(render(assetId,index,l.id))
    if(!actual.data.equals(wanted.data)){
     assert.ok(!['Head','Hair'].includes(l.name),d+' head should move rigidly')
     celLayers.push(l.name);steps.push(...draw(assetId,l.id,index,s.layers[l.name]))
    }
   }
   for(let i=1;i<s.order.length;i++)steps.push({tool:'timeline.layer_order',args:{assetId,index,layerId:layers[s.order[i]],referenceId:layers[s.order[i-1]],position:'front'}})
   batch(steps)
   const bytes=render(assetId,index),im=decode(bytes),actual=go('skeleton.inspect_pose',{assetId,index})
   for(const j of actual.joints)assert.ok(dist([j.x,j.y],target[j.boneId])<1e-6, d+' '+index+' '+j.boneId)
   assert.deepEqual(im.data,composite(s).data,d+' actual run composite '+f.index)
   const sole=Object.fromEntries(['left','right'].map(side=>{const c=f.views[d].contacts[side],alias=Object.keys(s.physicalAliases).find(k=>s.physicalAliases[k]===side+'-foot'),role=alias.startsWith('near')?'Near boot':'Far boot',owner=s.owner.get(c.native[1]*32+c.native[0])??null;return [side,{planted:c.planted,visible:owner===role,expectedRole:role,owner,native:c.native,nativeWorld:owner===role?c.nativeWorld:null,continuousWorld:c.world}]}))
   rows.push({frame:index,position:f.index,phase:f.phase,hash:sha(bytes),duration:motion.frameMs,event:get(assetId).frames[index].event??null,bounds:bounds(im),headMarkers:s.eyeMarkers,celLayers,sole,connected:s.connected,clipped:s.outside,rotatedJoints:actual.joints.filter(j=>Math.abs(j.localAngle??j.angle)>1e-8).length,target})
   put(d+'-run-'+f.index+'.png',bytes);blit(sheet,im,f.index*32,row*32);blit(comparison,im,f.index*32,row*64+32)
  }
  go('timeline.clip',{assetId,tag:'run',direction:d,loop:true,order:rows.map(r=>r.frame)})
  const appended=get(assetId)
  for(const f of oldFrames){assert.equal(sha(render(assetId,f.index)),f.hash);const current=appended.frames[f.index];assert.equal(current.tag,f.tag);assert.equal(current.duration,f.duration);assert.equal(current.event??null,f.event);assert.deepEqual(frameGameMetadata(appended,f.index),f.game)}
  for(const clip of src.clips)assert.deepEqual(appended.clips.find(c=>c.tag===clip.tag),clip)
  records[d]={assetId,sourceId,oldFramesExact:true,oldFrames,frames:rows,projectedVelocity:motion.frames[0].views[d].projectedVelocity};views[d]={kind:'asset',assetId}
  console.log('RUN',d,'8 actual native frames, old preserved',baseCount)
 }
 const group=go('character.create_direction_set',{name:'Native herbalist eight Run',views,directionCount:8}).directionSet.members
 for(const [d,r]of Object.entries(records)){r.assetId=group[d];for(const f of [...r.oldFrames,...r.frames])assert.equal(sha(render(group[d],f.index??f.frame)),f.hash)}
 const tags=[...new Set(get(group.down).frames.map(f=>f.tag))]
 const zip=go('character.export_direction_set',{assetId:group.down,tags,columns:8});put('run-directional.zip',Buffer.from(zip.data,'base64'))
 for(const engine of ['godot','phaser']){const r=go('export.engine',{ids:Object.values(group),engine});put('run-'+engine+'.zip',Buffer.from(r.data,'base64'))}
 const exported=Buffer.from(go('project.export_file').data,'base64');put('run.spriteforge',exported);const reopened=call('project.import_file',{data:exported.toString('base64')}).id
 for(const [d,r]of Object.entries(records))for(const f of [...r.oldFrames,...r.frames]){const bytes=Buffer.from(call('render.preview',{projectId:reopened,assetId:r.assetId,frame:f.index??f.frame}).data,'base64');assert.equal(sha(bytes),f.hash)}
 for(const [id,s]of Object.entries(sourceState)){assert.deepEqual(get(id),s.asset);for(const f of s.frames)assert.equal(sha(render(id,f.index)),f.hash)}
 assert.equal(sha(fs.readFileSync(sourcePath)),sourceHash)
 put('run-native-1x.png',png(sheet));put('run-native-4x.png',png(resize(sheet,sheet.w*4,sheet.h*4)));put('run-walk-comparison-4x.png',png(resize(comparison,comparison.w*4,comparison.h*4)))
 const proof={status:'native Run pilot actual projected joint offsets and editable cels, no premium visual or full IK/mesh claim',sourceHash,sourceProtected:true,oldFramesExact:true,projectHash:sha(exported),portableReopenExact:true,group,records,tags,exportMetadata:zip.metadata}
 put('run-art-proof.json',JSON.stringify(proof,null,2)+'\n')
}finally{e.store.db.close()}
