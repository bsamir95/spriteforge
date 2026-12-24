import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {Engine} from '../../../core/index.js'
import {solveSkeleton} from '../../../core/skeleton.js'
import {bitmap,blit,bounds,decode,region} from '../../../core/raster.js'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),q=JSON.parse(read('proof.json')),bytes=read('plant.spriteforge'),srcBytes=fs.readFileSync(new URL('../../character-stylized-walk-pro/art/styled-walk.spriteforge',import.meta.url))
assert.equal(sha(bytes),q.projectHash);assert.equal(sha(srcBytes),q.sourceHash)
const e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,P=e.store.load(id).p,a=P.assets[q.assetId],src=P.assets[q.sourceIds.down],original=JSON.parse(srcBytes).project
const layer=n=>a.layers.find(l=>l.name===n).id,old=src.frames.length,rest=solveSkeleton(a.skeleton,{}),cells=im=>new Set([...Array(1024).keys()].filter(i=>im.data[4*i+3]))
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>b.has(j)&&Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))
function components(values){const s=new Set(values),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%32,y=Math.floor(i/32);n++;for(const[a,b]of[[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<32&&b>=0&&b<32&&s.delete(b*32+a))q.push(b*32+a)}out.push(n)}return out.sort((a,b)=>b-a)}
const pairs=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']],dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
try{
 for(const [id,asset] of Object.entries(original.assets))assert.deepEqual({...P.assets[id],projectId:asset.projectId},asset)
 assert.deepEqual(a.skeleton.bones,src.skeleton.bones);assert.equal(a.skeleton.chains.length,4);assert.equal(a.skeleton.bindings.length,16)
 assert.deepEqual(a.clips.filter(c=>c.tag!=='plant'),src.clips)
 const clip=a.clips.find(c=>c.tag==='plant');assert.equal(clip.loop,false);assert.equal(clip.direction,'down');assert.equal(clip.order.length,7)
 let isolatedOld=0
 for(let i=0;i<old;i++){
  assert.deepEqual(e.store.render(a,i).data,e.store.render(src,i).data)
  for(const l of src.layers){assert.deepEqual(e.store.render(a,i,layer(l.name)).data,e.store.render(src,i,l.id).data);isolatedOld++}
  for(const l of [q.pouchId,q.seedId])assert.equal(cells(e.store.render(a,i,l)).size,0)
 }
 const records=[],boots={},events=[];let maxLength=0,maxContact=0,heldContacts=0,seedContact=0,minMargin=32,seedGroundFrames=0
 for(const r of q.records){
  const frame=a.frames[r.frame],j=solveSkeleton(a.skeleton,frame),pose=call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index:r.frame})
  for(const [u,v]of pairs){const d=Math.abs(dist(j.get(u),j.get(v))-dist(rest.get(u),rest.get(v)));maxLength=Math.max(d,maxLength);assert.ok(d<1e-10)}
  maxContact=Math.max(maxContact,...pose.contacts.map(c=>c.error));assert.ok(pose.contacts.every(c=>c.error<1e-10))
  for(const k of ['near-foot','far-foot','root'])assert.ok(dist(j.get(k),rest.get(k))<1e-10)
  const im=e.store.render(a,r.frame),pouch=e.store.render(a,r.frame,q.pouchId),seed=e.store.render(a,r.frame,q.seedId),body=bitmap(32,32),bodyPouch=bitmap(32,32),owner=new Map
  assert.equal(sha(im.data),r.hash);assert.equal(components(cells(pouch)).length,1)
  for(const role of ['Near boot','Far boot']){const h=sha(e.store.render(a,r.frame,layer(role)).data);boots[role]??=h;assert.equal(h,boots[role])}
  for(const l of frame.layerOrder){const pix=e.store.render(a,r.frame,l);for(const i of cells(pix))owner.set(i,l);if(l!==q.seedId)blit(bodyPouch,pix,0,0);if(![q.pouchId,q.seedId].includes(l))blit(body,pix,0,0)}
  assert.equal(components(cells(body)).length,1);assert.equal(components(cells(bodyPouch)).length,1)
  const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([i])=>i)),tool=mine(q.pouchId),far=mine(layer('Far hand')),near=mine(layer('Near hand')),seedCells=mine(q.seedId)
  assert.ok(touch(tool,far));heldContacts++
  assert.equal(seedCells.size,cells(seed).size)
  if(r.seed==='held'||r.seed==='release'){assert.ok(touch(seedCells,near));seedContact++}
  const hasGround=seedCells.has(30*32+27)
  assert.equal(hasGround,['release','settled'].includes(r.seed));if(hasGround)seedGroundFrames++
  if(frame.event){
    assert.equal(frame.event,'plant_seed');assert.ok(touch(near,new Set([28*32+27])));assert.ok(seedCells.has(28*32+27)&&seedCells.has(29*32+27)&&hasGround)
    events.push({frame:r.frame,event:frame.event,visibleRelease:[27,28],visibleGround:[27,30]})
  }
  const b=bounds(im),margin=Math.min(b.x,b.y,32-b.x-b.w,32-b.y-b.h);minMargin=Math.min(minMargin,margin);assert.ok(margin>=1)
  for(let i=3;i<im.data.length;i+=4)assert.ok(im.data[i]===0||im.data[i]===255)
  records.push({frame:r.frame,name:r.name,seed:r.seed??null,visiblePouch:tool.size,visibleSeeds:seedCells.size,fixedBoots:true,bodyConnected:true,ground:hasGround,margin,event:frame.event??null})
 }
 assert.equal(events.length,1);assert.equal(events[0].frame,clip.order[3]);assert.equal(heldContacts,7);assert.equal(seedContact,3);assert.equal(seedGroundFrames,3);assert.equal(q.records[0].hash,q.records.at(-1).hash)
 const z=unzipSync(read('plant-sheet.zip')),meta=JSON.parse(strFromU8(z['sheet.json'])),atlas=decode(Buffer.from(z['sheet.png']))
 assert.equal(meta.frames.length,7)
 for(const [i,f]of meta.frames.entries()){const r=q.records[i];assert.equal(sha(region(atlas,...f.rect).data),r.hash);assert.equal(f.duration,r.duration);assert.equal(f.event??null,r.event??null);assert.deepEqual(f.anchor,[.5,.875]);assert.equal(f.frame,r.frame)}
 const g=unzipSync(read('plant-godot.zip')),an=JSON.parse(strFromU8(g['animations.json'])),ga=decode(Buffer.from(g['atlas.png']))
 const gclip=an.find(c=>c.tag==='plant');assert.equal(gclip.loop,false);assert.equal(gclip.direction,'down')
 for(const [i,f]of gclip.frames.entries()){const r=q.records[i];assert.equal(sha(region(ga,...f.rect).data),r.hash);assert.equal(f.ms,r.duration);assert.equal(f.event??null,r.event??null)}
 const report={projectHash:q.projectHash,actualFrames:records.length,sourceAllAssetsExact:Object.keys(original.assets).length,oldNineCompositesExact:true,isolatedOldLayersExact:isolatedOld,restOffsetsExact:true,isolatedBootMasksExact:true,minCanvasMargin:minMargin,visiblePouchGrips:heldContacts,visibleSeedPalmContacts:seedContact,visibleGroundFrames:seedGroundFrames,events,fullAlphaOnly:true,bodyConnectedAll:true,bodyAndPouchConnectedAll:true,maxProjectedArmLegLengthDrift:maxLength,maxContinuousIkError:maxContact,sheetExact:true,godotAtlasExact:true,records}
 fs.writeFileSync(new URL('independent-proof.json',here),JSON.stringify(report,null,2));console.log(JSON.stringify({...report,records:undefined}))
}finally{e.store.db.close()}
