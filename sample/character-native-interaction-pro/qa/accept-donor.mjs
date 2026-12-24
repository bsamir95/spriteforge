// Independent native-action donor QA. Only the actual portable source is input.
// Usage: node accept-donor.mjs <portable> <proof> <tag> <event> <report> [config.json]
// Optional config: {eventVisible:[layerName,...],eventContacts:[[layerA,layerB,maxManhattan=1],...],
// perFrameContacts:[[layerA,layerB,maxManhattan=1],...],allowBoundary:[frameIndex,...],
// eventOnlyVisible:[layerName,...],transfer:{world,held,hand},
// multiClip:{tag:{count,loop,event},...} for explicitly reviewed multi-action donors.
// Set event argument "-" for a zero-event clip; enable only with explicit multiClip.
// requireStableFeet:true, requireStableBoots:true}. Contact checks do not replace visual action review.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {Engine} from '../../../core/index.js'
import {solveSkeleton,skeletonContacts} from '../../../core/skeleton.js'
import {bounds,decode,region} from '../../../core/raster.js'
const [port,proof,tag,event,output,configPath]=process.argv.slice(2)
assert.ok(port&&proof&&tag&&event&&output)
const cfg=configPath?JSON.parse(fs.readFileSync(configPath)):{},sha=x=>createHash('sha256').update(x).digest('hex')
const source=new URL('../../character-stylized-walk-pro/art/styled-walk.spriteforge',import.meta.url),sourceProof=JSON.parse(fs.readFileSync(new URL('../../character-stylized-walk-pro/art/walk-art-proof.json',import.meta.url)))
const integrated=new URL('../../character-native-field-pro/integrated/field-actions.spriteforge',import.meta.url),intProof=JSON.parse(fs.readFileSync(new URL('../../character-native-field-pro/integrated/proof.json',import.meta.url)))
const raw=fs.readFileSync(port),q=JSON.parse(fs.readFileSync(proof)),srcRaw=fs.readFileSync(source),base=JSON.parse(srcRaw).project,master=JSON.parse(fs.readFileSync(integrated)).project
assert.equal(sha(raw),q.projectHash);assert.equal(q.sourceHash,sha(srcRaw));assert.deepEqual(q.sourceIds,sourceProof.group)
const e=new Engine(':memory:')
const call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
const id=call('project.import_file',{data:raw.toString('base64')}).id,p=e.store.load(id).p,a=p.assets[q.assetId],old=9,clone=structuredClone
const strip=({projectId,...r})=>r
const point=k=>[k%32,Math.floor(k/32)]
const pixels=im=>new Set(Array.from({length:1024},(_,k)=>k).filter(k=>im.data[k*4+3]!==0))
const blank=im=>pixels(im).size===0,binary=im=>im.w===32&&im.h===32&&im.data.every((v,i)=>i%4!==3||v===0||v===255)
const dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
const minDistance=(a,b)=>{let v=Infinity;for(const x of a)for(const y of b){const [ax,ay]=point(x),[bx,by]=point(y);v=Math.min(v,Math.abs(ax-bx)+Math.abs(ay-by))}return Number.isFinite(v)?v:null}
const pairs=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']]
function owners(asset,i) {
 const f=asset.frames[i], order=f.layerOrder??asset.layers.map(l=>l.id), owner=new Map, comps=Buffer.alloc(4096)
 assert.equal(new Set(order).size,order.length)
 for(const lid of order){
  const layer=asset.layers.find(l=>l.id===lid);assert.ok(layer)
  const alpha=layer.opacity*(f.overrides[lid]?.opacity??1)
  if(!layer.visible||alpha===0)continue
  assert.equal(alpha,1,'Native QA requires opaque/transparent whole-pixel layer opacity')
  assert.equal(layer.blend,'normal')
  const im=e.store.render(asset,i,lid);assert.ok(binary(im),'Invalid isolated RGBA')
  for(const k of pixels(im)){owner.set(k,layer.name);im.data.copy(comps,k*4,k*4,k*4+4)}
 }
 assert.deepEqual(comps,e.store.render(asset,i).data,'Independent layer owner replay mismatch')
 return n=>new Set([...owner].filter(([,name])=>name===n).map(([k])=>k))
}
function connectedComponents(cells){
 const pending=new Set(cells),sizes=[]
 while(pending.size){const start=pending.values().next().value,stack=[start];pending.delete(start);let count=0
  while(stack.length){const k=stack.pop(),[x,y]=point(k);count++;for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(u>=0&&u<32&&v>=0&&v<32&&pending.delete(v*32+u))stack.push(v*32+u)}
  sizes.push(count)
 }
 return sizes.sort((a,b)=>b-a)
}
try{
 assert.ok(a?.skeleton,'Missing donor skeleton')
 const clip=a.clips.find(c=>c.tag===tag);assert.ok(clip);const dir=clip.direction,orig=p.assets[q.sourceIds[dir]],target=master.assets[intProof.group[dir]],extra=a.layers.filter(l=>!orig.layers.some(x=>x.name===l.name)),extraIds=new Set(extra.map(l=>l.id)),baseLayerMap={}
 assert.ok(orig&&target);assert.equal(orig.frames.length,old)
 assert.deepEqual(p.style,base.style)
 for(const v of Object.values(sourceProof.group))assert.deepEqual(strip(p.assets[v]),strip(base.assets[v]),'Original source mutated '+v)
 for(const k of ['width','height','pivot','anchor','styleId','styleVersion','perspective','pixelScale','worldScale','tileSize','gameSockets','rigs','poseLibrary'])assert.deepEqual(a[k],orig[k],k+' differs')
 assert.deepEqual(a.anchor,[.5,.875]);assert.deepEqual(a.pivot,[.5,.5])
 assert.deepEqual(a.skeleton.bones,target.skeleton.bones)
 assert.equal(a.skeleton.mirrorX,target.skeleton.mirrorX)
 // Compare chain geometry and ordering disregarding only generated chain IDs.
 assert.deepEqual(a.skeleton.chains.map(({id,...c})=>c),target.skeleton.chains.map(({id,...c})=>c),'Donor cannot safely map to integrated rig')
 for(const l of orig.layers){const other=a.layers.find(x=>x.name===l.name);assert.ok(other);assert.deepEqual({...other,id:l.id},l);baseLayerMap[other.id]=l.id}
 assert.deepEqual(a.skeleton.bindings.map(b=>({...b,layerId:baseLayerMap[b.layerId]})),orig.skeleton.bindings)
 assert.equal(new Set(a.layers.map(l=>l.name)).size,a.layers.length);assert.equal(orig.layers.length,16);assert.ok(extra.length>0)
 for(const l of extra){assert.ok(!l.attachment&&!l.vector&&!l.mask&&l.opacity===1&&l.visible&&l.blend==='normal');assert.ok(blank(e.store.pixels(a,l.pixels)),'Extra layer base must be blank '+l.name)}
 const multi=cfg.multiClip
 let frames
 if(multi){
  const tags=Object.keys(multi)
  assert.ok(tags.length>1&&tags.length<=4&&tags.includes(tag))
  assert.equal(a.clips.length,orig.clips.length+tags.length)
  assert.deepEqual(a.clips.filter(c=>!tags.includes(c.tag)),orig.clips)
  let next=old
  for(const [name,spec]of Object.entries(multi)){
   assert.ok(Number.isInteger(spec.count)&&spec.count>=3&&spec.count<=12&&typeof spec.loop==='boolean')
   assert.ok(spec.event===null||typeof spec.event==='string')
   const cs=a.clips.filter(c=>c.tag===name);assert.equal(cs.length,1)
   const c=cs[0];assert.equal(c.direction,dir);assert.equal(c.loop,spec.loop)
   assert.deepEqual(c.order,Array.from({length:spec.count},(_,i)=>next+i))
   const events=c.order.flatMap(i=>a.frames[i].event==null?[]:[a.frames[i].event])
   assert.deepEqual(events,spec.event===null?[]:[spec.event])
   assert.ok(c.order.every(i=>a.frames[i].tag===name));next+=spec.count
  }
  assert.equal(a.frames.length,next)
  assert.equal(multi[tag].event,event==='-'?null:event)
  frames=clip.order.length
 }else{
  assert.notEqual(event,'-')
  assert.equal(a.clips.length,3);assert.deepEqual(a.clips.filter(c=>c.tag!==tag),orig.clips);assert.equal(clip.loop,false)
  frames=a.frames.length-old;assert.ok(frames>=6&&frames<=8);assert.deepEqual(clip.order,Array.from({length:frames},(_,i)=>old+i))
 }
 const names=a.layers.map(l=>l.name);for(const name of [...(cfg.eventVisible??[]),...(cfg.eventContacts??[]).flatMap(x=>x.slice(0,2)),...(cfg.perFrameContacts??[]).flatMap(x=>x.slice(0,2)),...(cfg.eventOnlyVisible??[]),...Object.values(cfg.transfer??{})])assert.ok(names.includes(name),'Unknown configured layer '+name)
 let oldLayerRenders=0,newLayersInOld=0
 for(let i=0;i<old;i++){
  assert.deepEqual(e.store.render(a,i),e.store.render(orig,i))
  const f=clone(a.frames[i])
  for(const k of extraIds){assert.equal(f.overrides[k]?.opacity,0,'New raster layer not explicitly hidden in prior frame');assert.ok(blank(e.store.render(a,i,k)));delete f.overrides[k];newLayersInOld++}
  f.overrides=Object.fromEntries(Object.entries(f.overrides).map(([k,v])=>[baseLayerMap[k],v]))
  if(f.layerOrder)f.layerOrder=f.layerOrder.filter(l=>!extraIds.has(l)).map(l=>baseLayerMap[l])
  assert.deepEqual(f,orig.frames[i],'Original frame metadata drift')
  for(const l of a.layers.filter(l=>!extraIds.has(l.id))){assert.deepEqual(e.store.render(a,i,l.id),e.store.render(orig,i,baseLayerMap[l.id]));oldLayerRenders++}
 }
 let events=0,maxIkError=0,maxSegmentDrift=0,rows=[],boundary=[],bootHashes={},rest=solveSkeleton(a.skeleton,{}),footDisplacements=[],extraEverVisible=new Set,transferEvidence=null
 for(const i of clip.order){
  const f=a.frames[i],im=e.store.render(a,i),b=bounds(im),owned=owners(a,i),eventFrame=f.event!==undefined&&f.event!==null
  assert.ok(binary(im)&&b&&b.w>0&&b.h>0,'Invalid native frame '+i);assert.equal(f.tag,tag);assert.ok(Number.isFinite(f.duration)&&f.duration>=10&&f.duration<=60000)
  if(eventFrame){assert.equal(f.event,event);events++}
  if(b.x===0||b.y===0||b.x+b.w===32||b.y+b.h===32){boundary.push(i);assert.ok((cfg.allowBoundary??[]).includes(i),'Unreviewed boundary contact '+i)}
  const joints=solveSkeleton(a.skeleton,f),contacts=skeletonContacts(a.skeleton,f,joints)
  for(const c of contacts){maxIkError=Math.max(maxIkError,c.error);assert.ok(c.error<1e-7,'IK target drift')}
  for(const [u,v] of pairs){const d=Math.abs(dist(joints.get(u),joints.get(v))-dist(rest.get(u),rest.get(v)));maxSegmentDrift=Math.max(maxSegmentDrift,d);assert.ok(d<1e-7,'Limb length drift')}
  const feet=['near-foot','far-foot','root'].map(k=>dist(joints.get(k),rest.get(k)));footDisplacements.push(feet)
  if(cfg.requireStableFeet)assert.ok(feet.every(d=>d<1e-7),'Support foot/root drift')
  if(cfg.requireStableBoots)for(const n of ['Near boot','Far boot']){const hash=sha(e.store.render(a,i,a.layers.find(l=>l.name===n).id).data);bootHashes[n]??=hash;assert.equal(hash,bootHashes[n],'Boot raster drift')}
  const counts=Object.fromEntries(extra.map(l=>[l.name,owned(l.name).size]));for(const [n,v]of Object.entries(counts))if(v>0)extraEverVisible.add(n)
  if(eventFrame)for(const name of cfg.eventVisible??[])assert.ok(owned(name).size,'Invisible critical event layer '+name)
  for(const name of cfg.eventOnlyVisible??[])assert.equal(owned(name).size>0,eventFrame,'Cue visibility does not match unique event '+name)
  if(cfg.transfer){
   const {world,held,hand}=cfg.transfer
   assert.ok(events ? owned(held).size>0&&owned(world).size===0 : owned(world).size>0&&owned(held).size===0,'Transfer ownership must not duplicate or disappear')
   const inactive=events?world:held
   assert.ok(blank(e.store.render(a,i,a.layers.find(l=>l.name===inactive).id)),'Inactive transferred object raster must be empty')
   if(events){const d=minDistance(owned(held),owned(hand));assert.ok(d!==null&&d<=1,'Held object lacks visible hand contact')}
   if(eventFrame){
    assert.ok(i>old)
    const prev=e.store.render(a,i-1,a.layers.find(l=>l.name===world).id)
    const now=e.store.render(a,i,a.layers.find(l=>l.name===held).id)
    assert.deepEqual(prev,now,'Object raster shifts/changes at world to held transfer')
    transferEvidence={frame:i,unchangedRgbaAtTransfer:true,sha256:sha(now.data),afterVisibleHand:true}
   }
  }
  const contactChecks=[]
  for(const [n,m,v=1]of [...(cfg.perFrameContacts??[]),...(eventFrame?cfg.eventContacts??[]:[])]){const d=minDistance(owned(n),owned(m));assert.ok(d!==null&&d<=v,`Missing visible contact ${n}:${m} frame ${i} distance ${d}`);contactChecks.push({layers:[n,m],distance:d,limit:v})}
  const r=q.records?.find(r=>r.frame===i);if(r?.hash)assert.equal(sha(im.data),r.hash)
  rows.push({frame:i,event:f.event??null,duration:f.duration,sha256:sha(im.data),bounds:b,components:connectedComponents(pixels(im)),extraVisiblePixels:counts,eventContactChecks:contactChecks,footDisplacements:feet})
 }
 assert.equal(events,event==='-'?0:1,'Incorrect authoritative event count')
 assert.equal(extraEverVisible.size,extra.length,'Some declared equipment layers never contribute to actual output')
 const sheet=Buffer.from(call('export.asset',{projectId:id,assetId:a.id,tag,format:'sheet',columns:frames}).data,'base64'),z=unzipSync(sheet),meta=JSON.parse(strFromU8(z['sheet.json'])),atlas=decode(Buffer.from(z['sheet.png']))
 assert.equal(meta.frames.length,frames)
 for(const [i,f]of meta.frames.entries()){const r=rows[i];assert.equal(sha(region(atlas,...f.rect).data),r.sha256);assert.equal(f.frame,r.frame);assert.equal(f.duration,r.duration);assert.equal(f.event??null,r.event);assert.deepEqual(f.anchor,a.anchor);assert.deepEqual(f.pivot,a.pivot)}
 assert.deepEqual(fs.readFileSync(port),raw);assert.deepEqual(fs.readFileSync(source),srcRaw)
 const report={portableHash:sha(raw),sourceHash:sha(srcRaw),assetId:a.id,direction:dir,tag,event:event==='-'?null:event,frames,oldFramesExact:old,oldLayerRenders,newLayersInOld,sourceEightExact:true,rigCompatible:true,exactSheet:true,extraLayers:extra.map(l=>l.name),events,boundary,maxIkError,maxSegmentDrift,
  eventVisibilityPredicates:cfg.eventVisible??[],eventContactPredicates:cfg.eventContacts??[],eventOnlyVisible:cfg.eventOnlyVisible??[],transferEvidence,eventSemanticReviewPending:true,rows}
 fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,rows:undefined}))
}finally{e.store.db.close()}
