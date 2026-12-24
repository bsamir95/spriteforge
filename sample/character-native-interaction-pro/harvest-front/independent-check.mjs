import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {Engine} from '../../../core/index.js'
import {solveSkeleton} from '../../../core/skeleton.js'
import {bounds,decode,region} from '../../../core/raster.js'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),q=JSON.parse(read('proof.json')),bytes=read('harvest.spriteforge')
assert.equal(sha(bytes),q.projectHash)
const originalBytes=read('../../character-stylized-walk-pro/art/styled-walk.spriteforge');assert.equal(sha(originalBytes),q.sourceHash)
const original=JSON.parse(originalBytes).project,e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,P=e.store.load(id).p,a=P.assets[q.assetId],src=P.assets[q.sourceIds.down],old=src.frames.length
const layer=n=>a.layers.find(l=>l.name===n).id,rest=solveSkeleton(a.skeleton,{}),set=im=>new Set([...Array(1024).keys()].filter(i=>im.data[4*i+3])),dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y),pair=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']]
function touch(a,b){return [...a].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>b.has(j)&&Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))}
function componentCount(cells){const p=new Set(cells);let n=0;while(p.size){n++;const k=p.values().next().value,st=[k];p.delete(k);while(st.length){const v=st.pop(),x=v%32,y=Math.floor(v/32);for(const [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<32&&b>=0&&b<32&&p.delete(b*32+a))st.push(b*32+a)}}return n}
try {
 for(const k of Object.values(q.sourceIds))assert.deepEqual({...P.assets[k],projectId:original.assets[k].projectId},original.assets[k])
 assert.deepEqual(a.skeleton.bones,src.skeleton.bones);assert.equal(a.skeleton.chains.length,4)
 assert.deepEqual(a.clips.filter(c=>c.tag!=='harvest'),src.clips)
 let oldLayers=0
 for(let f=0;f<old;f++){
  assert.deepEqual(e.store.render(a,f).data,e.store.render(src,f).data)
  for(const l of src.layers){assert.deepEqual(e.store.render(a,f,layer(l.name)).data,e.store.render(src,f,l.id).data);oldLayers++}
  for(const k of [q.worldLayerId,q.heldLayerId])assert.equal(set(e.store.render(a,f,k)).size,0)
 }
 const clip=a.clips.find(c=>c.tag==='harvest');assert.equal(clip.direction,'down');assert.equal(clip.loop,false);assert.equal(clip.order.length,7)
 assert.equal(q.records.length,7);assert.deepEqual(clip.order,q.records.map(r=>r.frame))
 const rows=[],boots={};let maxLength=0,maxIk=0,graspCount=0,groundHash,contactHash,sourceShape
 for(const [i,index]of clip.order.entries()){
  const r=q.records[i],f=a.frames[index],j=solveSkeleton(a.skeleton,f),pose=call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index}),im=e.store.render(a,index),world=e.store.render(a,index,q.worldLayerId),held=e.store.render(a,index,q.heldLayerId)
  assert.equal(sha(im.data),r.hash);assert.equal(im.data.some((v,k)=>k%4===3&&v!==0&&v!==255),false)
  const wasHeld=i>=3
  assert.equal(set(world).size,wasHeld?0:29);assert.equal(set(held).size,wasHeld?29:0)
  const crop=wasHeld?held:world,activeId=wasHeld?q.heldLayerId:q.worldLayerId
  assert.equal(sha(crop.data),r.cropHash);assert.equal(componentCount(set(crop)),1)
  const b=bounds(crop),local=Buffer.from(region(crop,b.x,b.y,b.w,b.h).data)
  sourceShape??=local;assert.deepEqual(local,sourceShape,'Produce geometry or colors changed while lifted')
  if(i<3){groundHash??=sha(world.data);assert.equal(sha(world.data),groundHash)}
  if(i===3){contactHash=sha(held.data);assert.equal(contactHash,groundHash)}
  for(const [u,v]of pair){const d=Math.abs(dist(j.get(u),j.get(v))-dist(rest.get(u),rest.get(v)));maxLength=Math.max(maxLength,d);assert.ok(d<1e-10)}
  maxIk=Math.max(maxIk,...pose.contacts.map(c=>c.error));assert.ok(pose.contacts.every(c=>c.error<1e-10))
  for(const k of ['near-foot','far-foot','root'])assert.ok(dist(j.get(k),rest.get(k))<1e-8)
  for(const role of ['Near boot','Far boot']){const h=sha(e.store.render(a,index,layer(role)).data);boots[role]??=h;assert.equal(h,boots[role])}
  const own=new Map;for(const k of f.layerOrder)for(const p of set(e.store.render(a,index,k)))own.set(p,k)
  const mine=id=>new Set([...own].filter(([_,v])=>v===id).map(([k])=>k)),cropVisible=mine(activeId),near=touch(cropVisible,mine(layer('Near hand'))),far=touch(cropVisible,mine(layer('Far hand')))
  assert.equal(near,wasHeld);assert.equal(far,false);assert.ok(cropVisible.size>=12)
  if(f.event==='harvest_grasp'){graspCount++;assert.equal(i,3);assert.equal(near,true)}
  else assert.equal(f.event,undefined)
  rows.push({frame:index,event:f.event??null,ownership:wasHeld?'held':'world',cropBounds:b,visibleCropPixels:cropVisible.size,visibleNearHandContact:near,visibleFarHandContact:far,compositeHash:sha(im.data)})
 }
 assert.equal(graspCount,1)
 const z=unzipSync(read('harvest-sheet.zip')),meta=JSON.parse(strFromU8(z['sheet.json'])),atlas=decode(Buffer.from(z['sheet.png']));assert.equal(meta.frames.length,rows.length)
 for(const [i,f]of meta.frames.entries()){const r=q.records[i];assert.equal(sha(region(atlas,...f.rect).data),r.hash);assert.equal(f.duration,r.duration);assert.equal(f.event??null,r.event??null);assert.equal(f.frame,r.frame);assert.deepEqual(f.anchor,[.5,.875])}
 const report={projectHash:q.projectHash,sourceHash:q.sourceHash,assetId:q.assetId,sourceEightExact:true,oldNativeFramesExact:old,oldLayerRendersExact:oldLayers,oldAddedLayersHidden:true,uniquePhysicalCrop:true,worldPositionStableBeforeGrip:true,sameCropPixelsAtTransfer:true,plantedFrames:3,heldFrames:4,visibleGraspCount:graspCount,visibleHeldContacts:4,preGraspContacts:0,fixedBootMasksExact:true,maxProjectedArmLegLengthDrift:maxLength,maxContinuousIkError:maxIk,atlasExportExact:true,rows}
 fs.writeFileSync(new URL('independent-proof.json',here),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,rows:undefined}))
}finally{e.store.db.close()}
