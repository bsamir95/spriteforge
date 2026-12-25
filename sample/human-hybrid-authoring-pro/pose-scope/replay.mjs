// Reproducible four authored native human views: one selective arm key copy
// and reset per view. Not a new animation generator or a gait quality test.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { Engine } from '../../../core/index.js'
import { bitmap, blit, png } from '../../../core/raster.js'
import { solveSkeleton } from '../../../core/skeleton.js'

const input = process.argv[2] ?? 'sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge'
const out = process.argv[3] ?? 'output/human-hybrid-pose-scope'
mkdirSync(out,{recursive:true})
const bytes=readFileSync(input),hash=b=>createHash('sha256').update(b).digest('hex')
const e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
const projectId=call('project.import_file',{data:bytes.toString('base64')}).result.id
const go=(tool,args={})=>call(tool,{projectId,...args})
const load=id=>e.store.load(projectId).p.assets[id],strip=bitmap(4*32,6*32),targetIds=[],rows=[]
const views=[['down','ce1e5896-612'],['left','a57422df-694'],['right','d4b969d8-c34'],['up','f319cc4e-311']]
const source=1,indices=[4,5],channels=['x','y'],boneIds=['near-forearm'],poseScope={boneIds,channels}
const snapshots=new Map(views.map(([,id])=>[id,structuredClone(load(id))]))
function different(a,b){
  let n=0;for(let i=0;i<a.length;i+=4)if(!a.subarray(i,i+4).equals(b.subarray(i,i+4)))n++
  return n
}
function expectedFrames(before,{reset=false}={}){
 const frames=structuredClone(before.frames)
 for(const i of indices){
  for(const channel of channels){
   if(reset)delete frames[i].bonePose['near-forearm'][channel]
   else frames[i].bonePose['near-forearm'][channel]=frames[source].bonePose['near-forearm'][channel]
  }
 }
 return frames
}
try {
 for(const [column,[direction,donorId]] of views.entries()){
  const donor=snapshots.get(donorId),assetId=go('asset.duplicate',{assetId:donorId,name:'Scoped arm edit · '+direction}).result.assetId
  targetIds.push(assetId)
  const before=structuredClone(load(assetId))
  const renderer=(a,i,l)=>e.store.render(a,i,l)
  const hashes=before.frames.map((_,i)=>hash(renderer(before,i).data))
  assert.equal(before.frames.length,donor.frames.length)
  assert.deepEqual(before.frames,donor.frames)
  const initial=indices.map(i=>renderer(before,i))
  let reviewed=go('timeline.selection',{assetId,indices,operation:'apply-pose',source,poseScope}).result.poseReview
  assert.equal(reviewed.checkedFrames,2)
  const copied=structuredClone(load(assetId))
  assert.deepEqual(copied.frames,expectedFrames(before));assert.deepEqual(copied.clips,before.clips)
  assert.deepEqual(copied.layers,before.layers);assert.deepEqual(copied.skeleton,before.skeleton)
  assert.deepEqual(load(donorId),donor)
  let untouchedFrames=0,untouchedLayers=0,changedPixels=[]
  for(const [i,current] of copied.frames.entries()){
   const pre=before.frames[i]
   const old=renderer(before,i),next=renderer(copied,i)
   if(!indices.includes(i)){assert.equal(hash(next.data),hashes[i]);untouchedFrames++;continue}
   changedPixels.push(different(old.data,next.data))
   const oldJoints=solveSkeleton(before.skeleton,pre),newJoints=solveSkeleton(copied.skeleton,current)
   for(const bone of copied.skeleton.bones.filter(x=>!['near-forearm','near-hand'].includes(x.id)))assert.deepEqual(newJoints.get(bone.id),oldJoints.get(bone.id))
   for(const binding of copied.skeleton.bindings.filter(x=>!['near-forearm','near-hand'].includes(x.boneId))){
    assert.deepEqual(renderer(before,i,binding.layerId).data,renderer(copied,i,binding.layerId).data);untouchedLayers++
   }
  }
  const resetReview=go('timeline.selection',{assetId,indices,operation:'reset-pose',poseScope}).result.poseReview
  const reset=structuredClone(load(assetId))
  assert.deepEqual(reset.frames,expectedFrames(copied,{reset:true}));assert.deepEqual(reset.layers,before.layers);assert.deepEqual(reset.clips,before.clips)
  for(const [j,i] of indices.entries()){
   blit(strip,initial[j],column*32,j*96)
   blit(strip,renderer(copied,i),column*32,j*96+32)
   blit(strip,renderer(reset,i),column*32,j*96+64)
  }
  go('history.undo');assert.deepEqual(load(assetId).frames,copied.frames)
  rows.push({direction,assetId,donorId,source,indices,selectedChannels:channels,frameCount:before.frames.length,
    changedCompositePixels:changedPixels,unselectedFrameRendersExact:untouchedFrames,unselectedBoundLayerRendersExact:untouchedLayers,
    copyReview:reviewed,resetReview,sourceUnchanged:true,undoExact:true})
 }
 for(const [id,previous] of snapshots)assert.deepEqual(load(id),previous)
 const portable=go('project.export_file',{assetIds:targetIds}).result
 const reopened=call('project.import_file',{data:portable.data}).result.id
 for(const id of targetIds){
  const old=load(id),next=e.store.load(reopened).p.assets[id]
  assert.deepEqual(next.frames,old.frames);assert.deepEqual(next.clips,old.clips);assert.deepEqual(next.skeleton,old.skeleton)
  for(let i=0;i<old.frames.length;i++)assert.equal(hash(e.store.render(next,i).data),hash(e.store.render(old,i).data))
 }
 const proof={scope:'four existing authored cardinal walk views; selective local near-forearm x/y only; native QA diagnostic not artistic approval',
  inputSha256:hash(bytes),sourceUnchanged:true,portableExact:true,columns:views.map(x=>x[0]),
  nativeRows:'target frame 4 before/copy/reset; target frame 5 before/copy/reset',rows}
 writeFileSync(join(out,'four-view-native.png'),png(strip))
 writeFileSync(join(out,'pose-scope-proof.json'),JSON.stringify(proof,null,2)+'\n')
 console.log(JSON.stringify(rows.map(({direction,changedCompositePixels,unselectedFrameRendersExact,unselectedBoundLayerRendersExact})=>({direction,changedCompositePixels,unselectedFrameRendersExact,unselectedBoundLayerRendersExact}))))
}finally{e.store.db.close()}
