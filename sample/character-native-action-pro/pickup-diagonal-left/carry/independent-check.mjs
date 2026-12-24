import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {Engine} from '../../../../core/index.js'
import {solveSkeleton} from '../../../../core/skeleton.js'
import {bitmap,bounds,decode,region} from '../../../../core/raster.js'
import {makeWalk} from '../../../character-dimensional-walk-pro/motion/walk-cycle.mjs'
import {canonical,projectPoint,projectRig} from '../../../character-dimensional-rig-pro/canonical-rig.mjs'
import {art as baseArt} from '../../../character-stylized-walk-pro/art/artist-model.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),q=JSON.parse(read('proof.json')),bytes=read('carry.spriteforge')
assert.equal(sha(bytes),q.projectHash)
const e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,P=e.store.load(id).p,a=P.assets[q.assetId],src=P.assets[q.sourceId],pickup=JSON.parse(read('../proof.json'))
const original=JSON.parse(read('../floor-pickup.spriteforge')).project
const old=src.frames.length,rest=solveSkeleton(a.skeleton,{}),layer=n=>a.layers.find(l=>l.name===n).id,crateId=layer('Wooden floor crate')
const set=im=>new Set([...Array(1024).keys()].filter(i=>im.data[4*i+3]))
function touch(a,b){return [...a].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>b.has(j)&&Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))}
const pair=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']],dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
const aliases=JSON.parse(read('../../../character-stylized-walk-pro/art/walk-art-proof.json')).records['down-left'].physicalAliases,yaw=315,C=Math.cos(yaw*Math.PI/180),S=Math.sin(yaw*Math.PI/180),cos=Math.cos(Math.PI/6)
const gait=makeWalk({stepDistance:4,frameMs:125,swingLift:1.35})
try{
 assert.deepEqual({...src,projectId:original.assets[src.id].projectId},original.assets[src.id])
 for(const k of Object.values(pickup.sourceIds))assert.deepEqual({...P.assets[k],projectId:original.assets[k].projectId},original.assets[k])
 assert.deepEqual(a.skeleton,src.skeleton)
 for(let i=0;i<old;i++)assert.deepEqual(e.store.render(a,i).data,e.store.render(src,i).data)
 assert.deepEqual(a.clips.filter(c=>!['carry-idle','carry-walk'].includes(c.tag)),src.clips)
 const hold=pickup.records.find(r=>r.name==='waist-hold'&&r.tag==='floor-pickup')
 assert.equal(q.records[0].hash,hold.hash)
 let maxLength=0,maxIK=0,visiblePalms=0,soleKnown=0,rows=[],minFarPalm=Infinity,uniqueIdle=new Set(),uniqueWalk=new Set()
 const contacts={near:[],far:[]},continuousContacts={near:[],far:[]},edgeContacts=[];let verifiedArtLayerRenders=0,exactArtLayerRenders=0,maxArtLayerDiffPixels=0;const artProjectionDiffs=[]
 for(const r of q.records){
  const f=a.frames[r.frame],j=solveSkeleton(a.skeleton,f),im=e.store.render(a,r.frame),crate=e.store.render(a,r.frame,crateId)
  assert.equal(hashImage(im),r.hash);assert.equal(bounds(crate).y,r.crateY);assert.equal(bounds(crate).x,8);assert.equal(bounds(crate).w,10);assert.equal(bounds(crate).h,8)
  for(const [u,v]of pair){const d=Math.abs(dist(j.get(u),j.get(v))-dist(rest.get(u),rest.get(v)));maxLength=Math.max(maxLength,d);assert.ok(d<1e-10)}
  const pose=call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index:r.frame});maxIK=Math.max(maxIK,...pose.contacts.map(c=>c.error));assert.ok(pose.contacts.every(c=>c.error<1e-10))
  const owner=new Map;for(const k of f.layerOrder)for(const i of set(e.store.render(a,r.frame,k)))owner.set(i,k)
  const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([i])=>i)),left=touch(mine(crateId),mine(layer('Near hand'))),right=touch(mine(crateId),mine(layer('Far hand')))
  assert.ok(left&&right);visiblePalms+=2
  minFarPalm=Math.min(minFarPalm,mine(layer('Far hand')).size)
  for(let i=3;i<im.data.length;i+=4)assert.ok(im.data[i]===0||im.data[i]===255)
  const b=bounds(im);assert.ok(b.x>=1&&b.y>=1&&b.x+b.w<=32&&b.y+b.h<=32)
  if(b.x+b.w===32||b.y+b.h===32)edgeContacts.push({tag:r.tag,index:r.index,bounds:b})
  // Reconstruct every authored native layer from the actual solved joints
  // and measure isolated pixel differences after existing skeleton nearest-neighbor rendering. Boundary contact is not proven clipping.
  const physical=structuredClone(r.tag==='carry-walk'?gait.frames[r.index].rig:canonical);physical.anchor=[16,28]
  for(const [alias,name]of Object.entries(aliases)){const v=j.get(alias),orig=physical.joints[name].position,D=orig[1]*C-orig[0]*S,U=v.x-16;physical.joints[name].position=[U*C-D*S,U*S+D*C,(28+D*.5-v.y)/cos]}
  const skin=baseArt('down-left',physical);assert.equal(skin.outside.length,0)
  for(const [role,pixels]of Object.entries(skin.layers)){const expected=bitmap(32,32);for(const [i,c] of pixels)expected.data.set([...Buffer.from(c.slice(1),'hex'),255],4*i);const actual=e.store.render(a,r.frame,layer(role)).data;let diff=0;for(let i=0;i<actual.length;i+=4)if(!actual.subarray(i,i+4).equals(expected.data.subarray(i,i+4)))diff++;if(diff===0)exactArtLayerRenders++;if(['Head','Hair','Torso','Neck','Far boot','Near boot','Far hand','Near hand'].includes(role))assert.equal(diff,0,role+' projected raster');assert.ok(diff<=6,role+' rotated raster drift');maxArtLayerDiffPixels=Math.max(diff,maxArtLayerDiffPixels);artProjectionDiffs.push({role,frame:r.frame,diff});verifiedArtLayerRenders++}
  assert.ok(Math.hypot(j.get('near-hand').x-17,j.get('near-hand').y-r.crateY-4)<1e-8)
  assert.ok(Math.hypot(j.get('far-hand').x-10,j.get('far-hand').y-r.crateY-1)<1e-8)
  ;(r.tag==='carry-idle'?uniqueIdle:uniqueWalk).add(r.hash)
  assert.ok(mine(layer('Near boot')).size&&mine(layer('Far boot')).size)
  if(r.tag==='carry-walk'){
   const f=gait.frames[r.index],physical=structuredClone(f.rig);physical.anchor=[16,28]
   const view=projectRig(315,physical),travel=projectPoint(f.rootTravel,315,physical).screen.map((v,i)=>v-physical.anchor[i])
   for(const [side,physicalSide,role]of [['near','left','Near boot'],['far','right','Far boot']]){
    const ankle=view.physicalJoints[physicalSide+'-foot'].screen;assert.ok(Math.hypot(j.get(side+'-foot').x-ankle[0],j.get(side+'-foot').y-ankle[1])<1e-8)
    const marker=view.landmarks[physicalSide+'-sole'].screen.map(Math.round),visible=owner.get(marker[1]*32+marker[0])===layer(role)
    if(r.support[side]&&((side==='near'&&r.index<=4)||(side==='far'&&r.index>=4))){
     assert.equal(visible,r.sole[side].visible);const ideal=view.landmarks[physicalSide+'-sole'].screen.map((v,i)=>v+travel[i]);continuousContacts[side].push(ideal);if(visible){soleKnown++;const raster=marker.map((v,i)=>v+travel[i]);assert.ok(Math.hypot(raster[0]-ideal[0],raster[1]-ideal[1])<=Math.SQRT1_2+1e-8);contacts[side].push(raster)}
    }
   }
  }else{
   for(const k of ['near-foot','far-foot'])assert.ok(dist(j.get(k),rest.get(k))<1e-8)
  }
  rows.push({frame:r.frame,tag:r.tag,index:r.index,palms:[left,right],visibleBootPixels:[mine(layer('Near boot')).size,mine(layer('Far boot')).size]})
 }
 // Include duplicated loop contact boundary exactly as player reuses frame 0.
 const loop=structuredClone(gait.loopBoundary.rig);loop.anchor=[16,28]
 const projection=projectRig(315,loop),lm=projection.landmarks['right-sole'].screen.map(Math.round),travel=projectPoint(gait.loopBoundary.rootTravel,315,loop).screen.map((v,i)=>v-loop.anchor[i]),first=q.records.find(r=>r.tag==='carry-walk'&&r.index===0)
 assert.deepEqual(first.sole.far.native,lm);continuousContacts.far.push(projection.landmarks['right-sole'].screen.map((v,i)=>v+travel[i]));if(first.sole.far.visible){contacts.far.push(lm.map((v,i)=>v+travel[i]));soleKnown++}
 const drift=Object.fromEntries(Object.entries(contacts).map(([k,rows])=>{assert.equal(rows.length,q.contact[k].known);if(rows.length<2)return[k,null];const p=rows[0],d=Math.max(...rows.map(x=>Math.hypot(x[0]-p[0],x[1]-p[1])));assert.ok(d<=Math.SQRT2+1e-8);assert.ok(Math.abs(d-q.contact[k].maxVisibleRasterDrift)<1e-8);return[k,d]}))
 const continuousGroundDrift=Object.fromEntries(Object.entries(continuousContacts).map(([k,rows])=>{assert.equal(rows.length,5);const p=rows[0],d=Math.max(...rows.map(x=>Math.hypot(x[0]-p[0],x[1]-p[1])));assert.ok(d<1e-8);return[k,d]}))
 const zipProof=[]
 for(const tag of ['carry-idle','carry-walk']){
  const z=unzipSync(read(tag+'-sheet.zip')),meta=JSON.parse(strFromU8(z['sheet.json'])),atlas=decode(Buffer.from(z['sheet.png'])),expected=q.records.filter(r=>r.tag===tag)
  assert.equal(meta.frames.length,expected.length)
  for(const [i,f]of meta.frames.entries()){const r=expected[i];assert.equal(hashImage(region(atlas,...f.rect)),r.hash);assert.equal(f.duration,r.duration);assert.deepEqual(f.anchor,[.5,.875]);assert.equal(f.frame,r.frame)}
  zipProof.push({tag,frames:expected.length,exact:true,loop:a.clips.find(c=>c.tag===tag).loop})
 }
 const proof={projectHash:q.projectHash,sourcePickupStructurallyExact:true,old21FramesExact:true,firstCarryIdleEqualsPickupHold:true,actualFrames:rows.length,visiblePalms,minFarPalm,uniqueIdle:uniqueIdle.size,uniqueWalk:uniqueWalk.size,fullAlphaOnly:true,nativePrimitiveOutside:0,edgeContacts,verifiedArtLayerRenders,exactArtLayerRenders,maxArtLayerDiffPixels,artProjectionDiffs,crateRelativeGripExact:true,visibleSupportSamplesIncludingLoop:soleKnown,occludedSupportSamples:10-soleKnown,visibleRasterWorldDrift:drift,continuousGroundDrift,maxProjectedArmLegLengthDrift:maxLength,maxContinuousIkError:maxIK,zipProof,rows}
 fs.writeFileSync(new URL('independent-proof.json',here),JSON.stringify(proof,null,2));console.log(JSON.stringify({...proof,artProjectionDiffs:undefined,rows:undefined}))
}finally{e.store.db.close()}
function hashImage(im){return sha(im.data)}
