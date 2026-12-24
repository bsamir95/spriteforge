import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png} from '../../../core/raster.js'
import {makeWalk} from './walk-cycle.mjs'
const here=new URL('./',import.meta.url),base=new URL('../../character-dimensional-rig-pro/',here),read=n=>readFileSync(new URL(n,base)),put=(n,b)=>writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex')
const source=read('canonical-neutral.spriteforge'),neutralProof=JSON.parse(read('projection-proof.json')),recipe=makeWalk(),sourceHash=sha(source)
assert.equal(sourceHash,neutralProof.projectSha256)
assert.equal(JSON.stringify(recipe),JSON.stringify(JSON.parse(readFileSync(new URL('walk-proof.json',here),'utf8'))))
const engine=new Engine(':memory:')
const call=(t,a={})=>{const r=engine.call(t,a);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
const pid=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId:pid,...a})
const rotate=([x,y],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)],angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]),norm=a=>Math.atan2(Math.sin(a),Math.cos(a))
const sheet=bitmap(256,256),records={}
function pose(asset,rest,target,index){
 const rotations={}
 // Physical projection foreshortens 2D lengths, even while 3D lengths
 // stay fixed. Local translation compensates projected child distance.
 for(const b of asset.skeleton.bones){const child=asset.skeleton.bones.find(x=>x.parentId===b.id)
  rotations[b.id]=child&&/(?:-thigh|-shin|-upper-arm|-forearm)$/.test(b.id)&&Math.hypot(...rest[b.id].map((n,i)=>n-rest[child.id][i]))>0&&Math.hypot(...target[b.id].map((n,i)=>n-target[child.id][i]))>0?norm(angle(target[b.id],target[child.id])-angle(rest[b.id],rest[child.id])):0
 }
 return asset.skeleton.bones.map(b=>{const parent=target[b.parentId]??[0,0],a=rotations[b.parentId]??0,p=target[b.id],local=rotate([p[0]-parent[0],p[1]-parent[1]],-a)
  return {tool:'skeleton.pose',args:{assetId:asset.id,index,boneId:b.id,x:local[0]-b.offset[0],y:local[1]-b.offset[1],degrees:norm(rotations[b.id]-a)*180/Math.PI}}
 })
}
try{
 for(const [row,d]of Object.keys(recipe.directionYaw).entries()){
  const entry=neutralProof.views[d],assetId=entry.rigAssetId,asset=()=>engine.store.load(pid).p.assets[assetId],rest=entry.solvedJoints
  assert.equal(sha(png(engine.store.render(asset(),0))),entry.rigHash)
  for(let i=0;i<8;i++)go('timeline.frame',{assetId,index:i,action:'duplicate'})
  const frames=[]
  for(const f of recipe.frames){
   const i=f.index+1,v=f.views[d],target=Object.fromEntries(Object.entries(v.aliases).map(([a,p])=>[a,v.nativeJoints[p]]))
   go('timeline.frame',{assetId,index:i,action:'update',tag:'canonical-walk',duration:recipe.frameMs})
   go('workflow.batch',{steps:pose(asset(),rest,target,i)})
   const solved=Object.fromEntries(go('skeleton.inspect_pose',{assetId,index:i}).joints.map(j=>[j.boneId,[j.x,j.y]]))
   const maxError=Math.max(...Object.keys(target).map(k=>Math.hypot(target[k][0]-solved[k][0],target[k][1]-solved[k][1])))
   assert.ok(maxError<1e-6)
   const image=engine.store.render(asset(),i),hash=sha(png(image));blit(sheet,image,f.index*32,row*32)
   frames.push({index:i,sourceFrame:f.index,phase:f.phase,target,solved,maxError,hash,contacts:v.contacts,physicalAliases:v.aliases})
  }
  assert.equal(sha(png(engine.store.render(asset(),0))),entry.rigHash)
  records[d]={assetId,neutralPreserved:true,frames}
 }
 const bytes=Buffer.from(go('project.export_file').data,'base64'),reopened=call('project.import_file',{data:bytes.toString('base64')}).id
 for(const v of Object.values(records))for(const f of v.frames){
  const solved=call('skeleton.inspect_pose',{projectId:reopened,assetId:v.assetId,index:f.index}).joints
  for(const j of solved)assert.ok(Math.hypot(j.x-f.target[j.boneId][0],j.y-f.target[j.boneId][1])<1e-6)
  assert.equal(sha(png(engine.store.render(engine.store.load(reopened).p.assets[v.assetId],f.index))),f.hash)
 }
 assert.equal(sha(read('canonical-neutral.spriteforge')),sourceHash)
 put('canonical-walk-markers.spriteforge',bytes);put('canonical-walk-markers.png',png(sheet))
 let quantizedSoleDrift=0,adjacentAnalytic=0
 for(const d of Object.keys(recipe.directionYaw)){
  let prior={}
  for(const f of [...recipe.frames,recipe.loopBoundary])for(const [side,c]of Object.entries(f.views[d].contacts)){if(c.planted){if(prior[side]){quantizedSoleDrift=Math.max(quantizedSoleDrift,Math.hypot(...c.nativeWorld.map((x,i)=>x-prior[side].nativeWorld[i])));adjacentAnalytic=Math.max(adjacentAnalytic,Math.hypot(...c.world.map((x,i)=>x-prior[side].world[i])))}prior[side]=c}else delete prior[side]}
 }
 const evidence={status:'actual editable projected marker poses, not accepted art/boots',sourceHash,sourceProtected:true,projectHash:sha(bytes),portableReopenExact:true,frames:64,solvedJointCount:1024,maxNativeSolveError:Math.max(...Object.values(records).flatMap(v=>v.frames.map(f=>f.maxError))),quantizedSoleDrift,adjacentAnalytic,records}
 put('marker-proof.json',JSON.stringify(evidence,null,2)+'\n')
 console.log(JSON.stringify({...evidence,records:undefined},null,2))
}finally{engine.store.db.close()}
