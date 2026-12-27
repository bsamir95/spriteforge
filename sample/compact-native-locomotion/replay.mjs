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
import {W,H,dirs,palette,restJoints,gaitPose,drawSteps,timing,travel,phases} from './art.mjs'
const out=resolve(process.argv[2]??'sample/compact-native-locomotion/proof');mkdirSync(out,{recursive:true})
const srcPath=new URL('../human-native-visual-master/proof/compact-editable.spriteforge',import.meta.url),src=readFileSync(srcPath)
const compactProof=JSON.parse(readFileSync(new URL('../human-native-visual-master/proof/compact-proof.json',import.meta.url)))
const oldPath=new URL('../human-natural-anatomy-pro/proof/natural-human-editable.spriteforge',import.meta.url),oldBytes=readFileSync(oldPath)
const adultPath=new URL('../human-native-visual-master/proof/visual-master.spriteforge',import.meta.url),adultBytes=readFileSync(adultPath)
const sha=b=>createHash('sha256').update(b).digest('hex'),put=(n,b)=>writeFileSync(join(out,n),b),bytes=r=>Buffer.from(r.data,'base64')
const e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result}
const background=(w,h)=>{const b=bitmap(w,h);for(let k=0;k<b.data.length;k+=4)b.data.set([224,218,197,255],k);return b}
function layerExpected(points){
 const b=bitmap(W,H)
 for(const[k,c]of points){assert.ok(k>=0&&k<W*H&&palette[c]);set(b,k%W,k/W|0,[...palette[c].slice(1).match(/../g).map(v=>parseInt(v,16)),255])}
 return b
}
function expected(p){const b=bitmap(W,H);for(const n of p.order)blit(b,layerExpected(p.maps[n]),0,0);return b}
function components(im){
 const pending=new Set;for(let k=0;k<W*H;k++)if(im.data[k*4+3])pending.add(k)
 const result=[]
 while(pending.size){let q=[pending.values().next().value];pending.delete(q[0]);let n=0;while(q.length){const k=q.pop(),x=k%W,y=k/W|0;n++;for(const[dx,dy]of [[-1,0],[1,0],[0,-1],[0,1]])if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H){const u=(y+dy)*W+x+dx;if(pending.delete(u))q.push(u)}}result.push(n)}
 return result
}
function ownership(a,index,im){
 const owner=Array(W*H).fill(null),merged=bitmap(W,H)
 for(const {layer:l}of framePlacements(a,a.frames[index])){
  if(!l.visible)continue
  const r=e.store.render(a,index,l.id);for(let k=0;k<W*H;k++)if(r.data[k*4+3])owner[k]=l.name;blit(merged,r,0,0)
 }
 assert.deepEqual(merged,im)
 const visible={},soles={}
 for(const n of ['Far hand','Near hand','Far boot','Near boot','Far thigh','Near thigh']){
  const pts=owner.flatMap((v,k)=>v===n?[[k%W,k/W|0]]:[]);visible[n]=pts.length
  if(n.endsWith('boot')){const y=pts.length?Math.max(...pts.map(p=>p[1])):null,x=pts.filter(p=>p[1]===y)
   soles[n.split(' ')[0].toLowerCase()]={visibleCount:pts.length,sole:x.length?[x.reduce((a,p)=>a+p[0],0)/x.length,y]:null,solePixels:x.length}}
 }return {visible,soles}
}
const projectId=call('project.import_file',{data:src.toString('base64')}).id,go=(t,args={})=>call(t,{projectId,...args}),project=()=>e.store.load(projectId).p
const old=structuredClone(project()),ids={},facts={},duplicate={}
const oldHashes=Object.fromEntries(dirs.map(d=>{const a=old.assets[compactProof.group[d]];return [d,a.frames.map((_,i)=>sha(png(e.store.render(a,i))))]}))
const batches=steps=>{for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})}
try{
 for(const d of dirs){
  const sourceId=compactProof.group[d],assetId=go('asset.duplicate',{assetId:sourceId,name:'Compact gardener gait • '+d}).assetId
  ids[d]=assetId;duplicate[d]={get:()=>project().assets[assetId],layers:Object.fromEntries(project().assets[assetId].layers.map(l=>[l.name,l.id]))}
  assert.equal(sha(png(e.store.render(duplicate[d].get(),0))),oldHashes[d][0])
  facts[d]={neutralHash:oldHashes[d][0]}
 }
 const boards={}
 for(const kind of ['walk','run']){
  const board=background(W*timing[kind].length,H*4);boards[kind]=board
  for(const [di,d]of dirs.entries()){
   const assetId=ids[d],{get,layers}=duplicate[d],rest=restJoints(d)
   facts[d][kind]=[]
   const start=get().frames.length
   for(const [i,ms]of timing[kind].entries()){
    const index=get().frames.length,p=gaitPose(d,kind,i)
    go('timeline.frame',{assetId,index:index-1,action:'insert'})
    go('timeline.frame',{assetId,index,action:'update',tag:kind,duration:ms})
    batches(Object.entries(parents).map(([boneId,parentId])=>{
     const w=p.joints[boneId],par=parentId?p.joints[parentId]:[0,0],base=rest[boneId],bp=parentId?rest[parentId]:[0,0]
     return {tool:'skeleton.pose',args:{assetId,index,boneId,x:w[0]-par[0]-base[0]+bp[0],y:w[1]-par[1]-base[1]+bp[1],degrees:0}}
    }))
    batches(Object.entries(layers).flatMap(([n,layerId])=>[{tool:'timeline.cel',args:{assetId,index,layerId,op:'clear'}},...drawSteps(assetId,layerId,p.maps[n],index)]))
    const a=get(),im=e.store.render(a,index),bb=bounds(im),comp=components(im)
    assert.deepEqual(im,expected(p),d+' '+kind+' '+i+' native composition')
    assert.ok(bb.x>0&&bb.y>0&&bb.x+bb.w<W&&bb.y+bb.h<H)
    assert.equal(comp.length,1,d+' '+kind+' '+i+' connected silhouette')
    for(let k=3;k<im.data.length;k+=4)assert.ok([0,255].includes(im.data[k]))
    // Separate visible and isolated raster ownership. A geometrically covered
    // far hand has authored pixels in its own cel, not erased or detached.
    for(const [name,layerId]of Object.entries(layers))assert.deepEqual(e.store.render(a,index,layerId),layerExpected(p.maps[name]),d+' '+kind+' '+i+' '+name)
    assert.ok(p.maps['Far hand'].size>=8&&p.maps['Near hand'].size>=8)
    assert.ok(p.maps['Far boot'].size>=12&&p.maps['Near boot'].size>=12)
    const own=ownership(a,index,im)
    assert.ok(own.visible['Near boot']>=3&&own.visible['Far boot']>=1&&own.visible['Near hand']>=3)
    const joints=solveSkeleton(a.skeleton,a.frames[index]);for(const [id,[x,y]]of Object.entries(p.joints)){const j=joints.get(id);assert.ok(Math.hypot(j.x-x,j.y-y)<1e-5,d+' '+kind+' '+i+' '+id)}
    assert.deepEqual(p.joints.root,[16,29]);assert.equal(a.skeleton.bones.length,17);assert.equal(a.layers.length,16)
    // Flight phases must have both native rendered boots above planted baseline.
    if(kind==='run'&&i%3===2){assert.equal(p.contacts.length,0);assert.ok(Object.values(own.soles).every(s=>s.sole?.[1]<29))}
    else assert.equal(p.contacts.length,1)
    facts[d][kind].push({index,i,phase:p.phase,ms,hash:sha(png(im)),bounds:bb,bob:p.bob,root:p.joints.root,head:p.joints.head,neck:p.joints.neck,contacts:p.contacts,...own})
    put(d+'-'+kind+'-'+i+'.png',png(im));blit(board,im,W*i,H*di)
   }
   go('timeline.clip',{assetId,tag:kind,direction:d,loop:true})
   assert.deepEqual(clipOrder(get(),kind),Array.from({length:timing[kind].length},(_,k)=>k+start))
   assert.equal(new Set(facts[d][kind].map(f=>f.hash)).size,timing[kind].length,d+' unique '+kind+' drawings')
   for(const scale of [1,4])put(d+'-'+kind+'-'+scale+'x.gif',bytes(go('export.asset',{assetId,tag:kind,format:'gif',scale})))
   console.log(d,kind,timing[kind].length,'actual authored frames')
  }
  put(kind+'-1x.png',png(board));put(kind+'-4x.png',png(resize(board,board.w*4,board.h*4)))
  console.log('MILESTONE '+kind+' all four directions authored native, isolated layers and actual frame hashes')
 }
 // Group retains exactly the previously authored timelines. The original static
 // assets imported above remain unchanged in the in-memory project and on disk.
 const members=go('character.create_direction_set',{name:'Compact gardener locomotion',views:Object.fromEntries(dirs.map(d=>[d,{kind:'asset',assetId:ids[d]}])),directionCount:4}).directionSet.members
 const live=project(),idsOut=Object.values(members)
 for(const d of dirs){
  const a=live.assets[members[d]],hashes=a.frames.map((_,i)=>sha(png(e.store.render(a,i))))
  assert.deepEqual(hashes,[facts[d].neutralHash,...facts[d].walk.map(f=>f.hash),...facts[d].run.map(f=>f.hash)])
  assert.deepEqual(a.anchor,old.assets[compactProof.group[d]].anchor);assert.deepEqual(a.pivot,old.assets[compactProof.group[d]].pivot)
 }
 const portable=go('project.export_file',{assetIds:idsOut});put('compact-locomotion-editable.spriteforge',bytes(portable))
 const restored=e.store.load(call('project.import_file',{data:portable.data}).id).p
 for(const d of dirs){const a=restored.assets[members[d]],b=live.assets[members[d]];assert.deepEqual(a.skeleton,b.skeleton);assert.deepEqual(a.frames,b.frames);assert.deepEqual(a.frames.map((_,i)=>sha(png(e.store.render(a,i)))),[facts[d].neutralHash,...facts[d].walk.map(f=>f.hash),...facts[d].run.map(f=>f.hash)])}
 const sdk=studio({database:':memory:'});let sdkFrames=0
 try{const {result:{id}}=await sdk.call('project.import_file',{data:portable.data});for(const d of dirs)for(const [i,h]of [facts[d].neutralHash,...facts[d].walk.map(f=>f.hash),...facts[d].run.map(f=>f.hash)].entries()){const {result}=await sdk.call('render.preview',{projectId:id,assetId:members[d],frame:i});assert.equal(sha(bytes(result)),h);sdkFrames++}}finally{sdk.close()}
 const runtimeDir=process.env.SF_COMPACT_GAIT_RUNTIME
 if(runtimeDir)mkdirSync(runtimeDir,{recursive:true})
 const exports={}
 const dirSheet=go('character.export_direction_set',{assetId:members.down,tags:['idle','walk','run'],columns:8}),files=unzipSync(bytes(dirSheet)),atlas=decode(Buffer.from(files['sheet.png']))
 for(const f of dirSheet.metadata.frames)assert.deepEqual(region(atlas,...f.rect),e.store.render(live.assets[f.assetId],f.index))
 if(runtimeDir)writeFileSync(join(runtimeDir,'directional.zip'),bytes(dirSheet))
 for(const kind of ['godot','phaser']){
  const pack=go('export.engine',{ids:idsOut,engine:kind}),files=unzipSync(bytes(pack)),atlas=decode(Buffer.from(files['atlas.png'])),clips=JSON.parse(Buffer.from(files['animations.json']))
  const proof=clips.map(c=>({name:c.name,direction:c.direction,tag:c.tag,loop:c.loop,frames:c.frames.map(f=>{
   const a=live.assets[c.assetId],im=e.store.render(a,f.index);assert.deepEqual(region(atlas,...f.rect),im);assert.equal(f.ms,a.frames[f.index].duration)
   return {ms:f.ms,event:f.event??null,rgba:im.data.toString('hex')}
  })}))
  exports[kind]={clips:clips.length,frames:clips.reduce((n,c)=>n+c.frames.length,0)}
  if(runtimeDir){writeFileSync(join(runtimeDir,kind+'.zip'),bytes(pack));if(kind==='godot')writeFileSync(join(runtimeDir,'generic-proof.json'),JSON.stringify(proof))}
 }
 const contacts=[],vectors={down:[0,1],up:[0,-1],right:[1,0],left:[-1,0]}
 for(const d of dirs)for(const kind of ['walk','run'])for(const role of ['near','far']){
  const rows=facts[d][kind].flatMap(f=>f.contacts.filter(c=>c.role===role).map(c=>({...c,i:f.i,visible:f.soles[role]})))
  const first=rows[0],elapsed=i=>timing[kind].slice(first.i,i).reduce((a,v)=>a+v,0)/1000,world=(p,i)=>p.map((n,k)=>n+vectors[d][k]*travel[kind]*elapsed(i))
  const origin=world(first.sole,first.i),drift=Math.max(...rows.map(r=>Math.hypot(...world(r.sole,r.i).map((n,k)=>n-origin[k]))))
  const visibleRows=rows.filter(r=>r.visible.sole&&r.visible.solePixels>=2),vf=visibleRows[0],visibleOrigin=vf&&world(vf.visible.sole,vf.i)
  const visibleDrift=vf?Math.max(...visibleRows.map(r=>Math.hypot(...world(r.visible.sole,r.i).map((n,k)=>n-visibleOrigin[k])))):null
  contacts.push({direction:d,kind,role,theoreticalWorldDrift:drift,visibleProjectedDrift:visibleDrift,visibleSupportFrames:visibleRows.length,totalSupportFrames:rows.length,rows})
 }
 // Scope: these are authored/visible pixel trajectories under nominal speed;
 // real movement and frame onset are measured separately in Willow Market.
 for(const d of dirs){const a=project().assets[compactProof.group[d]];assert.deepEqual(a,old.assets[compactProof.group[d]]);assert.deepEqual(a.frames.map((_,i)=>sha(png(e.store.render(a,i)))),oldHashes[d])}
 assert.deepEqual(readFileSync(srcPath),src);assert.deepEqual(readFileSync(oldPath),oldBytes);assert.deepEqual(readFileSync(adultPath),adultBytes)
 put('proof.json',JSON.stringify({scope:'original compact authored 4 neutral + walk 32 + run 24 native cels; source masters untouched',sourceSha:sha(src),oldSourceSha:sha(oldBytes),adultSourceSha:sha(adultBytes),root:[16,29],canvas:[32,32],bones:17,layers:16,frames:60,clips:12,walkSpeed:travel.walk,runSpeed:travel.run,group:members,facts,contacts,portableExact:true,sdkFrames,exports},null,2)+'\n')
 console.log('PASS compact native locomotion: 60 frames, 12 clips, 4+ masters unchanged, SDK/portable/engine atlas exact')
}finally{e.store.db.close()}
