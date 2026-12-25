import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Engine} from '../core/index.js'
import {solveSkeleton,skeletonContacts} from '../core/skeleton.js'
import {frameGameMetadata} from '../core/game-metadata.js'

const run=(e,t,o={})=>{const r=e.call(t,o);assert.ok(r.ok,t+': '+r.error?.message);return r}
const snap=(e,p='woodland')=>structuredClone(e.store.load(p).p)
const version=(e,p='woodland')=>run(e,'workspace.inspect',{projectId:p}).version
const aOf=(e,p,id)=>snap(e,p).assets[id]
const checkFailure=(e,p,t,o)=>{
 const old=snap(e,p),v=version(e,p);assert.equal(e.call(t,{projectId:p,...o}).ok,false)
 assert.equal(version(e,p),v);assert.deepEqual(snap(e,p),old)
}
const joints=(a,f)=>[...solveSkeleton(a.skeleton,f).values()]
function proveUnchanged(e,before,after){
 assert.deepEqual(after.layers,before.layers)
 assert.deepEqual(after.clips,before.clips);assert.deepEqual(after.anchor,before.anchor);assert.deepEqual(after.pivot,before.pivot)
 assert.equal(after.frames.length,before.frames.length)
 for(let i=0;i<before.frames.length;i++){
  const a=before.frames[i],b=after.frames[i]
  const strip=({bonePose,ikTargets,...x})=>x
  assert.deepEqual(strip(b),strip(a));assert.deepEqual(joints(after,b),joints(before,a))
  assert.deepEqual(skeletonContacts(after.skeleton,b).map(({chainId,...x})=>x),skeletonContacts(before.skeleton,a).map(({chainId,...x})=>x))
  assert.deepEqual(frameGameMetadata(after,i),frameGameMetadata(before,i))
  assert.deepEqual(e.store.render(after,i),e.store.render(before,i))
  for(const l of before.layers)assert.deepEqual(e.store.render(after,i,l.id),e.store.render(before,i,l.id))
 }
}
function normalized(a){const {projectId,...rest}=a;return rest}
test('symbolic bone and IK chain rename preserves full native FK/IK, mesh, sockets and saved poses; undo/redo/export',()=>{
 const e=new Engine(':memory:'),p='woodland'
 try{
  const {assetId,asset}=run(e,'asset.create',{name:'Articulated fixture',width:32,height:32}).result,layerId=asset.layers[0].id
  const go=(t,o={})=>run(e,t,{assetId,...o}).result
  for(const [boneId,parentId,offset] of [['root',undefined,[12,12]],['arm','root',[0,0]],['elbow','arm',[4,0]],['hand','elbow',[4,0]],['target','root',[6,3]]])
   go('skeleton.add_bone',{boneId,...(parentId?{parentId}:{}),offset})
  go('draw.set_pixel',{layerId,x:12,y:12,color:'#ffcc99'})
  go('draw.set_pixel',{layerId,x:15,y:13,color:'#ffcc99'})
  go('skeleton.bind_layer',{layerId,boneId:'arm',pivot:[12,12]})
  go('skeleton.layer_mesh',{layerId,mesh:{boneId:'elbow',weights:[0,0,0,.5,.5,.5,1,1,1]}})
  go('skeleton.add_chain',{chainId:'grip',upperId:'arm',lowerId:'elbow',endId:'hand',bend:1})
  go('skeleton.rotation_limits',{boneId:'elbow',limits:{min:-180,max:180}})
  go('skeleton.pose',{index:0,boneId:'elbow',degrees:22,x:0,y:0})
  go('skeleton.target',{index:0,chainId:'grip',target:{boneId:'target',offset:[0,0],align:true}})
  go('game.socket',{name:'grip',boneId:'elbow',point:[1,2]})
  go('skeleton.save_pose',{index:0,name:'Hold'})
  go('timeline.frame',{index:0,action:'duplicate'})
  go('timeline.frame',{index:1,action:'update',duration:180,event:'hold'})
  go('skeleton.target',{index:1,chainId:'grip',target:[17,14]})
  go('draw.set_pixel',{layerId,frame:1,x:14,y:12,color:'#775544'})
  const before=aOf(e,p,assetId)
  assert.ok(before.frames[1].overrides[layerId]);assert.ok(before.poseLibrary.length)
  for(const [t,o] of [
   ['skeleton.rename_bone',{boneId:'elbow',newBoneId:'hand'}],
   ['skeleton.rename_bone',{boneId:'missing',newBoneId:'valid'}],
   ['skeleton.rename_bone',{boneId:'elbow',newBoneId:'elbow'}],
   ['skeleton.rename_chain',{chainId:'grip',newChainId:'__proto__'}],
   ['skeleton.rename_chain',{chainId:'missing',newChainId:'valid'}],
  ])checkFailure(e,p,t,{assetId,...o})
  const v=version(e),changed=run(e,'skeleton.rename_bone',{assetId,boneId:'elbow',newBoneId:'forearm',expectedVersion:v})
  assert.equal(changed.version,v+1)
  const renamed=aOf(e,p,assetId)
  assert.equal(renamed.skeleton.bones.find(b=>b.id==='hand').parentId,'forearm')
  assert.equal(renamed.skeleton.chains[0].lowerId,'forearm');assert.equal(renamed.skeleton.bindings[0].mesh.boneId,'forearm')
  assert.equal(renamed.gameSockets[0].boneId,'forearm');assert.ok(renamed.frames[0].bonePose.forearm);assert.ok(renamed.poseLibrary[0].bonePose.forearm)
  proveUnchanged(e,before,renamed)
  run(e,'history.undo');assert.deepEqual(aOf(e,p,assetId),before)
  run(e,'history.redo');assert.deepEqual(aOf(e,p,assetId),renamed)
  checkFailure(e,p,'skeleton.rename_bone',{assetId,boneId:'forearm',newBoneId:'elbow',expectedVersion:v})
  go('skeleton.rename_bone',{boneId:'target',newBoneId:'marker'})
  go('skeleton.rename_bone',{boneId:'arm',newBoneId:'upper-arm'})
  go('skeleton.rename_chain',{chainId:'grip',newChainId:'hold'})
  const final=aOf(e,p,assetId)
  assert.equal(final.skeleton.bindings[0].boneId,'upper-arm')
  assert.equal(final.frames[0].ikTargets.hold.boneId,'marker');assert.equal(final.poseLibrary[0].ikTargets.hold.boneId,'marker')
  assert.deepEqual(final.frames[1].ikTargets.hold,[17,14]);assert.equal(final.frames[0].ikTargets.grip,undefined)
  proveUnchanged(e,before,final)
  const portable=run(e,'project.export_file').result.data,reopen=run(e,'project.import_file',{data:portable}).result.id
  const restored=aOf(e,reopen,assetId);assert.deepEqual(normalized(restored),normalized(final));proveUnchanged(e,before,restored)
  run(e,'skeleton.apply_pose',{projectId:reopen,assetId,index:1,name:'Hold'})
  assert.deepEqual(aOf(e,reopen,assetId).frames[1].ikTargets,final.poseLibrary[0].ikTargets)
 }finally{e.store.db.close()}
})
test('actual native eight-view knight renames all views in one revision, no changed PNGs, while single-view rename is refused',()=>{
 const e=new Engine(':memory:')
 const path=new URL('../sample/character-archetype-pro/knight/knight.spriteforge',import.meta.url),data=readFileSync(path),proof=JSON.parse(readFileSync(new URL('../sample/character-archetype-pro/knight/knight-proof.json',import.meta.url)))
 try{
  const p=run(e,'project.import_file',{data:data.toString('base64')}).result.id,assetId=proof.group.down,old=snap(e,p),members=Object.values(proof.group)
  checkFailure(e,p,'skeleton.rename_bone',{assetId,boneId:'head',newBoneId:'head-joint'})
  checkFailure(e,p,'skeleton.rename_bone',{assetId,boneId:'head',newBoneId:'torso',linkedSet:true})
  const v=version(e,p),r=run(e,'skeleton.rename_bone',{projectId:p,assetId,boneId:'head',newBoneId:'head-joint',linkedSet:true,expectedVersion:v})
  assert.equal(r.version,v+1);assert.deepEqual(r.result.renamed.assetIds,members)
  const changed=snap(e,p)
  for(const id of members){
   const a=old.assets[id],b=changed.assets[id];assert.equal(b.version,a.version+1);assert.deepEqual(b.directionSet,a.directionSet)
   assert.ok(!b.skeleton.bones.find(x=>x.id==='head'));assert.ok(b.skeleton.bones.find(x=>x.id==='head-joint'))
   proveUnchanged(e,a,b)
  }
  for(const id of Object.keys(old.assets).filter(id=>!members.includes(id)))assert.deepEqual(changed.assets[id],old.assets[id])
  run(e,'history.undo',{projectId:p});assert.deepEqual(snap(e,p),old)
  run(e,'history.redo',{projectId:p});assert.deepEqual(snap(e,p),changed)
  const zip=run(e,'project.export_file',{projectId:p}).result.data,reopen=run(e,'project.import_file',{data:zip}).result.id
  for(const id of members)assert.deepEqual(normalized(aOf(e,reopen,id)),normalized(changed.assets[id]))
  assert.deepEqual(readFileSync(path),data)
 }finally{e.store.db.close()}
})
test('real four-view V3 FK/IK chain rename preserves 104 native frames and fails atomically when a member is approved',()=>{
 const e=new Engine(':memory:'),file=new URL('../sample/character-anatomy-walk-pro/motion/worker-motion.spriteforge',import.meta.url),data=readFileSync(file)
 try{
  const p=run(e,'project.import_file',{data:data.toString('base64')}).result.id,assetId='7c735f60-dad',old=snap(e,p),ids=Object.values(old.assets[assetId].directionSet.members)
  checkFailure(e,p,'skeleton.rename_chain',{assetId,chainId:'near-hand',newChainId:'grip-hand'})
  checkFailure(e,p,'skeleton.rename_chain',{assetId,chainId:'near-hand',newChainId:'far-hand',linkedSet:true})
  checkFailure(e,p,'skeleton.rename_bone',{assetId:'ecbbb8ec-c0b',boneId:'head',newBoneId:'head-joint',linkedSet:true})
  // Existing approval policy must protect even a nonselected member.
  const protectedProject=run(e,'project.import_file',{data:data.toString('base64')}).result.id
  run(e,'asset.approve',{projectId:protectedProject,assetId:ids.at(-1),approved:true,confirm:true})
  checkFailure(e,protectedProject,'skeleton.rename_chain',{assetId,chainId:'near-hand',newChainId:'grip-hand',linkedSet:true})
  assert.deepEqual(snap(e,p),old)
  const v=version(e,p),result=run(e,'skeleton.rename_chain',{projectId:p,assetId,chainId:'near-hand',newChainId:'grip-hand',linkedSet:true,expectedVersion:v})
  assert.equal(result.version,v+1)
  const changed=snap(e,p)
  assert.deepEqual(result.result.renamed.assetIds,ids)
  for(const id of ids){
   const a=old.assets[id],b=changed.assets[id];assert.ok(b.skeleton.chains.some(c=>c.id==='grip-hand'))
   assert.ok(!b.skeleton.chains.some(c=>c.id==='near-hand'))
   proveUnchanged(e,a,b)
  }
  run(e,'history.undo',{projectId:p});assert.deepEqual(snap(e,p),old)
  run(e,'history.redo',{projectId:p});assert.deepEqual(snap(e,p),changed)
  const data2=run(e,'project.export_file',{projectId:p}).result.data,reopen=run(e,'project.import_file',{data:data2}).result.id
  for(const id of ids)assert.deepEqual(normalized(aOf(e,reopen,id)),normalized(changed.assets[id]))
  assert.deepEqual(readFileSync(file),data)
 }finally{e.store.db.close()}
})

