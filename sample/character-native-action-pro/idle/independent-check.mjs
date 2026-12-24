import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),q=JSON.parse(read('native-idle-proof.json')),bytes=read('native-idle.spriteforge')
assert.equal(sha(bytes),q.projectHash)
const e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,p=e.store.load(id).p
const old=JSON.parse(read('../../character-stylized-walk-pro/art/styled-walk.spriteforge')).project
const fixed=['root','hips','head','near-thigh','near-shin','near-foot','far-thigh','far-shin','far-foot']
const stationary=['Head','Hair','Neck','Near thigh','Near shin','Near boot','Far thigh','Far shin','Far boot']
const pairs=['far','near'].flatMap(s=>[[s+'-upper-arm',s+'-forearm'],[s+'-forearm',s+'-hand']])
function cells(im){const s=new Set;for(let i=0;i<1024;i++)if(im.data[4*i+3])s.add(i);return s}
function components(s){s=new Set(s);const out=[];while(s.size){let q=[s.values().next().value],c=[];s.delete(q[0]);while(q.length){let i=q.pop(),x=i%32,y=Math.floor(i/32);c.push(i);for(let[a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<32&&b>=0&&b<32&&s.delete(b*32+a))q.push(b*32+a)}out.push(c)}return out}
const holes=im=>components(new Set([...Array(1024).keys()].filter(i=>!im.data[4*i+3]))).filter(c=>!c.some(i=>i%32===0||i%32===31||Math.floor(i/32)===0||Math.floor(i/32)===31))
try{
 let lengths=0,stationaryHashes=0,sourceFrames=0,duplicates=0,records=[],holesExtra=0
 for(const d of q.dirs){
  const r=q.records[d],a=p.assets[r.assetId],src=p.assets[r.sourceId]
  assert.deepEqual({...src,projectId:old.assets[r.sourceId].projectId},old.assets[r.sourceId])
  for(let i=0;i<src.frames.length;i++){assert.deepEqual(e.store.render(a,i).data,e.store.render(src,i).data);duplicates++;sourceFrames++}
  const rest=Object.fromEntries(call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index:0}).joints.map(j=>[j.boneId,[j.x,j.y]]))
  const first=e.store.render(a,0),baseHoles=holes(first).reduce((n,c)=>n+c.length,0)
  const baseEdges=new Set([...cells(first)].filter(k=>k%32===0||k%32===31||Math.floor(k/32)===0||Math.floor(k/32)===31))
  for(const f of r.rows){
   const frame=a.frames[f.index],j=Object.fromEntries(call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index:f.index}).joints.map(j=>[j.boneId,[j.x,j.y]]))
   assert.equal(Object.values(frame.overrides).filter(x=>x.pixels).length,0)
   for(let k of fixed)assert.deepEqual(j[k],rest[k])
   for(let [u,v]of pairs){let n=x=>Math.hypot(x[u][0]-x[v][0],x[u][1]-x[v][1]);assert.equal(n(j),n(rest));lengths++}
   for(let n of stationary){const l=a.layers.find(l=>l.name===n);assert.deepEqual(e.store.render(a,f.index,l.id).data,e.store.render(a,0,l.id).data);stationaryHashes++}
   const actual=e.store.render(a,f.index);assert.equal(sha(actual.data),f.hash);assert.equal(components(cells(actual)).length,1)
   assert.ok([...cells(actual)].filter(k=>k%32===0||k%32===31||Math.floor(k/32)===0||Math.floor(k/32)===31).every(k=>baseEdges.has(k)))
   const h=holes(actual).reduce((n,c)=>n+c.length,0);holesExtra=Math.max(holesExtra,h-baseHoles)
   records.push({direction:d,index:f.index,hash:f.hash,connected:true,enclosedTransparentPixels:h,baselineEnclosedTransparentPixels:baseHoles})
  }
  assert.equal(r.unique,3);assert.equal(r.rows.reduce((n,x)=>n+x.duration,0),1570);assert.deepEqual(r.order,a.clips.find(c=>c.tag==='idle').order);assert.equal(a.clips.find(c=>c.tag==='idle').loop,true)
 }
 const result={projectHash:q.projectHash,actualIdleFrames:records.length,exactArmSegmentComparisons:lengths,stationaryLayerHashes:stationaryHashes,sourceFrames,originalDuplicateFrames:duplicates,maxNewEnclosedTransparentPixels:holesExtra,realBodyCelOverrides:0,records}
 fs.writeFileSync(new URL('independent-proof.json',here),JSON.stringify(result,null,2));console.log({...result,records:undefined})
}finally{e.store.db.close()}
