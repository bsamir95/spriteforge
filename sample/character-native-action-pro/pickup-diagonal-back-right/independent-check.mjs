import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {Engine} from '../../../core/index.js'
import {solveSkeleton} from '../../../core/skeleton.js'
import {bounds,decode,region,png} from '../../../core/raster.js'
import {art as baseArt} from '../../character-stylized-walk-pro/art/artist-model.mjs'
import {canonical} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),q=JSON.parse(read('proof.json')),bytes=read('floor-pickup.spriteforge')
assert.equal(sha(bytes),q.projectHash)
const e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,P=e.store.load(id).p,a=P.assets[q.assetId],src=P.assets[q.sourceIds['up-right']]
const original=JSON.parse(read('../../character-stylized-walk-pro/art/styled-walk.spriteforge')).project,sourceProof=JSON.parse(read('../../character-stylized-walk-pro/art/walk-art-proof.json')),aliases=sourceProof.records['up-right'].physicalAliases
const layer=n=>a.layers.find(l=>l.name===n).id,old=src.frames.length,rest=solveSkeleton(a.skeleton,{}),set=im=>new Set([...Array(1024).keys()].filter(i=>im.data[4*i+3]))
function touch(a,b){return [...a].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>b.has(j)&&Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))}
const pair=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']],dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
try{
 for(const id of Object.values(q.sourceIds))assert.deepEqual({...P.assets[id],projectId:original.assets[id].projectId},original.assets[id])
 assert.deepEqual(a.skeleton.bones,src.skeleton.bones);assert.equal(a.skeleton.chains.length,4);assert.equal(a.skeleton.bindings.length,16)
 assert.deepEqual(a.clips.filter(c=>!['floor-pickup','floor-putdown'].includes(c.tag)),src.clips)
 for(let i=0;i<old;i++)assert.deepEqual(e.store.render(a,i).data,e.store.render(src,i).data)
 const records=[],boots={},groundHash=sha(e.store.render(a,q.records[0].frame,q.crateLayerId).data);let maxLength=0,maxContact=0,heldContactCount=0,heldVisibleCount=0,unheldVisibleCount=0,completelyOccluded=0
 for(const r of q.records){
  const frame=a.frames[r.frame],j=solveSkeleton(a.skeleton,frame),pose=call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index:r.frame})
  for(const [u,v]of pair){const d=Math.abs(dist(j.get(u),j.get(v))-dist(rest.get(u),rest.get(v)));maxLength=Math.max(d,maxLength);assert.ok(d<1e-10)}
  maxContact=Math.max(maxContact,...pose.contacts.map(c=>c.error));assert.ok(pose.contacts.every(c=>c.error<1e-10))
  for(const k of ['near-foot','far-foot','root'])assert.ok(dist(j.get(k),rest.get(k))<1e-8)
  const im=e.store.render(a,r.frame),crate=e.store.render(a,r.frame,q.crateLayerId);fs.writeFileSync(new URL('crate-'+(r.frame-old)+'.png',here),png(crate))
  assert.equal(sha(im.data),r.hash);assert.equal(bounds(crate).y,r.crateY);assert.equal(bounds(crate).x,r.crateX);assert.equal(bounds(crate).w,9);assert.equal(bounds(crate).h,8);for(let i=3;i<im.data.length;i+=4)assert.ok(im.data[i]===0||im.data[i]===255);const bb=bounds(im);assert.ok(bb.x>=1&&bb.y>=1&&bb.x+bb.w<=31&&bb.y+bb.h<=31);if(r.crateY===17)assert.equal(sha(crate.data),groundHash)
  const bootMasks={}
  for(const role of ['Near boot','Far boot']){const h=sha(e.store.render(a,r.frame,layer(role)).data);boots[role]??=h;assert.equal(h,boots[role]);bootMasks[role]=h}
  const owner=new Map;for(const l of frame.layerOrder)for(const i of set(e.store.render(a,r.frame,l)))owner.set(i,l)
  const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([i])=>i)),box=mine(q.crateLayerId),left=touch(box,mine(layer('Near hand'))),right=touch(box,mine(layer('Far hand')))
  assert.equal(frame.layerOrder[0],q.crateLayerId,'rear view crate must be behind the actor')
  const hiddenCrate=set(crate),leftIso=touch(hiddenCrate,set(e.store.render(a,r.frame,layer('Near hand')))),rightIso=touch(hiddenCrate,set(e.store.render(a,r.frame,layer('Far hand'))))
  assert.equal(left,r.grip.leftVisible);assert.equal(right,r.grip.rightVisible);assert.equal(box.size,r.grip.cratePixels)
  if(!box.size)completelyOccluded++
  if(r.held){assert.ok(leftIso&&rightIso);heldContactCount+=2;heldVisibleCount+=Number(left)+Number(right);assert.ok(dist(j.get('near-hand'),{x:r.crateX+6,y:r.crateY+4})<1e-8);assert.ok(dist(j.get('far-hand'),{x:r.crateX,y:r.crateY+1})<1e-8)}else {assert.ok(!leftIso&&!rightIso);unheldVisibleCount+=Number(left)+Number(right)}
  // Independently reconstruct canonical native primitive inputs from actual
  // solved joints, prove no pre-raster samples out of bounds.
  const physical=structuredClone(canonical);physical.anchor=[16,28]
  const yaw=135*Math.PI/180,C=Math.cos(yaw),S=Math.sin(yaw)
  for(const [alias,name]of Object.entries(aliases)){const v=j.get(alias),orig=physical.joints[name].position,D=orig[1]*C-orig[0]*S,U=v.x-16;physical.joints[name].position=[U*C-D*S,U*S+D*C,(28+D*.5-v.y)/Math.cos(Math.PI/6)]}
  const skin=baseArt('up-right',physical);assert.equal(skin.outside.length,0)
  const torsoLength=dist(rest.get('hips'),rest.get('torso')),projection=dist(j.get('hips'),j.get('torso'))
  // The 2D projected trunk is shortened deliberately. This shows an equivalent
  // sagittal-plane forward angle for fixed vertical 3D trunk length, not a
  // separately validated full 3D human model.
  const pitch=Math.atan2(j.get('torso').x-j.get('hips').x,j.get('hips').y-j.get('torso').y)*180/Math.PI
  records.push({frame:r.frame,name:r.name,held:r.held,event:frame.event??null,groundCrateHash:r.crateY===17?groundHash:null,footMasksExact:true,visibleBootPixels:[mine(layer('Near boot')).size,mine(layer('Far boot')).size],visibleContacts:[left,right],isolatedContacts:[leftIso,rightIso],visibleCratePixels:box.size,totalCratePixels:hiddenCrate.size,projectedTorsoPitchDegrees:pitch,bodyPrimitiveOutside:skin.outside.length})
 }
 const zipProof=[]
 for(const tag of ['floor-pickup','floor-putdown']){
  const z=unzipSync(read(tag+'-sheet.zip')),meta=JSON.parse(strFromU8(z['sheet.json'])),atlas=decode(Buffer.from(z['sheet.png'])),expected=q.records.filter(r=>r.tag===tag)
  assert.equal(meta.frames.length,expected.length)
  for(const [i,f]of meta.frames.entries()){const r=expected[i],im=region(atlas,...f.rect);assert.equal(sha(im.data),r.hash);assert.equal(f.duration,r.duration);assert.equal(f.event??null,r.event??null);assert.deepEqual(f.anchor,[.5,.875]);assert.equal(f.frame,r.frame)}
  zipProof.push({tag,frames:expected.length,exact:true})
 }
 const report={projectHash:q.projectHash,actualFrames:records.length,sourceEightStructurallyExact:true,oldNineCompositesExact:true,restOffsetsExact:true,isolatedBootMasksExact:true,groundCrateMaskExact:true,fullAlphaOnly:true,onePixelCanvasMargin:true,heldIsolatedPalmContacts:heldContactCount,heldVisiblePalmContacts:heldVisibleCount,unheldVisibleAdjacency:unheldVisibleCount,completelyOccludedFrames:completelyOccluded,maxProjectedArmLegLengthDrift:maxLength,maxContinuousIkError:maxContact,zipProof,records}
 fs.writeFileSync(new URL('independent-proof.json',here),JSON.stringify(report,null,2))
 console.log(JSON.stringify({...report,records:undefined}))
}finally{e.store.db.close()}
