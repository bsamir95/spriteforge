// Native mannequin-only skeletal pose study. No art copying, scaling or reauthoring.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,bounds} from '../../../core/raster.js'
import {deriveWalkRecipe} from '../motion-profile.mjs'
const dir=new URL('./',import.meta.url),base=new URL('../',dir)
const read=(n)=>readFileSync(new URL(n,base)),put=(n,d)=>writeFileSync(new URL(n,dir),d),sha=b=>createHash('sha256').update(b).digest('hex')
const proof=JSON.parse(read('proof.json')),rigProof=JSON.parse(read('qa/native-rig-proof.json'))
const directions=['down','up','right','left']
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])
function rotate([x,y],a){return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]}
const norm=a=>Math.atan2(Math.sin(a),Math.cos(a))
function rigPoints(j){const points={root:j.root,head:j.head,torso:j.torso,hips:j.hips};for(const s of ['near','far'])for(const [a,b] of [['thigh','hip'],['shin','knee'],['foot','ankle'],['upper-arm','shoulder'],['forearm','elbow'],['hand','hand']])points[s+'-'+a]=j[s][b];return points}
function poseSteps(asset,rest,pose,frame){
 const pts=rigPoints(pose),rotations={}
 for(const bone of asset.skeleton.bones){const child=asset.skeleton.bones.find(x=>x.parentId===bone.id);rotations[bone.id]=child&&/(?:-thigh|-shin|-upper-arm|-forearm)$/.test(bone.id)?norm(angle(pts[bone.id],pts[child.id])-angle(rest[bone.id],rest[child.id])):0}
 return asset.skeleton.bones.map(b=>{const parent=pts[b.parentId]??[0,0],parentAngle=rotations[b.parentId]??0,p=pts[b.id],local=rotate([p[0]-parent[0],p[1]-parent[1]],-parentAngle);return {tool:'skeleton.pose',args:{assetId:asset.id,index:frame,boneId:b.id,x:local[0]-b.offset[0],y:local[1]-b.offset[1],degrees:norm(rotations[b.id]-parentAngle)*180/Math.PI}}})
}
function stats(r){
 const active=[],colors=new Set,seen=new Set;let touchesEdge=0,partial=0
 for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){let p=(y*r.w+x)*4,a=r.data[p+3];if(a===0)continue;active.push(p/4);if(a!==255)partial++;colors.add(r.data.subarray(p,p+3).toString('hex'));if(x===0||x===r.w-1||y===0||y===r.h-1)touchesEdge++}
 const cells=new Set(active),components=[]
 for(const i of active){if(seen.has(i))continue;const q=[i];seen.add(i);for(let z=0;z<q.length;z++){const j=q[z],x=j%r.w,y=Math.floor(j/r.w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const k=(y+dy)*r.w+x+dx;if(x+dx<0||x+dx>=r.w||!cells.has(k)||seen.has(k))continue;seen.add(k);q.push(k)}}components.push(q.length)}
 // 4-connectivity of background; count enclosed transparent holes separately.
 const exterior=new Set(),q=[];for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){let i=y*r.w+x;if((x===0||y===0||x===r.w-1||y===r.h-1)&&!cells.has(i)){q.push(i);exterior.add(i)}}
 for(let z=0;z<q.length;z++){const j=q[z],x=j%r.w,y=Math.floor(j/r.w);for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){if(x+dx<0||x+dx>=r.w||y+dy<0||y+dy>=r.h)continue;const k=(y+dy)*r.w+x+dx;if(!cells.has(k)&&!exterior.has(k)){exterior.add(k);q.push(k)}}}
 return {opaque:active.length,bounds:bounds(r),components:components.sort((a,b)=>b-a),enclosedTransparentPixels:r.w*r.h-active.length-exterior.size,partial,touchesEdge,colors:[...colors].sort()}
}
const records=[]
for(const profile of proof.profiles){
 const pp=rigProof.profiles.find(p=>p.id===profile.id),src=read(pp.projectFile),sourceHash=sha(src),recipe=deriveWalkRecipe(profile,{depthScale:1}),[w,h]=profile.canvas,sheet=bitmap(w*recipe.frameCount,h*4),record={profileId:profile.id,canvas:profile.canvas,sourceHash,recipe,directions:{},sheet:profile.id+'-walk.png'}
 const e=new Engine(':memory:')
 try{
 const call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result},pid=call('project.import_file',{data:src.toString('base64')}).id,go=(t,a={})=>call(t,{projectId:pid,...a})
 for(const [d,dirIndex] of directions.map((x,i)=>[x,i])){
  const id=pp.group.mannequin.set[d],a=()=>e.store.load(pid).p.assets[id],rest=pp.group.mannequin.views[d].joints,orig=a(),origStats=stats(e.store.render(orig,0)),sourceColors=new Set(orig.layers.flatMap(l=>stats(e.store.render(orig,0,l.id)).colors))
  // Duplicate before posing, preserve the unchanged neutral frame content in source project.
  for(let i=1;i<recipe.frameCount;i++)go('timeline.frame',{assetId:id,index:i-1,action:'duplicate'})
  const frames=[],bootHistory={},bootOrigins={},hashes=[]
  for(const f of recipe.views[d].frames){
   go('timeline.frame',{assetId:id,index:f.index,action:'update',tag:'walk-study',duration:recipe.frameMs})
   go('workflow.batch',{steps:poseSteps(a(),rest,f.joints,f.index)})
   const posed=a(),solved=go('skeleton.inspect_pose',{assetId:id,index:f.index}),target=rigPoints(f.joints)
   for(const p of solved.joints){assert.ok(dist([p.x,p.y],target[p.boneId])<1e-5)}
   const rendered=e.store.render(posed,f.index),frameStats=stats(rendered),hash=sha(png(rendered));assert.equal(frameStats.partial,0);assert.ok(frameStats.opaque>0)
   assert.ok(frameStats.colors.every(c=>sourceColors.has(c)),'Pose introduced non-palette color')
   blit(sheet,rendered,f.index*w,dirIndex*h);hashes.push(hash)
   const boots={}
   for(const side of ['near','far']){
    const layer=posed.layers.find(l=>l.name===side[0].toUpperCase()+side.slice(1)+' boot'),boot=e.store.render(posed,f.index,layer.id),s=stats(boot)
    const sole=[]
    for(let y=boot.h-1;y>=0;y--){for(let x=0;x<boot.w;x++){if(boot.data[(y*boot.w+x)*4+3])sole.push([x,y])}if(sole.length)break}
    const avg=sole.length?[sole.reduce((p,c)=>p+c[0],0)/sole.length,sole[0][1]]:null
    const absolute=avg?.map((x,i)=>x+f.projectedWorld[i]),support=f.contacts[side].support
    const drift=support&&bootHistory[side]&&absolute?dist(absolute,bootHistory[side]):null
    if(support&&absolute&&!bootOrigins[side])bootOrigins[side]=absolute
    const cumulativeDrift=support&&absolute&&bootOrigins[side]?dist(absolute,bootOrigins[side]):null
    if(!support)delete bootOrigins[side]
    const matchingCompositePixels=sole.filter(([x,y])=>{const i=(y*boot.w+x)*4;return rendered.data.subarray(i,i+4).equals(boot.data.subarray(i,i+4))}).length
    if(support&&absolute)bootHistory[side]=absolute;else delete bootHistory[side]
    boots[side]={support,solePixels:sole,absoluteCentroid: absolute??null,adjacentSupportDrift:drift,driftFromContact:cumulativeDrift,matchingCompositeSolePixels:matchingCompositePixels,opaque:s.opaque,components:s.components}
   }
   frames.push({index:f.index,phase:f.phase,hash,stats:frameStats,boots})
  }
  record.directions[d]={neutralStats:origStats,distinctFrames:new Set(hashes).size,frames}
 }
 put(record.sheet,png(sheet))
 record.sourceProtected=sha(read(pp.projectFile))===sourceHash
 record.summary={frames:recipe.frameCount*4,frameArtifacts:Object.values(record.directions).flatMap(v=>v.frames).filter(f=>f.stats.components.length>1).length,enclosedHoleFrames:Object.values(record.directions).flatMap(v=>v.frames).filter(f=>f.stats.enclosedTransparentPixels>0).length,edgeTouchedFrames:Object.values(record.directions).flatMap(v=>v.frames).filter(f=>f.stats.touchesEdge>0).length,missingBootFrames:Object.values(record.directions).flatMap(v=>v.frames).filter(f=>Object.values(f.boots).some(b=>b.opaque===0)).length,maxBootContactDrift:Math.max(0,...Object.values(record.directions).flatMap(v=>v.frames.flatMap(f=>Object.values(f.boots).map(b=>b.driftFromContact??0)))),maxAdjacentBootDrift:Math.max(0,...Object.values(record.directions).flatMap(v=>v.frames.flatMap(f=>Object.values(f.boots).map(b=>b.adjacentSupportDrift??0))))}
 const exported=Buffer.from(go('project.export_file').data,'base64');record.portableProject={file:profile.id+'-walk.spriteforge',bytes:exported.length,sha256:sha(exported)};if(exported.length<=4000000){const reopened=call('project.import_file',{data:exported.toString('base64')}).id;for(const d of directions){const a=e.store.load(reopened).p.assets[pp.group.mannequin.set[d]];for(const f of record.directions[d].frames){assert.equal(sha(png(e.store.render(a,f.index))),f.hash)}}put(record.portableProject.file,exported);record.portableProject.saved=true;record.portableProject.reopenExact=true}else{record.portableProject.saved=false}records.push(record);console.log(profile.id,JSON.stringify(record.summary),'distinct',Object.fromEntries(Object.entries(record.directions).map(([k,v])=>[k,v.distinctFrames])))
 }finally{e.store.db.close()}
}
put('proof.json',JSON.stringify({status:'geometry and actual native raster study; not production visual acceptance',directionOrder:directions,records},null,2)+'\n')
