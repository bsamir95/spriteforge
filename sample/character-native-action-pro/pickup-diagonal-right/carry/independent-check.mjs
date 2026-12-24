import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {Engine} from '../../../../core/index.js'
import {solveSkeleton} from '../../../../core/skeleton.js'
import {bounds,decode,region} from '../../../../core/raster.js'
import {makeWalk} from '../../../character-dimensional-walk-pro/motion/walk-cycle.mjs'
import {projectPoint,projectRig} from '../../../character-dimensional-rig-pro/canonical-rig.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),q=JSON.parse(read('proof.json')),bytes=read('carry.spriteforge')
assert.equal(sha(bytes),q.projectHash)
const e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,P=e.store.load(id).p,a=P.assets[q.assetId],src=P.assets[q.sourceId],pickup=JSON.parse(read('../proof.json'))
const original=JSON.parse(read('../floor-pickup.spriteforge')).project
const old=src.frames.length,rest=solveSkeleton(a.skeleton,{}),layer=n=>a.layers.find(l=>l.name===n).id,crateId=layer('Wooden floor crate')
const set=im=>new Set([...Array(1024).keys()].filter(i=>im.data[4*i+3]))
function touch(a,b){return [...a].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>b.has(j)&&Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))}
const pair=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']],dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
const gait=makeWalk({stepDistance:4,frameMs:125,swingLift:1.35})
try{
 assert.deepEqual({...src,projectId:original.assets[src.id].projectId},original.assets[src.id])
 for(const k of Object.values(pickup.sourceIds))assert.deepEqual({...P.assets[k],projectId:original.assets[k].projectId},original.assets[k])
 assert.deepEqual(a.skeleton,src.skeleton)
 for(let i=0;i<old;i++)assert.deepEqual(e.store.render(a,i).data,e.store.render(src,i).data)
 assert.deepEqual(a.clips.filter(c=>!['carry-idle','carry-walk'].includes(c.tag)),src.clips)
 const hold=pickup.records.find(r=>r.name==='waist-hold'&&r.tag==='floor-pickup')
 assert.equal(q.records[0].hash,hold.hash)
 let maxLength=0,maxIK=0,visiblePalms=0,soleKnown=0,rows=[]
 const contacts={near:[],far:[]},continuous={near:[],far:[]},unknown={near:0,far:0}
 for(const r of q.records){
  const f=a.frames[r.frame],j=solveSkeleton(a.skeleton,f),im=e.store.render(a,r.frame),crate=e.store.render(a,r.frame,crateId)
  assert.equal(hashImage(im),r.hash);assert.equal(bounds(crate).y,r.crateY);assert.equal(bounds(crate).w,10);assert.equal(bounds(crate).h,8)
  for(const [u,v]of pair){const d=Math.abs(dist(j.get(u),j.get(v))-dist(rest.get(u),rest.get(v)));maxLength=Math.max(maxLength,d);assert.ok(d<1e-10)}
  const pose=call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index:r.frame});maxIK=Math.max(maxIK,...pose.contacts.map(c=>c.error));assert.ok(pose.contacts.every(c=>c.error<1e-10))
  const owner=new Map;for(const k of f.layerOrder)for(const i of set(e.store.render(a,r.frame,k)))owner.set(i,k)
  const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([i])=>i)),left=touch(mine(crateId),mine(layer('Near hand'))),right=touch(mine(crateId),mine(layer('Far hand')))
  assert.ok(left&&right);visiblePalms+=2
  assert.ok(mine(layer('Near boot')).size&&mine(layer('Far boot')).size)
  assert.ok(dist(j.get('near-hand'),{x:15,y:r.crateY+4})<1e-8);assert.ok(dist(j.get('far-hand'),{x:22,y:r.crateY+1})<1e-8)
  if(r.tag==='carry-walk'){
   const f=gait.frames[r.index],physical=structuredClone(f.rig);physical.anchor=[16,28]
   const view=projectRig(45,physical),travel=projectPoint(f.rootTravel,45,physical).screen.map((v,i)=>v-physical.anchor[i])
   for(const [side,physicalSide,role]of [['near','right','Near boot'],['far','left','Far boot']]){
    const ankle=view.physicalJoints[physicalSide+'-foot'].screen;assert.ok(Math.hypot(j.get(side+'-foot').x-ankle[0],j.get(side+'-foot').y-ankle[1])<1e-8)
    const marker=view.landmarks[physicalSide+'-sole'].screen.map(Math.round),visible=owner.get(marker[1]*32+marker[0])===layer(role)
    if(r.support[side]&&((side==='far'&&r.index<=4)||(side==='near'&&r.index>=4))){
     const world=view.landmarks[physicalSide+'-sole'].screen;continuous[side].push(world.map((v,i)=>v+travel[i]));if(visible){soleKnown++;contacts[side].push(marker.map((v,i)=>v+travel[i]))}else unknown[side]++
    }
   }
  }else{
   for(const k of ['near-foot','far-foot'])assert.ok(dist(j.get(k),rest.get(k))<1e-8)
  }
  rows.push({frame:r.frame,tag:r.tag,index:r.index,palms:[left,right],visibleBootPixels:[mine(layer('Near boot')).size,mine(layer('Far boot')).size]})
 }
 // Include duplicated loop contact boundary exactly as player reuses frame 0.
 const loop=structuredClone(gait.loopBoundary.rig);loop.anchor=[16,28]
 const projection=projectRig(45,loop),lm=projection.landmarks['right-sole'].screen.map(Math.round),travel=projectPoint(gait.loopBoundary.rootTravel,45,loop).screen.map((v,i)=>v-loop.anchor[i]),first=q.records.find(r=>r.tag==='carry-walk'&&r.index===0)
 assert.deepEqual(first.sole.near.native,lm);
 const lmContinuous=projection.landmarks['right-sole'].screen;continuous.near.push(lmContinuous.map((v,i)=>v+travel[i]));if(first.sole.near.visible){contacts.near.push(lm.map((v,i)=>v+travel[i]));soleKnown++}else unknown.near++
 const drift=Object.fromEntries(Object.entries(contacts).map(([k,rows])=>{if(rows.length<2)return[k,null];const p=rows[0],d=Math.max(...rows.map(x=>Math.hypot(x[0]-p[0],x[1]-p[1])));assert.ok(d<=Math.SQRT2);return[k,d]}))
 const maxContinuousGroundDrift=Object.fromEntries(Object.entries(continuous).map(([k,rows])=>{assert.equal(rows.length,5);const x=rows[0],d=Math.max(...rows.map(v=>Math.hypot(v[0]-x[0],v[1]-x[1])));assert.ok(d<1e-8);return[k,d]}));
 const zipProof=[]
 for(const tag of ['carry-idle','carry-walk']){
  const z=unzipSync(read(tag+'-sheet.zip')),meta=JSON.parse(strFromU8(z['sheet.json'])),atlas=decode(Buffer.from(z['sheet.png'])),expected=q.records.filter(r=>r.tag===tag)
  assert.equal(meta.frames.length,expected.length)
  for(const [i,f]of meta.frames.entries()){const r=expected[i];assert.equal(hashImage(region(atlas,...f.rect)),r.hash);assert.equal(f.duration,r.duration);assert.deepEqual(f.anchor,[.5,.875]);assert.equal(f.frame,r.frame)}
  zipProof.push({tag,frames:expected.length,exact:true,loop:a.clips.find(c=>c.tag===tag).loop})
 }
 const proof={projectHash:q.projectHash,sourcePickupStructurallyExact:true,old21FramesExact:true,firstCarryIdleEqualsPickupHold:true,actualFrames:rows.length,visiblePalms,visibleSupportSamplesIncludingLoop:soleKnown,visibleRasterWorldDrift:drift,unknownSupportSamples:unknown,continuousGroundDrift:maxContinuousGroundDrift,heldGripRelativeToCrateExact:true,maxProjectedArmLegLengthDrift:maxLength,maxContinuousIkError:maxIK,zipProof,rows}
 fs.writeFileSync(new URL('independent-proof.json',here),JSON.stringify(proof,null,2));console.log(JSON.stringify({...proof,rows:undefined}))
}finally{e.store.db.close()}
function hashImage(im){return sha(im.data)}
