import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,decode,resize,bounds} from '../../../core/raster.js'
import {framePlacements} from '../../../core/layer-placement.js'
import {createRecipe,posedMaps,idleJoints,directions} from './native-pose.mjs'
const here=new URL('./',import.meta.url),base=new URL('../../character-balanced-body-pro/',here),read=n=>readFileSync(new URL(n,base)),put=(n,v)=>writeFileSync(new URL(n,here),v),sha=b=>createHash('sha256').update(b).digest('hex'),data=x=>Buffer.from(x.data,'base64')
const proof=JSON.parse(read('proof.json')),rig=JSON.parse(read('qa/native-rig-proof.json'))
const modes=['mannequin','dressed'],tags=['Idle','Walk'],sides=['far','near']
const [selector='all']=process.argv.slice(2).filter(s=>!s.startsWith('--')),previewOnly=process.argv.includes('--candidate')
const mapRaster=r=>{const m=new Map;for(let i=0;i<r.w*r.h;i++){if(r.data[i*4+3]){assert.equal(r.data[i*4+3],255);m.set(i,'#'+r.data.subarray(i*4,i*4+3).toString('hex'))}}return m}
const rasterMap=(w,h,m)=>{const r=bitmap(w,h);for(const [i,color]of m){assert.ok(i>=0&&i<w*h);r.data.set([...Buffer.from(color.slice(1),'hex'),255],i*4)}return r}
const equalMaps=(a,b)=>a.size===b.size&&[...a].every(([i,c])=>b.get(i)===c)
const compose=(w,h,order,maps)=>{const r=bitmap(w,h);for(const n of order)blit(r,rasterMap(w,h,maps[n]),0,0);return r}
const points=j=>({root:j.root,hips:j.hips,torso:j.torso,head:j.head,...Object.fromEntries(sides.flatMap(s=>[['thigh','hip'],['shin','knee'],['foot','ankle'],['upper-arm','shoulder'],['forearm','elbow'],['hand','hand']].map(([b,n])=>[s+'-'+b,j[s][n]])))})
const placementSteps=(a,index,j)=>{const p=points(j);return a.skeleton.bones.map(b=>({tool:'skeleton.pose',args:{assetId:a.id,index,boneId:b.id,x:p[b.id][0]-(p[b.parentId]?.[0]??0)-b.offset[0],y:p[b.id][1]-(p[b.parentId]?.[1]??0)-b.offset[1],degrees:0}}))}
function stat(r){
 const active=new Set(mapRaster(r).keys()),seen=new Set,components=[];let edge=0
 for(const i of active){const x=i%r.w,y=Math.floor(i/r.w);if(x===0||x===r.w-1||y===0||y===r.h-1)edge++;if(seen.has(i))continue;const q=[i];seen.add(i);for(let k=0;k<q.length;k++){const j=q[k],x=j%r.w,y=Math.floor(j/r.w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const z=(y+dy)*r.w+x+dx;if(x+dx<0||x+dx>=r.w||!active.has(z)||seen.has(z))continue;seen.add(z);q.push(z)}}components.push(q.length)}
 return {bounds:bounds(r),opaque:active.size,edgePixels:edge,components:components.sort((a,b)=>b-a)}
}
function paintSteps(id,index,l,m,w,h){
 const steps=[{tool:'timeline.cel',args:{assetId:id,index,layerId:l.id,op:'clear'}}]
 // native horizontal runs, extended vertically only if exactly matching
 // RGBA rectangles; no interpolation or bitmap import shortcut.
 const pending=new Map(m)
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){
  const c=pending.get(yy*w+xx);if(!c)continue
  let ex=xx+1;while(ex<w&&pending.get(yy*w+ex)===c)ex++
  let ey=yy+1;next:while(ey<h){for(let i=xx;i<ex;i++)if(pending.get(ey*w+i)!==c)break next;ey++}
  for(let y=yy;y<ey;y++)for(let x=xx;x<ex;x++)pending.delete(y*w+x)
  steps.push({tool:'draw.stroke',args:{assetId:id,layerId:l.id,frame:index,kind:'rectangle',filled:true,points:[[xx,yy],[ex-1,ey-1]],color:c}})
 }
 return steps
}
function visible(a,index,r,e,phase,history){
 const owner=Array(r.w*r.h).fill(null),comp=bitmap(r.w,r.h),layers={}
 for(const {layer:l,over} of framePlacements(a,a.frames[index])){
  if(!l.visible||l.opacity*(over.opacity??1)===0)continue
  const v=e.store.render(a,index,l.id);layers[l.name]=v
  for(const i of mapRaster(v).keys())owner[i]=l.name
  blit(comp,v,0,0)
 }
 assert.deepEqual(comp.data,r.data,'actual layer composite mismatch')
 const counts=Object.fromEntries(a.layers.map(l=>[l.name,owner.filter(x=>x===l.name).length])),boots={}
 for(const s of sides){
  const n=(s==='far'?'Far':'Near')+' boot',boot=layers[n],own=mapRaster(boot),ys=[...own.keys()].map(i=>Math.floor(i/r.w)),y=Math.max(...ys),bottom=[...own.keys()].filter(i=>Math.floor(i/r.w)===y),actual=bottom.filter(i=>owner[i]===n)
  const support=phase?.contacts?.[s]?.support??false
  const centroid=p=>p.length?[p.reduce((z,i)=>z+i%r.w,0)/p.length,y]:null
  const absolute=centroid(actual)?.map((n,i)=>n+phase?.projectedWorld?.[i]),isolatedAbsolute=centroid(bottom)?.map((n,i)=>n+phase?.projectedWorld?.[i])
  // All authored sole pixels visible: use visible contact for quantitative
  // drift. Partial/occluded far foot stays unknown, not a false zero.
  if(!support)delete history[s]
  const measured=support&&actual.length===bottom.length&&actual.length>0
  let drift=null
  if(measured){history[s]??=absolute;drift=Math.hypot(...absolute.map((n,i)=>n-history[s][i]))}
  boots[s]={support,visiblePixels:counts[n],isolatedPixels:own.size,solePixels:actual.length,totalSolePixels:bottom.length,visibleCentroid:centroid(actual),soleState:support?(measured?'measured':'occluded-or-partial'):'swing-or-idle',absoluteCentroid:measured?absolute:null,isolatedAbsolute:support?isolatedAbsolute:null,driftFromMeasuredContact:drift}
 }
 return {visible:counts,boots}
}
const existing=existsSync(new URL('proof.json',here))?JSON.parse(readFileSync(new URL('proof.json',here))).records:[]
const records=selector==='all'?[]:existing.filter(r=>r.profileId!==selector)
for(const profile of proof.profiles.filter(p=>selector==='all'||p.id===selector)){
 const pp=rig.profiles.find(p=>p.id===profile.id),src=read(pp.projectFile),sourceHash=sha(src),recipe=createRecipe(profile),[w,h]=profile.canvas,e=new Engine(':memory:')
 const record={profileId:profile.id,canvas:profile.canvas,anchor:profile.anchor,tileUnits:profile.tileUnits,sourceHash,recipe,group:{},modes:{},sourceProtected:true}
 try{
  const call=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
  const pid=call('project.import_file',{data:src.toString('base64')}).id,go=(t,args={})=>call(t,{projectId:pid,...args})
  const asset=id=>e.store.load(pid).p.assets[id],batch=steps=>{for(let i=0;i<steps.length;i+=90)go('workflow.batch',{steps:steps.slice(i,i+90)})}
  for(const mode of modes){
   const old=pp.group[mode].set,oldHashes={},set=previewOnly?old:go('character.duplicate_direction_set',{assetId:old.down,name:profile.id+' '+mode+' native motion'}).directionSet.members
   record.group[mode]={set,sourceSet:old}
   const sheet=bitmap(w*recipe.frameCount,h*4),idleBoard=bitmap(w*2,h*4),directionsProof={}
   for(const [di,d]of directions.entries()){
    const sourceAsset=asset(old[d]),id=set[d],order=sourceAsset.layers.map(l=>l.name),source=Object.fromEntries(sourceAsset.layers.map(l=>[l.name,mapRaster(e.store.render(sourceAsset,0,l.id))])),original=e.store.render(sourceAsset,0),origHash=sha(png(original))
    oldHashes[d]=origHash
    const palette=new Set(Object.values(source).flatMap(m=>[...m.values()]))
    assert.deepEqual(compose(w,h,order,source).data,original.data)
    const total=recipe.frameCount+2,frames=[],history={}
    if(!previewOnly)for(let i=1;i<total;i++)go('timeline.frame',{assetId:id,index:i-1,action:'duplicate'})
    for(let index=0;index<total;index++){
     const tag=index<2?'Idle':'Walk',position=index<2?index:index-2,phase=tag==='Walk'?recipe.views[d].frames[position]:{index:position,joints:idleJoints(profile.views[d].joints,position,h===16)},duration=tag==='Walk'?recipe.frameMs:350,maps=posedMaps(profile,d,mode,source,order,phase,tag)
     const intended=compose(w,h,order,maps)
     const stats=stat(intended)
     if(stats.edgePixels||stats.components.length!==1)console.log('VISUAL FLAG',profile.id,mode,d,index,JSON.stringify(stats))
     if(!previewOnly){
      go('timeline.frame',{assetId:id,index,action:'update',tag,duration})
      const a=asset(id);if(index!==0)batch(placementSteps(a,index,phase.joints))
      const posed=asset(id),steps=[]
      for(const l of posed.layers){const current=mapRaster(e.store.render(posed,index,l.id));if(!equalMaps(current,maps[l.name]))steps.push(...paintSteps(id,index,l,maps[l.name],w,h))}
      batch(steps)
      const final=asset(id),actual=e.store.render(final,index)
      assert.deepEqual(actual.data,intended.data,'Actual SpriteForge pixels differ at '+profile.id+' '+mode+' '+d+' '+index)
      const pose=go('skeleton.inspect_pose',{assetId:id,index}),p=points(phase.joints)
      for(const j of pose.joints)assert.ok(Math.hypot(j.x-p[j.boneId][0],j.y-p[j.boneId][1])<1e-5)
      const px=mapRaster(actual);for(const c of px.values())assert.ok(palette.has(c),'Foreign visible palette '+c)
      const api=decode(data(go('render.preview',{assetId:id,frame:index})))
      assert.deepEqual(api.data,actual.data)
      frames.push({index,position,tag,duration,hash:sha(png(actual)),phase:phase.phase??'idle',stats,...visible(final,index,actual,e,tag==='Walk'?phase:null,history),celOverrides:Object.values(final.frames[index].overrides??{}).filter(o=>o.pixels).length})
     }
     blit(tag==='Walk'?sheet:idleBoard,intended,position*w,di*h)
    }
    if(!previewOnly){
     // Actual direction sheets and per-direction motion GIF through public export.
     for(const scale of [1,4])put(profile.id+'-'+mode+'-'+d+'-walk-'+scale+'x.gif',data(go('export.asset',{assetId:id,tag:'Walk',format:'gif',scale})))
     assert.equal(sha(png(e.store.render(asset(old[d]),0))),origHash)
     directionsProof[d]={assetId:id,sourceHash:origHash,clips:Object.fromEntries(tags.map(tag=>[tag,{frames:frames.filter(f=>f.tag===tag),distinctFrames:new Set(frames.filter(f=>f.tag===tag).map(f=>f.hash)).size}]))}
     console.log('NATIVE',profile.id,mode,d,frames.length)
    }
   }
   for(const [name,im]of [['walk',sheet],['idle',idleBoard]]){const fn=profile.id+'-'+mode+'-'+name+(previewOnly?'-candidate':'');put(fn+'-1x.png',png(im));put(fn+'-4x.png',png(resize(im,im.w*4,im.h*4)))}
   record.modes[mode]={directions:directionsProof,sourceHashes:oldHashes,sheet:profile.id+'-'+mode+'-walk-1x.png'}
   if(!previewOnly){
    const exportResult=go('character.export_direction_set',{assetId:set.down,tags,columns:recipe.frameCount})
    put(profile.id+'-'+mode+'-directional.zip',data(exportResult))
    record.modes[mode].exportMetadata=exportResult.metadata
   }
  }
  if(previewOnly)continue
  record.directions=record.modes.dressed.directions
  const exported=data(go('project.export_file'))
  record.portableProject={file:profile.id+'-motion.spriteforge',sha256:sha(exported),bytes:exported.length,reopenExact:false}
  const reopened=call('project.import_file',{data:exported.toString('base64')}).id
  const all=[]
  for(const mode of modes)for(const d of directions){
   const id=record.group[mode].set[d],a=e.store.load(reopened).p.assets[id],sourceId=record.group[mode].sourceSet[d]
   assert.equal(sha(png(e.store.render(e.store.load(reopened).p.assets[sourceId],0))),record.modes[mode].sourceHashes[d])
   for(const clip of Object.values(record.modes[mode].directions[d].clips))for(const f of clip.frames){assert.equal(sha(png(e.store.render(a,f.index))),f.hash);all.push(f)}
  }
  record.portableProject.reopenExact=true;record.sourceProtected=sha(read(pp.projectFile))===sourceHash
  assert.ok(record.sourceProtected)
  put(record.portableProject.file,exported)
  record.summary={frames:all.length,edgeFrames:all.filter(f=>f.stats.edgePixels).length,disconnectedFrames:all.filter(f=>f.stats.components.length!==1).length,missingBootLayerFrames:all.filter(f=>Object.values(f.boots).some(b=>!b.isolatedPixels)).length,unknownSupportFrames:all.flatMap(f=>Object.values(f.boots)).filter(b=>b.support&&b.soleState!=='measured').length,measuredSupportFrames:all.flatMap(f=>Object.values(f.boots)).filter(b=>b.support&&b.soleState==='measured').length,maxMeasuredSupportDrift:Math.max(0,...all.flatMap(f=>Object.values(f.boots).map(b=>b.driftFromMeasuredContact??0)))}
  records.push(record)
  put('proof.json',JSON.stringify({status:'Native pose-specific editable cels; geometric/projected motion not user visual acceptance',directionOrder:directions,records},null,2)+'\n')
  console.log('COMPLETE',profile.id,record.summary)
 }finally{e.store.db.close()}
}
