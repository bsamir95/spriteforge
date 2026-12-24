// Diagnostic only: do not force a canonical skeleton onto existing artwork
// when its actual isolated native layers do not cover the projected joint.
import {Engine} from '../../../core/index.js'
import {decode} from '../../../core/raster.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {projectRig,directionYaw} from '../canonical-rig.mjs'
const loc=new URL('../../character-art-direction-pro/side-refinement/',import.meta.url),read=n=>readFileSync(new URL(n,loc)),proof=JSON.parse(read('proof.json')),src=read('herbalist.spriteforge'),sha=b=>createHash('sha256').update(b).digest('hex'),e=new Engine(':memory:')
const call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,r.error?.message);return r.result}
try{
 const pid=call('project.import_file',{data:src.toString('base64')}).id,go=(t,args)=>call(t,{projectId:pid,...args}),records={}
 for(const [d,yaw]of Object.entries(directionYaw)){
  const r=projectRig(yaw),a=go('asset.inspect',{assetId:proof.linked[d]}).asset,old=go('skeleton.inspect_pose',{assetId:a.id,index:0}),oldPoints=Object.fromEntries(old.joints.map(j=>[j.boneId,[j.x,j.y]])),checks=[]
  for(const b of a.skeleton.bindings){
   const l=a.layers.find(l=>l.id===b.layerId),im=decode(Buffer.from(go('render.preview',{assetId:a.id,layerId:l.id,frame:0}).data,'base64')),q=r.physicalJoints[r.aliases[b.boneId]].screen,o=oldPoints[b.boneId]
   const mirroredBone=b.boneId.replace(/^(near|far)-/,(_,v)=>(v==='near'?'far':'near')+'-'),swap=r.physicalJoints[r.aliases[mirroredBone]].screen
   const distances=[],swappedDistances=[]
   for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(im.data[(y*32+x)*4+3]===255){distances.push(Math.hypot(x+.5-q[0],y+.5-q[1]));swappedDistances.push(Math.hypot(x+.5-swap[0],y+.5-swap[1]))}
   assert.ok(distances.length, l.name)
   checks.push({role:l.name,bone:b.boneId,physicalBone:r.aliases[b.boneId],oldJoint:o,canonicalJoint:q,oldToCanonicalPx:Math.hypot(q[0]-o[0],q[1]-o[1]),distanceToNearestOpaqueTexelCenter:Math.min(...distances),swappedDistanceToNearestOpaqueTexelCenter:Math.min(...swappedDistances),remotePivotIntentional:l.name==='Neck'})
  }
  const relevant=checks.filter(c=>!c.remotePivotIntentional),asIs=relevant.reduce((s,c)=>s+c.distanceToNearestOpaqueTexelCenter,0),swapped=relevant.reduce((s,c)=>s+c.swappedDistanceToNearestOpaqueTexelCenter,0),best=swapped<asIs?'swapNearFarArtAliases':'asIs';records[d]={yaw,physicalNear:r.limbs.near,checks,asIsDistanceSum:asIs,swappedDistanceSum:swapped,bestDiagnosticMap:best,outliersOver2px:relevant.filter(c=>(best==='asIs'?c.distanceToNearestOpaqueTexelCenter:c.swappedDistanceToNearestOpaqueTexelCenter)>2).map(c=>c.role)}
 }
 assert.deepEqual(read('herbalist.spriteforge'),src)
 const tests=Object.values(records).flatMap(r=>r.checks)
 const result={sourceHash:sha(src),diagnosticOnly:true,notRebindApproval:true,sourceProtected:true,total:tests.length,over2pxToExistingLayer:tests.filter(c=>c.distanceToNearestOpaqueTexelCenter>2).length,maxJointDeltaPx:Math.max(...tests.map(c=>c.oldToCanonicalPx)),maxDistanceToLayerPx:Math.max(...tests.map(c=>c.distanceToNearestOpaqueTexelCenter)),bestMappingOutliersOver2px:Object.values(records).reduce((n,r)=>n+r.outliersOver2px.length,0),note:'Neck remote head binding intentionally excluded from best mapping; diagnostic distances are not automatic art acceptance',records}
 writeFileSync(new URL('art-fit-proof.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
 console.log(JSON.stringify(Object.fromEntries(Object.entries(records).map(([d,r])=>[d,r.outliersOver2px])),null,2));console.log({...result,records:undefined})
}finally{e.store.db.close()}
