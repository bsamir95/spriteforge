import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {Engine} from '../../../core/index.js'
import {solveSkeleton} from '../../../core/skeleton.js'
import {bitmap,blit,bounds,decode,region} from '../../../core/raster.js'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),sha=b=>createHash('sha256').update(b).digest('hex'),q=JSON.parse(read('proof.json')),bytes=read('fish-wait-reel.spriteforge'),orig=JSON.parse(read('../../character-stylized-walk-pro/art/styled-walk.spriteforge')).project
assert.equal(sha(bytes),q.projectHash);assert.equal(sha(read('../../character-stylized-walk-pro/art/styled-walk.spriteforge')),q.sourceHash)
const e=new Engine(':memory:'),call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},id=call('project.import_file',{data:bytes.toString('base64')}).id,P=e.store.load(id).p,a=P.assets[q.assetId],src=P.assets[q.sourceIds.right],old=src.frames.length
const cell=i=>[i%32,Math.floor(i/32)],coords=(x,y)=>y*32+x,cells=im=>new Set([...Array(1024).keys()].filter(i=>im.data[i*4+3])),layer=n=>a.layers.find(l=>l.name===n).id,dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
function reach(s,start,diag=false){const visited=new Set([start]),queue=[start];while(queue.length){const [x,y]=cell(queue.pop());for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&(diag||!dx||!dy)){const a=x+dx,b=y+dy,i=coords(a,b);if(a>=0&&a<32&&b>=0&&b<32&&s.has(i)&&!visited.has(i)){visited.add(i);queue.push(i)}}}return visited}
const touch=(a,b)=>[...a].some(i=>[...b].some(j=>Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))
try{
 for(const k of Object.values(q.sourceIds))assert.deepEqual({...P.assets[k],projectId:orig.assets[k].projectId},orig.assets[k]);assert.deepEqual(a.skeleton.bones,src.skeleton.bones);assert.equal(a.skeleton.chains.length,4);assert.equal(a.skeleton.bindings.length,16)
 assert.deepEqual(a.clips.filter(c=>!['fish-wait','fish-reel'].includes(c.tag)),src.clips)
 for(const [tag,loop,count]of [['fish-wait',true,4],['fish-reel',false,6]]){const clip=a.clips.find(c=>c.tag===tag);assert.equal(clip.direction,'right');assert.equal(clip.loop,loop);assert.equal(clip.order.length,count)}
 for(let i=0;i<old;i++){assert.deepEqual(e.store.render(a,i).data,e.store.render(src,i).data);for(const n of [q.rodId,q.lineId,q.bobberId])assert.equal(cells(e.store.render(a,i,n)).size,0)}
 const rest=solveSkeleton(a.skeleton,{}),pair=[['near-upper-arm','near-forearm'],['near-forearm','near-hand'],['far-upper-arm','far-forearm'],['far-forearm','far-hand'],['near-thigh','near-shin'],['near-shin','near-foot'],['far-thigh','far-shin'],['far-shin','far-foot']],records=[],boots={},events=[];let maxLength=0,maxContact=0,minMargin=32
 for(const r of q.records){
  const f=a.frames[r.frame],j=solveSkeleton(a.skeleton,f),p=call('skeleton.inspect_pose',{projectId:id,assetId:a.id,index:r.frame}),im=e.store.render(a,r.frame),body=bitmap(32,32),owner=new Map
  assert.equal(sha(im.data),r.hash);assert.ok(im.data.filter((v,i)=>i%4===3).every(v=>v===0||v===255))
  for(const[u,v] of pair){const d=Math.abs(dist(j.get(u),j.get(v))-dist(rest.get(u),rest.get(v)));maxLength=Math.max(maxLength,d);assert.ok(d<1e-10)}
  maxContact=Math.max(maxContact,...p.contacts.map(c=>c.error));assert.ok(p.contacts.every(c=>c.error<1e-10));for(const k of ['near-foot','far-foot','root'])assert.ok(dist(j.get(k),rest.get(k))<1e-10)
  for(const role of ['Near boot','Far boot']){const h=sha(e.store.render(a,r.frame,layer(role)).data);boots[role]??=h;assert.equal(h,boots[role])}
  for(const k of f.layerOrder){const x=e.store.render(a,r.frame,k);for(const i of cells(x))owner.set(i,k);if(![q.rodId,q.lineId,q.bobberId].includes(k))blit(body,x,0,0)}
  const bodyCells=cells(body);assert.equal(reach(bodyCells,bodyCells.values().next().value).size,bodyCells.size)
  const mine=id=>new Set([...owner].filter(([_,v])=>v===id).map(([i])=>i)),rod=mine(q.rodId),line=mine(q.lineId),bobber=mine(q.bobberId),palm=mine(layer('Near hand'))
  assert.ok(touch(rod,palm));const support=mine(layer('Far hand'));let visibleReelContact=null;if(r.support){const reel=new Set([[r.hand[0]+1,r.hand[1]+2],[r.hand[0]+2,r.hand[1]+2],[r.hand[0]+1,r.hand[1]+3]].map(([x,y])=>coords(x,y)).filter(k=>rod.has(k)));assert.ok(touch(reel,support),'No actual visible far hand at reel '+r.name);assert.ok(dist(j.get('far-hand'),{x:r.support[0],y:r.support[1]})<1e-10);visibleReelContact=true}const tip=coords(...r.tip),float=coords(...r.float);assert.ok(rod.has(tip));assert.ok(bobber.has(float));assert.ok(reach(new Set([...line,tip,float]),tip,true).has(float),'Visible line disconnected '+r.name)
  const rawLine=cells(e.store.render(a,r.frame,q.lineId));assert.ok(reach(new Set([...rawLine,tip,float]),tip,true).has(float));assert.equal(sha(e.store.render(a,r.frame,q.rodId).data),r.rodHash);assert.equal(sha(e.store.render(a,r.frame,q.lineId).data),r.lineHash);assert.equal(sha(e.store.render(a,r.frame,q.bobberId).data),r.bobberHash)
  const b=bounds(im),margin=Math.min(b.x,b.y,32-b.x-b.w,32-b.y-b.h);minMargin=Math.min(minMargin,margin);assert.ok(margin>=1)
  if(f.event)events.push({frame:r.frame,event:f.event});records.push({frame:r.frame,name:r.name,visibleRodPixels:rod.size,visibleLinePixels:line.size,visibleFloatPixels:bobber.size,visiblePalmPixels:palm.size,visibleLineContinuous:true,visibleReelContact,margin,event:f.event??null})
 }
 assert.deepEqual(events,[{frame:old+6,event:'fishing_reel'}]);assert.ok(q.records[6].lineLength<q.records[5].lineLength);assert.equal(records.filter(r=>r.visibleReelContact).length,3)
 const cast=JSON.parse(read('../fish-right/proof.json'));assert.equal(q.records[0].hash,cast.records.at(-1).hash);assert.equal(q.records[4].hash,cast.records.at(-1).hash);assert.equal(q.records.at(-1).hash,cast.records[0].hash)
 const zipProof=[];for(const tag of ['fish-wait','fish-reel']){const z=unzipSync(read(tag+'-sheet.zip')),meta=JSON.parse(strFromU8(z['sheet.json'])),atlas=decode(Buffer.from(z['sheet.png'])),subset=q.records.filter(r=>r.tag===tag);assert.equal(meta.frames.length,subset.length)
 for(const [i,f] of meta.frames.entries()){const r=subset[i];assert.equal(sha(region(atlas,...f.rect).data),r.hash);assert.equal(f.duration,r.duration);assert.equal(f.event??null,r.event??null);assert.equal(f.frame,r.frame);assert.deepEqual(f.anchor,[.5,.875])}zipProof.push({tag,frames:meta.frames.length,exact:true,loop:tag==='fish-wait'})}
 const report={projectHash:q.projectHash,sourceHash:q.sourceHash,actualFrames:records.length,uniqueComposites:new Set(q.records.map(r=>r.hash)).size,sourceEightStructurallyExact:true,oldNineCompositesExact:true,oldExtraLayersEmpty:true,restOffsetsExact:true,isolatedBootMasksExact:true,minCanvasMargin:minMargin,heldVisiblePalmContacts:records.length,visibleFarHandReelContacts:3,continuousVisibleTipLineFloat:records.length,fullAlphaOnly:true,bodyConnectedAll:true,castEndWaitStartExact:true,castEndReelStartExact:true,reelEndCastStartExact:true,events,maxProjectedArmLegLengthDrift:maxLength,maxContinuousIkError:maxContact,zipProof,records}
 fs.writeFileSync(new URL('independent-proof.json',here),JSON.stringify(report,null,2));console.log(JSON.stringify({...report,records:undefined}))
}finally{e.store.db.close()}
