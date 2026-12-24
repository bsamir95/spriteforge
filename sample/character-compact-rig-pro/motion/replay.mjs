// Real native 16x16 rig-marker pilot. The separate native art lane owns
// silhouettes, garment shading and visible shoe validation.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png} from '../../../core/raster.js'
import {compileRig} from '../../character-balanced-body-pro/profile-rig.mjs'
import {projectRig} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
import {compact} from './compact-rig.mjs'
import {makeWalk} from './walk-cycle.mjs'
const here=new URL('./',import.meta.url),put=(n,b)=>writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),w=makeWalk()
assert.equal(JSON.stringify(compact),JSON.stringify(JSON.parse(readFileSync(new URL('compact-rig.json',here),'utf8'))))
assert.equal(JSON.stringify(w),JSON.stringify(JSON.parse(readFileSync(new URL('walk-proof.json',here),'utf8'))))
const e=new Engine(':memory:'),call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
const id=call('project.create',{name:'Native compact 16pixel canonical gait markers'}).id,go=(t,a={})=>call(t,{projectId:id,...a}),sheet=bitmap(80,128),records={}
const px=p=>p.map(Math.round),angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]),norm=a=>Math.atan2(Math.sin(a),Math.cos(a)),rotate=([x,y],t)=>[x*Math.cos(t)-y*Math.sin(t),x*Math.sin(t)+y*Math.cos(t)],distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const sortedPoints=(v)=>Object.fromEntries(Object.entries(v.aliases).map(([k,p])=>[k,px(v.physicalJoints[p].screen)]))
function nativeViewJoints(v){return Object.fromEntries(Object.entries(v.joints).map(([k,p])=>[k,Array.isArray(p)?px(p):Object.fromEntries(Object.entries(p).map(([a,b])=>[a,px(b)]))]))}
function pose(asset,rest,target,index){
 const rot={}
 for(const b of asset.skeleton.bones){const child=asset.skeleton.bones.find(c=>c.parentId===b.id)
  rot[b.id]=child&&/(?:-thigh|-shin|-upper-arm|-forearm)$/.test(b.id)&&distance(rest[b.id],rest[child.id])>0&&distance(target[b.id],target[child.id])>0?norm(angle(target[b.id],target[child.id])-angle(rest[b.id],rest[child.id])):0}
 return asset.skeleton.bones.map(b=>{const parent=target[b.parentId]??[0,0],parentAngle=rot[b.parentId]??0,p=target[b.id],offset=rotate([p[0]-parent[0],p[1]-parent[1]],-parentAngle);return {tool:'skeleton.pose',args:{assetId:asset.id,index,boneId:b.id,x:offset[0]-b.offset[0],y:offset[1]-b.offset[1],degrees:norm(rot[b.id]-parentAngle)*180/Math.PI}}})
}
try{
 for(const [row,d]of Object.keys(compact.directionYaw).entries()){
  const v=projectRig(compact.directionYaw[d],compact),rest=sortedPoints(v),a=go('asset.create',{name:'Compact marker '+d,width:16,height:16,category:'Characters'}).asset,assetId=a.id,get=()=>e.store.load(id).p.assets[assetId]
  const layers=[
   ['Far thigh','far-thigh','far-shin','#4f9bc9'],['Far shin','far-shin','far-foot','#4f9bc9'],['Far boot','far-foot','far-foot','#4f9bc9'],
   ['Near thigh','near-thigh','near-shin','#ec9f47'],['Near shin','near-shin','near-foot','#ec9f47'],['Near boot','near-foot','near-foot','#ec9f47'],
   ['Far upper arm','far-upper-arm','far-forearm','#4f9bc9'],['Far forearm','far-forearm','far-hand','#4f9bc9'],['Far hand','far-hand','far-hand','#4f9bc9'],
   ['Torso','hips','torso','#ebece1'],
   ['Near upper arm','near-upper-arm','near-forearm','#ec9f47'],['Near forearm','near-forearm','near-hand','#ec9f47'],['Near hand','near-hand','near-hand','#ec9f47'],
   ['Neck','torso','head','#ebece1'],['Head','head','head','#ebece1'],['Hair','head','head','#ebece1']]
  for(const [i,[name,start,end,color]]of layers.entries()){
   const layerId=i===0?a.layers[0].id:go('layer.create',{assetId,name}).layerId
   if(i===0)go('layer.update',{assetId,layerId,patch:{name}})
   go('draw.stroke',{assetId,layerId,kind:'pencil',points:[rest[start],rest[end]],color})
  }
  const originalHash=sha(png(e.store.render(get(),0)))
  const rig=compileRig(get(),compact,{joints:nativeViewJoints(v)},{tileSize:16,kind:'mannequin'})
  go('workflow.batch',{steps:rig.steps})
  const solve=(index,target)=>{const solved=Object.fromEntries(go('skeleton.inspect_pose',{assetId,index}).joints.map(j=>[j.boneId,[j.x,j.y]]));const error=Math.max(...Object.keys(target).map(k=>distance(solved[k],target[k])));assert.ok(error<1e-6);return error}
  const neutralError=solve(0,rest)
  assert.equal(sha(png(e.store.render(get(),0))),originalHash)
  blit(sheet,e.store.render(get(),0),0,row*16)
  for(let i=0;i<4;i++)go('timeline.frame',{assetId,index:i,action:'duplicate'})
  const frames=[]
  for(const f of w.frames){
   const i=f.index+1,v2=f.views[d],target=sortedPoints(v2)
   go('timeline.frame',{assetId,index:i,action:'update',tag:'compact-walk',duration:w.frameMs})
   go('workflow.batch',{steps:pose(get(),rest,target,i)})
   const error=solve(i,target),image=e.store.render(get(),i),hash=sha(png(image))
   blit(sheet,image,i*16,row*16);frames.push({index:i,sourceFrame:f.index,hash,error,target})
  }
  assert.equal(sha(png(e.store.render(get(),0))),originalHash)
  records[d]={assetId,neutralHash:originalHash,neutralError,rest,frames,neutralPreserved:true}
 }
 const bytes=Buffer.from(go('project.export_file').data,'base64'),reopened=call('project.import_file',{data:bytes.toString('base64')}).id
 for(const v of Object.values(records)){
  const a=e.store.load(reopened).p.assets[v.assetId];assert.equal(sha(png(e.store.render(a,0))),v.neutralHash)
  for(const f of v.frames){assert.equal(sha(png(e.store.render(a,f.index))),f.hash);const solved=call('skeleton.inspect_pose',{projectId:reopened,assetId:v.assetId,index:f.index}).joints;for(const j of solved)assert.ok(distance([j.x,j.y],f.target[j.boneId])<1e-6)}
 }
 put('compact-rig-markers.spriteforge',bytes);put('compact-rig-markers.png',png(sheet))
 const report={status:'actual editable native marker rigs, not accepted pixel-art',canvas:[16,16],anchor:compact.anchor,neutralFrames:8,walkFrames:32,solvedJoints:640,maxNativeError:Math.max(...Object.values(records).flatMap(v=>[v.neutralError,...v.frames.map(f=>f.error)])),portableReopenExact:true,projectHash:sha(bytes),records}
 put('marker-proof.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,records:undefined},null,2))
}finally{e.store.db.close()}
