// One original front-facing two-handed crate action. Existing 32px art,
// Walk and native anchor preserved; no per-frame painted body cels.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,png,resize,bounds} from '../../../core/raster.js'
const here=new URL('./',import.meta.url),src=new URL('../../character-stylized-walk-pro/art/',here),read=(n,d=here)=>fs.readFileSync(new URL(n,d)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64'),W=32
const source=read('styled-walk.spriteforge',src),proof=JSON.parse(read('walk-art-proof.json',src));assert.equal(sha(source),proof.projectHash)
const e=new Engine(':memory:'),call=(t,a={})=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId,...a}),get=id=>e.store.load(projectId).p.assets[id],hashImage=im=>sha(im.data),sourceIds=proof.group,batch=s=>{for(let i=0;i<s.length;i+=100)go('workflow.batch',{steps:s.slice(i,i+100)})}
const originals=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))])),sourceId=sourceIds.down,assetId=go('asset.duplicate',{assetId:sourceId,name:'Native two-handed crate carry / front'}).assetId
const a=get(assetId),old=a.frames.length,ids=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),rest=go('skeleton.inspect_pose',{assetId,index:0}),points=Object.fromEntries(rest.joints.map(j=>[j.boneId,[j.x,j.y]])),holder='near-hand',support='far-hand',holderChain='left-crate-grip',supportChain='right-crate-grip'
assert.equal(proof.records.down.physicalAliases[holder],'left-hand');assert.equal(proof.records.down.physicalAliases[support],'right-hand')
const colors={o:'#493238',d:'#694936',b:'#896047',B:'#ae8154',L:'#d7af70',g:'#6f8053',G:'#9ca66a'}
const crateSpec=['.ooooooo.','oLBBBBBBo','oBgbbbgBo','oBGBBBGBo','odbbbbddo','.ooooooo.']
const crateOrigin=[points[holder][0]-8,points[holder][1]-1]
function crateBitmap(){const m=bitmap(W,W);for(let y=0;y<crateSpec.length;y++)for(let x=0;x<crateSpec[y].length;x++){let k=crateSpec[y][x];if(k==='.')continue;let i=(crateOrigin[1]+y)*W+crateOrigin[0]+x;m.data.set([...Buffer.from(colors[k].slice(1),'hex'),255],4*i)}return m}
const crate=crateBitmap()
function pngs(id,f){const a=get(id);return e.store.render(a,f)}
function cells(im){const s=new Set;for(let i=0;i<W*W;i++)if(im.data[4*i+3])s.add(i);return s}
function connected(im){let s=cells(im),out=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(let [a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}out.push(n)}return out}
const distance=(i,j)=>Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W))
const touch=(a,b)=>[...a].some(i=>[i,i-1,i+1,i-W,i+W].some(j=>b.has(j)&&distance(i,j)<=1))
const t=([x,y])=>[Math.round(x),Math.round(y)]
const phase=[
 {name:'supported-low',target:[20,20],duration:140,event:'crate_grip'},
 {name:'raising',target:[20,18],duration:130},
 {name:'lifted',target:[20,17],duration:170,event:'crate_lifted'},
 {name:'hold',target:[20,17],duration:260},
 {name:'lowering',target:[20,18],duration:130},
 {name:'supported-low',target:[20,20],duration:170,event:'crate_lowered'}
]
try{
 // Test direction identity from the approved source. IK runs on duplicate only.
 go('skeleton.add_chain',{assetId,chainId:holderChain,upperId:'near-upper-arm',lowerId:'near-forearm',endId:holder,bend:-1})
 go('skeleton.add_chain',{assetId,chainId:supportChain,upperId:'far-upper-arm',lowerId:'far-forearm',endId:support,bend:1})
 const crateId=go('layer.create',{assetId,name:'Two-hand wooden crate'}).layerId
 const steps=[]
 for(let y=0;y<W;y++)for(let x=0;x<W;){let i=y*W+x;if(crate.data[4*i+3]===0){x++;continue}let color='#'+crate.data.subarray(4*i,4*i+3).toString('hex'),n=x+1;while(n<W&&crate.data[(y*W+n)*4+3]&&crate.data.subarray(4*(y*W+n),4*(y*W+n)+3).equals(crate.data.subarray(4*i,4*i+3)))n++;steps.push({tool:'draw.stroke',args:{assetId,layerId:crateId,kind:'pencil',points:[[x,y],[n-1,y]],color}});x=n}
 batch([...steps,{tool:'skeleton.bind_layer',args:{assetId,layerId:crateId,boneId:holder,pivot:points[holder]}}])
 // Old duplicate frames keep all original composites; crate never leaks.
 for(let f=0;f<old;f++)go('timeline.keyframe',{assetId,layerId:crateId,index:f,opacity:0})
 for(const [i,p]of phase.entries()){
  const f=old+i;go('timeline.frame',{assetId,index:f-1,action:'insert'});go('timeline.frame',{assetId,index:f,action:'update',tag:'crate-lift',duration:p.duration,...(p.event?{event:p.event}:{})})
  go('skeleton.target',{assetId,index:f,chainId:holderChain,target:p.target})
  // Primary hand world angle zero holds the rigid crate level; solver
  // changes only arm joints. Secondary hand is solved relative to this grip.
  let j=go('skeleton.inspect_pose',{assetId,index:f}).joints
  let elbow=j.find(j=>j.boneId==='near-forearm')
  go('skeleton.pose',{assetId,index:f,boneId:holder,degrees:-elbow.angle})
  go('skeleton.target',{assetId,index:f,chainId:supportChain,target:{boneId:holder,offset:[-8,0],align:true}})
  go('timeline.layer_order',{assetId,index:f,layerId:crateId,referenceId:ids['Far hand'],position:'behind'})
 }
 go('timeline.clip',{assetId,tag:'crate-lift',direction:'down',loop:false,order:phase.map((_,i)=>old+i)})
 const final=get(assetId),records=[],board=bitmap(phase.length*W,W);for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
 const restLayers=Object.fromEntries(a.layers.map(l=>[l.name,e.store.render(a,0,l.id)]))
 for(let i=0;i<old;i++){assert.deepEqual(e.store.render(final,i).data,e.store.render(a,i).data,'old duplicate changed');assert.deepEqual(final.frames[i].bonePose,a.frames[i].bonePose)}
 for(const [i,p]of phase.entries()){
  const f=old+i,pose=go('skeleton.inspect_pose',{assetId,index:f}),joints=Object.fromEntries(pose.joints.map(j=>[j.boneId,j])),actual=e.store.render(final,f),crateImage=e.store.render(final,f,crateId),leftImage=e.store.render(final,f,ids['Near hand']),rightImage=e.store.render(final,f,ids['Far hand']),order=final.frames[f].layerOrder,owned=new Map
  for(const id of order)for(const k of cells(e.store.render(final,f,id)))owned.set(k,id)
  const ownedCells=id=>new Set([...owned].filter(([_,v])=>v===id).map(([k])=>k)),c=ownedCells(crateId),left=ownedCells(ids['Near hand']),right=ownedCells(ids['Far hand'])
  for(const name of ['Torso','Neck','Head','Hair','Far thigh','Far shin','Far boot','Near thigh','Near shin','Near boot'])assert.deepEqual(e.store.render(final,f,ids[name]).data,restLayers[name].data,name+' unchanged')
  assert.ok(pose.contacts.every(c=>c.error<1e-5),'Unreachable grip '+JSON.stringify(pose.contacts))
  assert.ok(Math.abs(joints[holder].angle)<1e-5,'crate tilted '+joints[holder].angle)
  assert.ok(Math.abs(joints[support].angle)<1e-5,'support alignment '+joints[support].angle)
  const noCels=Object.values(final.frames[f].overrides).every(o=>!o.pixels)
  assert.ok(noCels)
  // Native crate mask rigid shift; floating component and visible grip
  // checks are recorded independently from analytical IK error.
  let target=bitmap(W,W);blit(target,crate,p.target[0]-points[holder][0],p.target[1]-points[holder][1]);assert.deepEqual(crateImage.data,target.data)
  const component=connected(actual),box=bounds(actual),grip={leftIsolated:touch(cells(crateImage),cells(leftImage)),rightIsolated:touch(cells(crateImage),cells(rightImage)),leftVisible:touch(c,left),rightVisible:touch(c,right),leftVisiblePixels:left.size,rightVisiblePixels:right.size,crateVisiblePixels:c.size}
  records.push({frame:f,...p,hash:hashImage(actual),contacts:pose.contacts,grip,components:component,bounds:box,angles:{left:joints[holder].angle,right:joints[support].angle},noCels,solved:joints})
  console.log(p.name,pose.contacts.map(c=>c.error),grip,component,box)
  put('frame-'+i+'.png',png(actual));blit(board,actual,i*W,0)
 }
 const result=data(go('project.export_file'));put('crate-grip.spriteforge',result)
 const reopen=call('project.import_file',{data:result.toString('base64')}).id,again=e.store.load(reopen).p.assets[assetId]
 for(const r of records)assert.equal(hashImage(e.store.render(again,r.frame)),r.hash)
 for(const [d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),originals[d])
 put('crate-grip-1x.png',png(board));put('crate-grip-4x.png',png(resize(board,board.w*4,board.h*4)))
 put('crate-grip-godot.zip',data(go('export.engine',{ids:[assetId],engine:'godot'})))
 put('crate-grip-sheet.zip',data(go('export.asset',{assetId,tag:'crate-lift',format:'sheet',columns:6})))
 put('crate-grip-proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(result),assetId,crateLayerId:crateId,sourceProtected:true,oldDuplicateFramesExact:true,portableReopenExact:true,scope:'Front-facing native two-hand supported lift, not floor pickup; no leg/torso motion, physics or runtime gameplay.',records,sourceIds,holderChain,supportChain},null,2))
 console.log('complete',assetId,sha(result))
}finally{e.store.db.close()}
