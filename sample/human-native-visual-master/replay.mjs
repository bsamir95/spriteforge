import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {studio} from '../../sdk.js'
import {bitmap,blit,png,bounds,set,decode,region,resize} from '../../core/raster.js'
import {solveSkeleton} from '../../core/skeleton.js'
import {framePlacements} from '../../core/layer-placement.js'
import {clipOrder} from '../../core/clips.js'
import {parents,bindings} from '../human-natural-anatomy-pro/art.mjs'
import {W,H,dirs,palette,poseMaps,drawSteps,signalFrames,signalPose} from './art.mjs'
const out=resolve(process.argv[2]??'sample/human-native-visual-master/proof');mkdirSync(out,{recursive:true})
const srcPath=new URL('../human-natural-anatomy-pro/proof/natural-human-editable.spriteforge',import.meta.url),src=readFileSync(srcPath)
const oldProof=JSON.parse(readFileSync(new URL('../human-natural-anatomy-pro/proof/proof.json',import.meta.url)))
const sha=b=>createHash('sha256').update(b).digest('hex'),put=(n,b)=>writeFileSync(join(out,n),b),bytes=r=>Buffer.from(r.data,'base64')
const engine=new Engine(':memory:'),call=(tool,args={})=>{const r=engine.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result}
function restJoints(d){
 if(d==='left')return Object.fromEntries(Object.entries(restJoints('right')).map(([k,[x,y]])=>[k,[k==='root'?16:31-x,y]]))
 const side=d==='right',ups=d==='up',j={root:[16,44],hips:[15,31],torso:[15,23],neck:[15,18],head:[15,11]}
 for(const s of ['far','near']){
  const near=s==='near',leg=side?(near?13:17):(near!==ups?19:12),arm=side?(near?13:18):(near!==ups?21:9)
  j[s+'-thigh']=[leg,31];j[s+'-shin']=[leg,36];j[s+'-foot']=[leg+(side?1:0),side&&!near?41:42]
  j[s+'-upper-arm']=[arm,21];j[s+'-forearm']=[arm,26];j[s+'-hand']=[arm,32]
 }
 return j
}
function handJoints(key){
 const j=restJoints('down')
 if(key===1){j['near-forearm']=[25,25];j['near-hand']=[26,30]}
 if(key>=2){j['near-forearm']=[26,25];j['near-hand']=[key===3?27:26,18]}
 return j
}
function expected(p){
 const b=bitmap(W,H)
 for(const n of p.order)for(const[k,c]of p.maps[n])set(b,k%W,k/W|0,[...palette[c].slice(1).match(/../g).map(r=>parseInt(r,16)),255])
 return b
}
function bgcolor(w,h){const b=bitmap(w,h);for(let i=0;i<b.data.length;i+=4)b.data.set([224,218,197,255],i);return b}
function components(b){
 const pending=new Set;for(let k=0;k<W*H;k++)if(b.data[k*4+3])pending.add(k)
 const counts=[]
 while(pending.size){const v=pending.values().next().value;pending.delete(v);let n=1,q=[v]
  while(q.length){const k=q.pop(),x=k%W,y=k/W|0
   for(const[dx,dy]of [[-1,0],[1,0],[0,-1],[0,1]])if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H){const u=(y+dy)*W+x+dx;if(pending.delete(u)){q.push(u);n++}}
  }counts.push(n)
 }return counts
}
function ownership(a,index,im){
 const owner=Array(W*H).fill(null),composite=bitmap(W,H)
 for(const {layer:l} of framePlacements(a,a.frames[index])){
  if(!l.visible)continue
  const b=engine.store.render(a,index,l.id);for(let k=0;k<W*H;k++)if(b.data[k*4+3])owner[k]=l.name
  blit(composite,b,0,0)
 }
 assert.deepEqual(composite,im)
 return Object.fromEntries(['Far boot','Near boot','Far hand','Near hand','Head','Hair','Torso'].map(n=>[n,owner.filter(v=>v===n).length]))
}
const oldId=call('project.import_file',{data:src.toString('base64')}).id,old=structuredClone(engine.store.load(oldId).p),oldHashes={}
for(const direction of dirs){const a=old.assets[oldProof.group[direction]];oldHashes[direction]=a.frames.map((_,i)=>sha(png(engine.store.render(a,i))))}
assert.equal(Object.values(oldHashes).flat().length,36)
try{
 const projectId=call('project.create',{name:'Native adult visual master' }).id,go=(t,args={})=>call(t,{projectId,...args}),project=()=>engine.store.load(projectId).p
 const batch=steps=>{for(let i=0;i<steps.length;i+=90)go('workflow.batch',{steps:steps.slice(i,i+90)})}
 const ids={},facts={},turn=bgcolor(W*4,H),wave=bgcolor(W*signalFrames.length,H),compare=bgcolor(W*4,H*2)
 const expectedColors=new Set(Object.values(palette).map(v=>v.toLowerCase()))
 for(const [i,d]of dirs.entries()){
  const p=poseMaps(d),rest=restJoints(d),assetId=go('asset.create',{name:'Marsh gardener • '+d,width:W,height:H,category:'Characters'}).assetId,layers={}
  ids[d]=assetId
  const get=()=>project().assets[assetId]
  go('asset.update',{assetId,patch:{description:'Original 40px adult in 32x48 native canvas; manually drawn layered posture. Separate scale profile, no auto-generated artwork.',pivot:[.5,.5],anchor:[.5,44/H],pixelScale:1,worldScale:1,tileSize:16,perspective:'top-down 3/4',tags:['native-authored','adult-scale','visual-study']}})
  for(const [li,n]of p.order.entries()){
   const layerId=li===0?get().layers[0].id:go('layer.create',{assetId,name:n}).layerId
   if(li===0)go('layer.update',{assetId,layerId,patch:{name:n}})
   layers[n]=layerId;batch(drawSteps(assetId,layerId,p.maps[n]))
  }
  // Reuse the existing human topology (17 bones / four chains, not a new rig
  // solver), with rest positions explicitly matched to this authored master.
  const sk=[]
  for(const [boneId,parentId]of Object.entries(parents)){const xy=rest[boneId],parent=parentId?rest[parentId]:[0,0];sk.push({tool:'skeleton.add_bone',args:{assetId,boneId,...(parentId?{parentId}:{}),offset:xy.map((v,k)=>v-parent[k])}})}
  for(const s of ['far','near'])for(const[chainId,upperId,lowerId,endId]of [[s+'-plant',s+'-thigh',s+'-shin',s+'-foot'],[s+'-grasp',s+'-upper-arm',s+'-forearm',s+'-hand']])
   sk.push({tool:'skeleton.add_chain',args:{assetId,chainId,upperId,lowerId,endId,bend:d==='left'?-1:1}})
  for(const [n,boneId]of Object.entries(bindings))sk.push({tool:'skeleton.bind_layer',args:{assetId,layerId:layers[n],boneId,pivot:rest[boneId]}})
  batch(sk)
  go('timeline.frame',{assetId,index:0,action:'update',tag:'idle',duration:500})
  go('timeline.clip',{assetId,tag:'idle',direction:d,loop:true})
  const checkPose=(index,p,j,phase)=>{
   const a=get(),im=engine.store.render(a,index),box=bounds(im),comp=components(im),owners=ownership(a,index,im)
   assert.deepEqual(im,expected(p),d+' '+phase+' authored pixels')
   assert.ok(box.x>0&&box.y>0&&box.x+box.w<W&&box.y+box.h<H)
   assert.equal(comp.length,1,d+' '+phase+' connected silhouette')
   for(let k=0;k<im.data.length;k+=4){const alpha=im.data[k+3];assert.ok(alpha===0||alpha===255)
    if(alpha)assert.ok(expectedColors.has('#'+im.data.subarray(k,k+3).toString('hex')))}
   const joints=solveSkeleton(a.skeleton,a.frames[index]);for(const[id,[x,y]]of Object.entries(j)){const u=joints.get(id);assert.ok(Math.hypot(u.x-x,u.y-y)<1e-5,id+' joint')}
   assert.ok(owners['Near boot']>0&&owners['Far boot']>0,'both boots visible (projected overlap allowed)')
   assert.ok(owners['Near hand']>0&&owners['Far hand']>0,'both hands visible')
   assert.equal(a.skeleton.bones.length,17);assert.equal(a.skeleton.bindings.length,16)
   return {phase,index,bounds:box,visible:owners,components:comp,hash:sha(png(im)),ms:a.frames[index].duration}
  }
  facts[d]=[checkPose(0,p,rest,'idle')]
  const neutral=engine.store.render(get(),0);put(d+'-idle.png',png(neutral));blit(turn,neutral,i*W,0)
  const oldA=old.assets[oldProof.group[d]],oldIm=engine.store.render(oldA,0)
  blit(compare,oldIm,i*W,15);blit(compare,neutral,i*W,H)
  if(d==='down'){
   for(const [fi,f]of signalFrames.entries()){
    const index=get().frames.length,pose=signalPose(f.key),j=handJoints(f.key)
    go('timeline.frame',{assetId,index:index-1,action:'insert'})
    go('timeline.frame',{assetId,index,action:'update',tag:'signal',duration:f.duration})
    batch(Object.entries(parents).map(([boneId,parentId])=>{
     const w=j[boneId],parent=parentId?j[parentId]:[0,0],b=rest[boneId],bp=parentId?rest[parentId]:[0,0]
     return {tool:'skeleton.pose',args:{assetId,index,boneId,x:w[0]-parent[0]-b[0]+bp[0],y:w[1]-parent[1]-b[1]+bp[1],degrees:0}}
    }))
    batch(['Near upper sleeve','Near forearm','Near hand'].flatMap(n=>[{tool:'timeline.cel',args:{assetId,index,layerId:layers[n],op:'clear'}},...drawSteps(assetId,layers[n],pose.maps[n],index)]))
    const r=checkPose(index,pose,j,f.phase);facts[d].push(r)
    const a=get(),im=engine.store.render(a,index)
    for(const n of ['Head','Hair','Neck','Torso','Far boot','Near boot','Far hand'])assert.deepEqual(engine.store.render(a,index,layers[n]),engine.store.render(a,0,layers[n]),n+' stationary layer')
    put('signal-'+fi+'.png',png(im));blit(wave,im,fi*W,0)
   }
   go('timeline.clip',{assetId,tag:'signal',direction:d,loop:false})
   assert.deepEqual(clipOrder(get(),'signal'),[1,2,3,4,5,6,7])
   assert.equal(facts.down[1].hash,facts.down.at(-1).hash)
  }
 }
 const members=go('character.create_direction_set',{name:'Marsh gardener adult visual master',views:Object.fromEntries(dirs.map(d=>[d,{kind:'asset',assetId:ids[d]}])),directionCount:4}).directionSet.members
 const membersIds=Object.values(members),live=project()
 for(const d of dirs)assert.deepEqual(live.assets[members[d]].frames.map((_,i)=>sha(png(engine.store.render(live.assets[members[d]],i)))),facts[d].map(f=>f.hash))
 for(const [name,b]of [['turntable',turn],['signal',wave],['old-new',compare]]){put(name+'-1x.png',png(b));put(name+'-4x.png',png(resize(b,b.w*4,b.h*4)))}
 for(const scale of [1,4])put('signal-'+scale+'x.gif',bytes(go('export.asset',{assetId:members.down,tag:'signal',format:'gif',scale})))
 // Visual scale board: native unchanged old Willow Market scene with separately
 // placed old/new bodies at actual 1x. This is a scale diagnostic, not gameplay.
 const scene=decode(readFileSync(new URL('../human-natural-anatomy-pro/proof/scene/scene-native-preview.png',import.meta.url)))
 const map=bitmap(scene.w,scene.h);blit(map,scene)
 const oldIm=engine.store.render(old.assets[oldProof.group.down],0),fresh=engine.store.render(live.assets[members.down],0)
 blit(map,oldIm,176-16,158-29);blit(map,fresh,215-16,158-44);put('scene-scale-1x.png',png(map))
 const portable=go('project.export_file',{assetIds:membersIds});put('visual-master.spriteforge',bytes(portable))
 const restoredId=call('project.import_file',{data:portable.data}).id
 for(const d of dirs){const a=engine.store.load(restoredId).p.assets[members[d]],before=live.assets[members[d]]
  assert.deepEqual(a.skeleton,before.skeleton);assert.deepEqual(a.frames,before.frames)
  assert.deepEqual(a.frames.map((_,i)=>sha(png(engine.store.render(a,i)))),facts[d].map(f=>f.hash))}
 const runtimeDir=process.env.SF_VISUAL_HUMAN_RUNTIME
 if(runtimeDir)mkdirSync(runtimeDir,{recursive:true})
 const exports={}
 for(const kind of ['godot','phaser']){
  const pack=go('export.engine',{ids:membersIds,engine:kind}),files=unzipSync(bytes(pack)),atlas=decode(Buffer.from(files['atlas.png'])),clips=JSON.parse(Buffer.from(files['animations.json']))
  const proof=clips.map(c=>({name:c.name,direction:c.direction,tag:c.tag,loop:c.loop,frames:c.frames.map(f=>{
   const a=live.assets[c.assetId],im=engine.store.render(a,f.index);assert.deepEqual(region(atlas,...f.rect),im);assert.equal(f.ms,a.frames[f.index].duration)
   return {ms:f.ms,event:f.event??null,rgba:im.data.toString('hex')}
  })}))
  exports[kind]={clips:clips.length,frames:clips.reduce((n,c)=>n+c.frames.length,0)}
  if(runtimeDir){writeFileSync(join(runtimeDir,kind+'.zip'),bytes(pack));if(kind==='godot')writeFileSync(join(runtimeDir,'generic-proof.json'),JSON.stringify(proof))}
 }
 const sdk=studio({database:':memory:'});let sdkFrames=0
 try{const {result:{id}}=await sdk.call('project.import_file',{data:portable.data});for(const d of dirs)for(const [i,f]of facts[d].entries()){const {result}=await sdk.call('render.preview',{projectId:id,assetId:members[d],frame:i});assert.equal(sha(bytes(result)),f.hash);sdkFrames++}}finally{sdk.close()}
 assert.deepEqual(engine.store.load(oldId).p,old)
 for(const d of dirs){const a=engine.store.load(oldId).p.assets[oldProof.group[d]];assert.deepEqual(a.frames.map((_,i)=>sha(png(engine.store.render(a,i)))),oldHashes[d])}
 assert.deepEqual(readFileSync(srcPath),src)
 put('proof.json',JSON.stringify({scope:'original native adult body 4 neutral views and authored frontal hand signal, separate scale profile',sourceSha:sha(src),oldSourceFrames:36,oldSourceUntouched:true,canvas:[W,H],groundAnchor:[16,44],visualHeight:40,tileSize:16,bones:17,layers:16,frames:11,clips:5,group:members,facts,portableExact:true,sdkFrames,exports},null,2)+'\n')
 console.log('PASS 4 neutral + 7 signal frames, native authored cels, source 36 unchanged, SDK/portable/engine atlas exact')
}finally{engine.store.db.close()}
