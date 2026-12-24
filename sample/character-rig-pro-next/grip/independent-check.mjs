import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {solveSkeleton} from '../../../core/skeleton.js'
import {bounds} from '../../../core/raster.js'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),q=JSON.parse(read('crate-grip-proof.json')),bytes=read('crate-grip.spriteforge')
assert.equal(sha(bytes),q.projectHash)
const e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,P=e.store.load(id).p,a=P.assets[q.assetId],src=P.assets[q.sourceIds.down]
const original=JSON.parse(read('../../character-stylized-walk-pro/art/styled-walk.spriteforge')).project
const old=src.frames.length,defs=a.skeleton.bones
const rest=solveSkeleton(a.skeleton,{})
const stable=['root','hips','torso','head','near-thigh','near-shin','near-foot','far-thigh','far-shin','far-foot']
const pairs=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand']]
const distance=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
const set=im=>new Set([...Array(1024).keys()].filter(i=>im.data[4*i+3]))
const near=(i,j)=>Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1
const touch=(s,t)=>[...s].some(i=>[i,i-1,i+1,i-32,i+32].some(j=>t.has(j)&&near(i,j)))
function components(set){let s=new Set(set),c=[];while(s.size){let i=s.values().next().value,q=[i],n=0;s.delete(i);while(q.length){i=q.pop();n++;for(const j of [i-1,i+1,i-32,i+32])if(near(i,j)&&s.delete(j))q.push(j)}c.push(n)}return c}
try{
  for(const id of Object.values(q.sourceIds))assert.deepEqual({...P.assets[id],projectId:original.assets[id].projectId},original.assets[id])
  assert.equal(a.skeleton.chains.length,2);assert.equal(defs.length,16);assert.equal(a.skeleton.bindings.length,17)
  assert.deepEqual(a.clips.filter(c=>c.tag!=='crate-lift'),src.clips)
  for(let i=0;i<old;i++)assert.deepEqual(e.store.render(a,i).data,e.store.render(src,i).data)
  let max=0,maxGrip=0,visible=0,records=[]
  for(const r of q.records){
    const f=a.frames[r.frame],j=solveSkeleton(a.skeleton,f)
    assert.equal(Object.keys(f.ikTargets).length,2)
    assert.ok(Object.values(f.overrides).every(o=>!o.pixels))
    for(const k of stable)assert.deepEqual(j.get(k),rest.get(k))
    for(const [a,b]of pairs){const delta=Math.abs(distance(j.get(a),j.get(b))-distance(rest.get(a),rest.get(b)));max=Math.max(max,delta);assert.ok(delta<1e-10)}
    const p=call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index:r.frame})
    maxGrip=Math.max(maxGrip,...p.contacts.map(c=>c.error));assert.ok(p.contacts.every(c=>c.error<1e-10))
    const im=e.store.render(a,r.frame),bb=bounds(im);assert.ok(bb.x>0&&bb.y>0&&bb.x+bb.w<32&&bb.y+bb.h<32)
    assert.deepEqual(components(set(im)),[set(im).size])
    assert.equal(sha(im.data),r.hash)
    let owner=new Map;for(const layerId of f.layerOrder)for(const i of set(e.store.render(a,r.frame,layerId)))owner.set(i,layerId)
    const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([i])=>i)),left=a.layers.find(l=>l.name==='Near hand').id,right=a.layers.find(l=>l.name==='Far hand').id,crate=mine(q.crateLayerId)
    const leftVisible=touch(crate,mine(left)),rightVisible=touch(crate,mine(right));assert.ok(leftVisible&&rightVisible);visible+=2
    records.push({frame:r.frame,actualPalmContact:[leftVisible,rightVisible],lengths:pairs.map(([a,b])=>distance(j.get(a),j.get(b))),collisionComponents:components(set(im)),bounds:bb})
  }
  const result={projectHash:q.projectHash,actualFrames:records.length,actualVisiblePalmContacts:visible,maxProjectedArmLengthDrift:max,maxContinuousGripError:maxGrip,sourceEightMembersStructurallyExact:true,oldNineCompositesExact:true,rootFeetHeadAndTorsoExact:true,bodyCelOverrides:0,records}
  fs.writeFileSync(new URL('independent-proof.json',here),JSON.stringify(result,null,2))
  console.log(result)
}finally{e.store.db.close()}
