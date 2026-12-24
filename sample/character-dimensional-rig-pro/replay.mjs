// Technical native rig visualization only. Frozen herbalist raster and rig
// are audited, never modified or claimed to align automatically.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {bitmap,blit,png,decode,resize} from '../../core/raster.js'
import {compileRig} from '../character-balanced-body-pro/profile-rig.mjs'
import {canonical,projectRig,leftElbowFlex} from './canonical-rig.mjs'
const here=new URL('./',import.meta.url),source=new URL('../character-art-direction-pro/side-refinement/occlusion-study/',here),put=(n,b)=>writeFileSync(new URL(n,here),b),read=(n)=>readFileSync(new URL(n,source)),sha=b=>createHash('sha256').update(b).digest('hex')
const original=read('herbalist.spriteforge'),sourceProof=JSON.parse(read('proof.json')),sourceHash=sha(original)
assert.equal(sourceHash,sourceProof.projectHash)
const directions=Object.keys(canonical.directionYaw),mismatch={},views={},sheet=bitmap(8*32,32),overlay=bitmap(8*32,64),all=new Engine(':memory:')
const call=(t,a={})=>{const r=all.call(t,a);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
function actualJoints(a){return Object.fromEntries(a.joints.map(j=>[j.boneId,[j.x,j.y]]))}
const actualSourceId=call('project.import_file',{data:original.toString('base64')}).id,sourceState=structuredClone(all.store.load(actualSourceId).p),version=all.store.row(actualSourceId).version
const target=call('project.create',{name:'Canonical 2.5D anatomical rig — technical rig proof'}).id,go=(t,a={})=>call(t,{projectId:target,...a})
function px(p){return p.map(v=>Math.round(v))}
const line=(assetId,layerId,points,color)=>go('draw.stroke',{assetId,layerId,kind:'pencil',points:points.map(px),color})
const rows=[]
try{
 for(const [index,d]of directions.entries()){
  const p=projectRig(canonical.directionYaw[d]),record=sourceProof.records[d],actualAsset=sourceState.assets[record.assetId],existingPNG=png(all.store.render(actualAsset,0));assert.equal(sha(existingPNG),record.hash)
  const actual=actualJoints(call('skeleton.inspect_pose',{projectId:actualSourceId,assetId:record.assetId,index:0})),distances={}
  const expected=Object.fromEntries(Object.entries(p.aliases).map(([alias,physical])=>[alias,p.physicalJoints[physical].screen]))
  for(const [k,v]of Object.entries(expected)){assert.ok(actual[k],k);distances[k]=Math.hypot(v[0]-actual[k][0],v[1]-actual[k][1])}
  mismatch[d]={expected,actual,errorPixels:distances,meanErrorPixels:Object.values(distances).reduce((a,b)=>a+b,0)/16,maxErrorPixels:Math.max(...Object.values(distances))}
  const a=go('asset.create',{name:'Canonical projection '+d,width:32,height:32,category:'Characters'}).asset,assetId=a.id
  const layers=[
   ['Far thigh','far-thigh','far-shin','#4f9bc9'],['Far shin','far-shin','far-foot','#4f9bc9'],['Far boot','far-foot','far-foot','#4f9bc9'],
   ['Near thigh','near-thigh','near-shin','#ec9f47'],['Near shin','near-shin','near-foot','#ec9f47'],['Near boot','near-foot','near-foot','#ec9f47'],
   ['Far upper arm','far-upper-arm','far-forearm','#4f9bc9'],['Far forearm','far-forearm','far-hand','#4f9bc9'],['Far hand','far-hand','far-hand','#4f9bc9'],
   ['Torso','hips','torso','#ebece1'],
   ['Near upper arm','near-upper-arm','near-forearm','#ec9f47'],['Near forearm','near-forearm','near-hand','#ec9f47'],['Near hand','near-hand','near-hand','#ec9f47'],
   ['Neck','torso','head','#ebece1'],['Head','head','head','#ebece1'],['Hair','head','head','#ebece1']]
  for(const [j,[name,k,end,color]]of layers.entries()){
   const layerId=j===0?a.layers[0].id:go('layer.create',{assetId,name}).layerId
   if(j===0)go('layer.update',{assetId,layerId,patch:{name}})
   line(assetId,layerId,[expected[k],expected[end]],color)
   if(name==='Head')for(const [key,l]of Object.entries(p.landmarks)){if(l.visible&&l.normalDot!==null)line(assetId,layerId,[l.screen,l.screen],key==='nose'?'#ff9cc3':'#a9ffb0')}
  }
  const neutral=all.store.load(target).p.assets[assetId],before=sha(png(all.store.render(neutral,0)))
  // Existing skeleton.add_bone requires integer offsets. Round absolute joints
  // once at the native boundary; do not cumulatively round child offsets.
  const nativeJoints=Object.fromEntries(Object.entries(p.joints).map(([k,v])=>[k,Array.isArray(v)?px(v):Object.fromEntries(Object.entries(v).map(([key,point])=>[key,px(point)]))]))
  const rig=compileRig(neutral,canonical,{joints:nativeJoints},{tileSize:16,kind:'mannequin'})
  go('workflow.batch',{steps:rig.steps})
  const after=all.store.load(target).p.assets[assetId],bytes=png(all.store.render(after,0));assert.equal(sha(bytes),before)
  const solved=actualJoints(go('skeleton.inspect_pose',{assetId,index:0}))
  for(const [k,v]of Object.entries(expected)){assert.ok(Math.hypot(px(v)[0]-solved[k][0],px(v)[1]-solved[k][1])<1e-7,k+' '+d)}
  const marker=decode(bytes),b=decode(existingPNG)
  blit(sheet,marker,index*32,0);blit(overlay,b,index*32,0);blit(overlay,b,index*32,32)
  // Marker overlay is intentionally rendered above actual B art only as QA.
  blit(overlay,marker,index*32,32)
  put(d+'-rig.png',bytes)
  views[d]={...p,rigAssetId:assetId,rigHash:sha(bytes),nativeJoints,solvedJoints:solved,quantizationErrorPixels:Object.fromEntries(Object.entries(expected).map(([k,v])=>[k,Math.hypot(v[0]-solved[k][0],v[1]-solved[k][1])])),neutralRigPreservesPixels:true,sourceHash:record.hash}
 }
 assert.equal(all.store.row(actualSourceId).version,version);assert.deepEqual(all.store.load(actualSourceId).p,sourceState);assert.equal(sha(read('herbalist.spriteforge')),sourceHash)
 const exported=Buffer.from(go('project.export_file').data,'base64');put('canonical-neutral.spriteforge',exported)
 const reopened=call('project.import_file',{data:exported.toString('base64')}).id
 for(const [d,v]of Object.entries(views)){const a=all.store.load(reopened).p.assets[v.rigAssetId];assert.equal(sha(png(all.store.render(a,0))),v.rigHash)}
 const mirrorPairs=[['down-right','down-left'],['right','left'],['up-right','up-left']]
 const mirroredMismatch=mirrorPairs.map(([a,b])=>({directions:[a,b],mirrorAroundNativeAnchor:canonical.anchor[0],headSumX:mismatch[a].actual.head[0]+mismatch[b].actual.head[0],rootSumX:mismatch[a].actual.root[0]+mismatch[b].actual.root[0],
  averageJointMirrorDeviation:Object.keys(mismatch[a].actual).map(k=>Math.abs(mismatch[a].actual[k][0]+mismatch[b].actual[k][0]-2*canonical.anchor[0])).reduce((x,y)=>x+y,0)/16}))
 const oppositeTwins=[['down-right','up-right'],['down-left','up-left']].map(([a,b])=>({directions:[a,b],equalViewAliasJoints:Object.keys(mismatch[a].actual).filter(k=>JSON.stringify(mismatch[a].actual[k])===JSON.stringify(mismatch[b].actual[k])).length}))
 // Source labels ambiguously use near/far, so also calculate a lower-bound
 // geometric error by permitting a complete limb-side permutation per view.
 for(const [d,v] of Object.entries(mismatch)){
  const alternate=Object.keys(v.expected).map(k=>{const counterpart=k.startsWith('far-')?'near-'+k.slice(4):k.startsWith('near-')?'far-'+k.slice(5):k;return Math.hypot(v.expected[k][0]-v.actual[counterpart][0],v.expected[k][1]-v.actual[counterpart][1])})
  v.bestPermutationMeanErrorPixels=Math.min(v.meanErrorPixels,alternate.reduce((x,y)=>x+y,0)/16)
 }
 const poseProof={}
 const posedCanonical=leftElbowFlex(canonical,45)
 const relativeAngle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]),norm=a=>Math.atan2(Math.sin(a),Math.cos(a)),rotate=([x,y],t)=>[x*Math.cos(t)-y*Math.sin(t),x*Math.sin(t)+y*Math.cos(t)]
 for(const d of directions){
  const v=views[d],moving=projectRig(canonical.directionYaw[d],posedCanonical),assetId=v.rigAssetId,alias=Object.keys(v.aliases).find(k=>v.aliases[k]==='left-hand'),forearm=alias.replace('-hand','-forearm')
  assert.ok(alias)
  go('timeline.frame',{assetId,index:0,action:'duplicate'})
  const a=all.store.load(target).p.assets[assetId],restH=v.solvedJoints[alias],restE=v.solvedJoints[forearm],toH=px(moving.physicalJoints['left-hand'].screen)
  const delta=norm(relativeAngle(restE,toH)-relativeAngle(restE,restH)),local=rotate([toH[0]-restE[0],toH[1]-restE[1]],-delta)
  const bone=a.skeleton.bones.find(b=>b.id===alias)
  go('workflow.batch',{steps:[{tool:'skeleton.pose',args:{assetId,index:1,boneId:forearm,degrees:delta*180/Math.PI}},{tool:'skeleton.pose',args:{assetId,index:1,boneId:alias,x:local[0]-bone.offset[0],y:local[1]-bone.offset[1],degrees:-delta*180/Math.PI}}]})
  const solvedPose=actualJoints(go('skeleton.inspect_pose',{assetId,index:1})),otherJoints=Object.keys(v.solvedJoints).filter(k=>k!==alias)
  assert.ok(Math.hypot(solvedPose[alias][0]-toH[0],solvedPose[alias][1]-toH[1])<1e-6)
  for(const k of otherJoints)assert.ok(Math.hypot(solvedPose[k][0]-v.solvedJoints[k][0],solvedPose[k][1]-v.solvedJoints[k][1])<1e-6)
  const after=all.store.load(target).p.assets[assetId];assert.equal(sha(png(all.store.render(after,0))),v.rigHash)
  poseProof[d]={physicalJoint:'left-hand',alias,elbowAlias:forearm,desiredProjected:moving.physicalJoints['left-hand'].screen,desiredNative:toH,solvedNative:solvedPose[alias],otherJointsUnchanged:true,neutralRasterUnchanged:true}
 }
 const poseExport=Buffer.from(go('project.export_file').data,'base64');put('canonical-elbow-pose.spriteforge',poseExport)
 const poseReopened=call('project.import_file',{data:poseExport.toString('base64')}).id
 for(const [d,v]of Object.entries(views)){const actual=actualJoints(call('skeleton.inspect_pose',{projectId:poseReopened,assetId:v.rigAssetId,index:1}));const p=poseProof[d];assert.ok(Math.hypot(actual[p.alias][0]-p.desiredNative[0],actual[p.alias][1]-p.desiredNative[1])<1e-6)}
 const output={status:'technical canonical neutral rig pilot; source B art intentionally not aligned or changed',sourceHash,sourceProtected:true,projection:canonical.projection,
  projectSha256:sha(exported),portableReopenExact:true,views,mismatch,mirroredMismatch,oppositeTwins,poseProof:{physicalPose:'45 degree left elbow flex',views:poseProof,portableReopenExact:true,sha256:sha(poseExport)},
  meanAliasJointErrorAcrossViews:Object.values(mismatch).reduce((a,b)=>a+b.meanErrorPixels,0)/8,meanBestPermutationErrorAcrossViews:Object.values(mismatch).reduce((a,b)=>a+b.bestPermutationMeanErrorPixels,0)/8}
 put('projection-proof.json',JSON.stringify(output,null,2)+'\n')
 put('rig-1x.png',png(sheet));put('rig-4x.png',png(resize(sheet,sheet.w*4,sheet.h*4)));put('source-overlay-1x.png',png(overlay));put('source-overlay-4x.png',png(resize(overlay,overlay.w*4,overlay.h*4)))
 console.log(JSON.stringify({views:8,joints:128,sourceProtected:true,portableReopenExact:true,meanAliasJointErrorAcrossViews:output.meanAliasJointErrorAcrossViews,mirroredMismatch,oppositeTwins},null,2))
}finally{all.store.db.close()}
