import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {Engine} from '../../../core/index.js'
import {solveSkeleton} from '../../../core/skeleton.js'
import {bounds,decode,region} from '../../../core/raster.js'
import {art as baseArt} from '../../character-stylized-walk-pro/art/artist-model.mjs'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),q=JSON.parse(read('proof.json')),bytes=read('dig.spriteforge')
assert.equal(sha(bytes),q.projectHash)
const e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,P=e.store.load(id).p,a=P.assets[q.assetId],src=P.assets[q.sourceIds.left],old=src.frames.length
const original=JSON.parse(read('../../character-stylized-walk-pro/art/styled-walk.spriteforge')).project,sourceProof=JSON.parse(read('../../character-stylized-walk-pro/art/walk-art-proof.json')),aliases=sourceProof.records.left.physicalAliases
const layer=n=>a.layers.find(l=>l.name===n).id,rest=solveSkeleton(a.skeleton,{}),set=im=>new Set([...Array(1024).keys()].filter(i=>im.data[4*i+3]))
const dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y),pair=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']]
function touch(a,b){return [...a].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>b.has(j)&&Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))}
function componentCount(cells){const p=new Set(cells);let n=0;while(p.size){n++;const k=p.values().next().value,st=[k];p.delete(k);while(st.length){const v=st.pop(),x=v%32,y=Math.floor(v/32);for(const [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<32&&b>=0&&b<32&&p.delete(b*32+a))st.push(b*32+a)}}return n}
try {
 for(const [k,v]of Object.entries(original.assets))assert.deepEqual({...P.assets[k],projectId:v.projectId},v)
 assert.deepEqual(a.skeleton.bones,src.skeleton.bones);assert.equal(a.skeleton.chains.length,4)
 assert.deepEqual(a.clips.filter(c=>c.tag!=='dig'),src.clips)
 let isolatedOld=0
 for(let f=0;f<old;f++){
  assert.deepEqual(e.store.render(a,f).data,e.store.render(src,f).data)
  for(const l of src.layers){assert.deepEqual(e.store.render(a,f,layer(l.name)).data,e.store.render(src,f,l.id).data);isolatedOld++}
  for(const l of [q.toolLayerId,q.soilLayerId])assert.equal(set(e.store.render(a,f,l)).size,0)
 }
 const clip=a.clips.find(c=>c.tag==='dig');assert.equal(clip.direction,'left');assert.equal(clip.loop,false)
 const rows=[],boots={},boundaryContact=[];let maxLength=0,maxIk=0,palms=0,impactEvents=0,groundContact=0,rigidGripError=0
 for(const r of q.records){
  const f=a.frames[r.frame],j=solveSkeleton(a.skeleton,f),pose=call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index:r.frame}),im=e.store.render(a,r.frame),tool=e.store.render(a,r.frame,q.toolLayerId),soil=e.store.render(a,r.frame,q.soilLayerId)
  assert.equal(sha(im.data),r.hash);assert.equal(sha(tool.data),r.toolHash);assert.equal(componentCount(set(im)),1);assert.equal(componentCount(set(tool)),1)
  assert.ok(![...Array(1024).keys()].some(k=>im.data[k*4+3]!==0&&im.data[k*4+3]!==255))
  const b=bounds(im);if(b.x===0||b.y===0||b.x+b.w===32||b.y+b.h===32)boundaryContact.push(r.frame)
  for(const [u,v]of pair){const d=Math.abs(dist(j.get(u),j.get(v))-dist(rest.get(u),rest.get(v)));maxLength=Math.max(maxLength,d);assert.ok(d<1e-10)}
  maxIk=Math.max(maxIk,...pose.contacts.map(c=>c.error));assert.ok(pose.contacts.every(c=>c.error<1e-10))
  for(const k of ['near-foot','far-foot','root'])assert.ok(dist(j.get(k),rest.get(k))<1e-8)
  for(const role of ['Near boot','Far boot']){const h=sha(e.store.render(a,r.frame,layer(role)).data);boots[role]??=h;assert.equal(h,boots[role])}
  const own=new Map;for(const k of f.layerOrder)for(const i of set(e.store.render(a,r.frame,k)))own.set(i,k)
  const mine=id=>new Set([...own].filter(([_,v])=>v===id).map(([k])=>k)),tl=mine(q.toolLayerId),sl=mine(q.soilLayerId),left=touch(tl,mine(layer('Near hand'))),right=touch(tl,mine(layer('Far hand')))
  assert.ok(left&&right);palms+=2
  const dir=r.angle*Math.PI/180
  for(const [side,u]of [['near',9.5],['far',2]]){
   const expect={x:r.origin[0]+u*Math.cos(dir),y:r.origin[1]+u*Math.sin(dir)},d=dist(j.get(side+'-hand'),expect);rigidGripError=Math.max(rigidGripError,d);assert.ok(d<1e-8)
  }
  assert.ok(Math.abs(dist(j.get('near-hand'),j.get('far-hand'))-7.5)<1e-8)
  const actualGround=touch(new Set([...tl].filter(k=>r.toolGeometry.bladePixels.includes(k))),sl)
  assert.equal(actualGround,f.event==='dig_ground');assert.equal(!!set(soil).size,actualGround);if(actualGround)groundContact++;if(f.event==='dig_ground')impactEvents++
  const physical=structuredClone(canonical);physical.anchor=[16,28]
  for(const [alias,name]of Object.entries(aliases)){const v=j.get(alias),X=physical.joints[name].position[0];physical.joints[name].position=[X,16-v.x,(28+X*.5-v.y)/Math.cos(Math.PI/6)]}
  assert.equal(baseArt('left',physical).outside.length,0)
  rows.push({index:r.frame,tag:r.name,event:f.event??null,visibleHands:[left,right],visibleGroundContact:actualGround,visibleToolPixels:tl.size,visibleSoilPixels:sl.size,visibleSoilCoordinates:[...sl].sort((a,b)=>a-b).map(i=>[i%32,Math.floor(i/32)]),visibleBootPixels:[mine(layer('Near boot')).size,mine(layer('Far boot')).size]})
 }
 assert.equal(groundContact,1);assert.equal(impactEvents,1);assert.equal(q.records[0].hash,q.records.at(-1).hash)
 const z=unzipSync(read('dig-sheet.zip')),meta=JSON.parse(strFromU8(z['sheet.json'])),atlas=decode(Buffer.from(z['sheet.png']));assert.equal(meta.frames.length,rows.length)
 for(const [i,f]of meta.frames.entries()){const r=q.records[i];assert.equal(sha(region(atlas,...f.rect).data),r.hash);assert.equal(f.duration,r.duration);assert.equal(f.event??null,r.event??null);assert.equal(f.frame,r.frame);assert.deepEqual(f.anchor,[.5,.875])}
 const g=unzipSync(read('dig-godot.zip')),an=JSON.parse(strFromU8(g['animations.json'])),ga=decode(Buffer.from(g['atlas.png']))
 const gclip=an.find(c=>c.tag==='dig');assert.equal(gclip.direction,'left');assert.equal(gclip.loop,false)
 for(const [i,f]of gclip.frames.entries()){const r=q.records[i];assert.equal(sha(region(ga,...f.rect).data),r.hash);assert.equal(f.ms,r.duration);assert.equal(f.event??null,r.event??null)}
 const report={sourceAllAssetsExact:Object.keys(original.assets).length,isolatedOldLayersExact:isolatedOld,godotAtlasExact:true,projectHash:q.projectHash,assetId:q.assetId,sourceEightExact:true,oldNineExact:true,actualFrames:rows.length,visiblePalmContacts:palms,visibleGroundContactFrames:groundContact,digGroundEventFrames:impactEvents,fixedBootMasksExact:true,maxProjectedArmLegLengthDrift:maxLength,maxContinuousIkError:maxIk,rigidGripError,boundaryContact,zipExact:true,rows}
 fs.writeFileSync(new URL('independent-proof.json',here),JSON.stringify(report,null,2));console.log(JSON.stringify({...report,rows:undefined}))
}finally{e.store.db.close()}
