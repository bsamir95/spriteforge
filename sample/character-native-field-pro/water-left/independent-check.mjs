import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {Engine} from '../../../core/index.js'
import {solveSkeleton} from '../../../core/skeleton.js'
import {bitmap,blit,bounds,decode,region} from '../../../core/raster.js'
import {art as baseArt} from '../../character-stylized-walk-pro/art/artist-model.mjs'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),q=JSON.parse(read('proof.json')),bytes=read('water.spriteforge')
assert.equal(sha(bytes),q.projectHash);assert.equal(sha(read('../../character-stylized-walk-pro/art/styled-walk.spriteforge')),q.sourceHash)
const e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,P=e.store.load(id).p,a=P.assets[q.assetId],src=P.assets[q.sourceIds.left]
const original=JSON.parse(read('../../character-stylized-walk-pro/art/styled-walk.spriteforge')).project,sourceProof=JSON.parse(read('../../character-stylized-walk-pro/art/walk-art-proof.json')),aliases=sourceProof.records.left.physicalAliases
const layer=n=>a.layers.find(l=>l.name===n).id,old=src.frames.length,rest=solveSkeleton(a.skeleton,{}),cells=im=>new Set([...Array(1024).keys()].filter(i=>im.data[4*i+3]))
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>b.has(j)&&Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))
function components(values){const s=new Set(values),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%32,y=Math.floor(i/32);n++;for(const[a,b]of[[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<32&&b>=0&&b<32&&s.delete(b*32+a))q.push(b*32+a)}out.push(n)}return out.sort((a,b)=>b-a)}
const pair=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']],dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
try{
 for(const id of Object.values(q.sourceIds))assert.deepEqual({...P.assets[id],projectId:original.assets[id].projectId},original.assets[id])
 assert.deepEqual(a.skeleton.bones,src.skeleton.bones);assert.equal(a.skeleton.chains.length,4);assert.equal(a.skeleton.bindings.length,16)
 assert.deepEqual(a.clips.filter(c=>c.tag!=='water'),src.clips)
 assert.equal(a.clips.find(c=>c.tag==='water').loop,false);assert.equal(a.clips.find(c=>c.tag==='water').direction,'left')
 let oldLayerRenders=0
 for(let i=0;i<old;i++){assert.deepEqual(e.store.render(a,i).data,e.store.render(src,i).data);for(const l of src.layers){assert.deepEqual(e.store.render(a,i,layer(l.name)).data,e.store.render(src,i,l.id).data);oldLayerRenders++}for(const k of [q.canId,q.fxId])assert.equal(cells(e.store.render(a,i,k)).size,0)}
 const records=[],boots={},events=[],angles={},silhouettes={};let maxLength=0,maxContact=0,heldContacts=0,fxCount=0,minMargin=32
 for(const r of q.records){
  const frame=a.frames[r.frame],j=solveSkeleton(a.skeleton,frame),pose=call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index:r.frame})
  for(const[u,v]of pair){const d=Math.abs(dist(j.get(u),j.get(v))-dist(rest.get(u),rest.get(v)));maxLength=Math.max(d,maxLength);assert.ok(d<1e-10)}
  maxContact=Math.max(maxContact,...pose.contacts.map(c=>c.error));assert.ok(pose.contacts.every(c=>c.error<1e-10))
  for(const k of ['near-foot','far-foot','root'])assert.ok(dist(j.get(k),rest.get(k))<1e-10)
  assert.ok(dist(j.get('near-hand'),{x:r.hand[0],y:r.hand[1]})<1e-8)
  const im=e.store.render(a,r.frame),can=e.store.render(a,r.frame,q.canId),fx=e.store.render(a,r.frame,q.fxId),body=bitmap(32,32),bodyCan=bitmap(32,32),owner=new Map
  assert.equal(sha(im.data),r.hash);assert.equal(components(cells(can)).length,1)
  const bootMasks={}
  for(const role of ['Near boot','Far boot']){const h=sha(e.store.render(a,r.frame,layer(role)).data);boots[role]??=h;assert.equal(h,boots[role]);bootMasks[role]=h}
  for(const l of frame.layerOrder){const pix=e.store.render(a,r.frame,l);for(const i of cells(pix))owner.set(i,l);if(l!==q.fxId)blit(bodyCan,pix,0,0);if(![q.fxId,q.canId].includes(l))blit(body,pix,0,0)}
  assert.equal(components(cells(body)).length,1);assert.equal(components(cells(bodyCan)).length,1)
  const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([i])=>i)),tool=mine(q.canId),palm=mine(layer('Near hand')),water=mine(q.fxId)
  assert.ok(touch(tool,palm));heldContacts++
  const [x,y]=r.spout,rawFx=cells(fx),pour=r.spray!==undefined
  assert.equal(water.size>0,pour);assert.equal(water.size,rawFx.size)
  if(pour){fxCount++;assert.ok(tool.has(y*32+x));assert.ok(water.has((y+1)*32+x));for(const i of water)assert.ok(Math.floor(i/32)>y,'Water above nozzle')}
  if(frame.event)events.push({frame:r.frame,event:frame.event,wet:pour})
  // The native image has a measured spout angle, rather than a nominal
  // 55-degree label being mistaken for a raster-rotation guarantee.
  const degrees=Math.atan2(y-r.hand[1],r.hand[0]-x)*180/Math.PI;angles[r.tilt]??=degrees;assert.equal(angles[r.tilt],degrees)
  const b=bounds(can),shape=sha(region(can,b.x,b.y,b.w,b.h).data);silhouettes[r.tilt]??=shape;assert.equal(silhouettes[r.tilt],shape,'Can surface changed at same nominal pose')
  const margin=Math.min(bounds(im).x,bounds(im).y,32-bounds(im).x-bounds(im).w,32-bounds(im).y-bounds(im).h);minMargin=Math.min(minMargin,margin);assert.ok(margin>=1)
  for(let i=3;i<im.data.length;i+=4)assert.ok(im.data[i]===0||im.data[i]===255)
  const physical=structuredClone(canonical);physical.anchor=[16,28]
  for(const[alias,name]of Object.entries(aliases)){const v=j.get(alias),X=physical.joints[name].position[0];physical.joints[name].position=[X,16-v.x,(28+X*.5-v.y)/Math.cos(Math.PI/6)]}
  const skin=baseArt('left',physical);assert.equal(skin.outside.length,0)
  for(const role of ['Near boot','Far boot','Head','Hair','Near hand']){const expected=bitmap(32,32);for(const[i,c]of skin.layers[role])expected.data.set([...Buffer.from(c.slice(1),'hex'),255],4*i);assert.deepEqual(e.store.render(a,r.frame,layer(role)).data,expected.data)}
  records.push({frame:r.frame,name:r.name,tiltState:r.tilt,measuredSpoutAngle:degrees,spout:r.spout,visibleToolPixels:tool.size,visiblePalmPixels:palm.size,visibleWaterPixels:water.size,fxComponents:components(water),event:frame.event??null,bodyConnected:true,bodyWithCanConnected:true,footMasksExact:true,margin})
 }
 assert.deepEqual(events,[{frame:q.records.find(r=>r.name==='pour-start').frame,event:'pour',wet:true}])
 assert.ok(angles[0]<angles[30]&&angles[30]<angles[55]);assert.equal(new Set(Object.values(silhouettes)).size,3)
 assert.equal(fxCount,3);assert.equal(heldContacts,8);assert.equal(q.records[0].hash,q.records.at(-1).hash)
 const z=unzipSync(read('water-sheet.zip')),meta=JSON.parse(strFromU8(z['sheet.json'])),atlas=decode(Buffer.from(z['sheet.png']))
 assert.equal(meta.frames.length,q.records.length)
 for(const[i,f]of meta.frames.entries()){const r=q.records[i];assert.equal(sha(region(atlas,...f.rect).data),r.hash);assert.equal(f.duration,r.duration);assert.equal(f.event??null,r.event??null);assert.deepEqual(f.anchor,[.5,.875]);assert.equal(f.frame,r.frame)}
 const report={projectHash:q.projectHash,actualFrames:records.length,sourceEightStructurallyExact:true,oldNineCompositesExact:true,oldLayerRendersExact:oldLayerRenders,oldAddedLayersHidden:true,restOffsetsExact:true,isolatedBootMasksExact:true,nativePrimitiveOutside:0,minCanvasMargin:minMargin,heldVisiblePalmContacts:heldContacts,pourOnlyFXFrames:fxCount,measuredToolAngles:angles,threeNativeToolSilhouettes:Object.keys(silhouettes).length,fullAlphaOnly:true,bodyConnectedAll:true,bodyAndCanConnectedAll:true,events,maxProjectedArmLegLengthDrift:maxLength,maxContinuousIkError:maxContact,zipProof:{tag:'water',frames:meta.frames.length,exact:true,loop:false},records}
 fs.writeFileSync(new URL('independent-proof.json',here),JSON.stringify(report,null,2));console.log(JSON.stringify({...report,records:undefined}))
}finally{e.store.db.close()}