test('single native directional draft can rename its own bone and chain without altering source group or raster',()=>{
 const e=new Engine(':memory:'),file=new URL('../sample/character-anatomy-walk-pro/motion/worker-motion.spriteforge',import.meta.url)
 try{
  const p=run(e,'project.import_file',{data:readFileSync(file).toString('base64')}).result.id
  const sourceId='7c735f60-dad',sourceBefore=snap(e,p)
  const draft=run(e,'asset.duplicate',{projectId:p,assetId:sourceId,name:'Independent rig edit'}).result.assetId
  const before=aOf(e,p,draft)
  assert.ok(before.directionSet);assert.ok(!Object.values(before.directionSet.members).includes(draft))
  checkFailure(e,p,'skeleton.rename_bone',{assetId:draft,boneId:'head',newBoneId:'custom-head',linkedSet:true})
  const bone=run(e,'skeleton.rename_bone',{projectId:p,assetId:draft,boneId:'head',newBoneId:'custom-head'}).result
  assert.deepEqual(bone.renamed.assetIds,[draft]);const afterBone=aOf(e,p,draft);proveUnchanged(e,before,afterBone)
  const chain=run(e,'skeleton.rename_chain',{projectId:p,assetId:draft,chainId:'near-hand',newChainId:'custom-grip'}).result
  assert.deepEqual(chain.renamed.assetIds,[draft]);const final=aOf(e,p,draft);proveUnchanged(e,afterBone,final)
  assert.deepEqual(final.directionSet,before.directionSet)
  for(const id of Object.keys(sourceBefore.assets))assert.deepEqual(aOf(e,p,id),sourceBefore.assets[id])
  assert.equal(e.call('character.export_direction_set',{projectId:p,assetId:draft}).ok,false)
  run(e,'history.undo',{projectId:p});assert.deepEqual(aOf(e,p,draft),afterBone)
  run(e,'history.redo',{projectId:p});assert.deepEqual(aOf(e,p,draft),final)
  const portable=run(e,'project.export_file',{projectId:p,assetIds:[draft]}).result.data
  const reopened=run(e,'project.import_file',{data:portable}).result.id
  assert.deepEqual(normalized(aOf(e,reopened,draft)),normalized(final))
 }finally{e.store.db.close()}
})
