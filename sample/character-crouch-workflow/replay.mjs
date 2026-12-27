// Author a new body-weight transition on a duplicate of the existing native rig.
// No generator or runtime functionality: these are explicitly drawn native key poses.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {studio} from '../../sdk.js'
import {bitmap,blit,png,bounds,set,decode,region,resize} from '../../core/raster.js'
import {solveSkeleton} from '../../core/skeleton.js'
import {clipOrder} from '../../core/clips.js'
import {framePlacements} from '../../core/layer-placement.js'
import {unzipSync} from 'fflate'
import {neutralPose,drawSteps,palette,parents} from '../human-natural-anatomy-pro/art.mjs'
const out=resolve(process.argv[2]??'sample/character-crouch-workflow/proof');mkdirSync(out,{recursive:true})
const source=new URL('../human-natural-anatomy-pro/proof/natural-human-editable.spriteforge',import.meta.url),sourceBytes=readFileSync(source)
const proof=JSON.parse(readFileSync(new URL('../human-natural-anatomy-pro/proof/proof.json',import.meta.url)))
const sha=b=>createHash('sha256').update(b).digest('hex')
const put=(name,b)=>writeFileSync(join(out,name),b)
const rest=neutralPose('right')
const move=(map,dx,dy)=>new Map([...map].map(([k,c])=>[((k>>5)+dy)*32+k%32+dx,c]))
const rows=(x,y,list)=>new Map(list.flatMap((row,j)=>[...row].flatMap((c,i)=>c==='.'?[]:[[(y+j)*32+x+i,c]])))
const split=(map,y)=>[new Map([...map].filter(([k])=>(k>>5)<y)),new Map([...map].filter(([k])=>(k>>5)>=y))]
// Fixed planted boots, projected bent thighs and shins; head/hair/neck remain one
// rigid cluster, while independently drawn sleeves express anticipatory reach.
const keys={
  1:{body:[0,1],hip:[-1,1],near:[11,21,['.dddd.','dffeed','dfeed.','dfeed.','.deed.','.ddd..'],23,[14,21],[14,23]],far:[15,21,['.dddd.','deeBdd','deeBBd','.deBd.','.dddd.'],23,[17,21],[17,23]],arm:[12,15,['.lll.','dlLmm','dlLmd','dlmmd','.dmmd','.dmd.'],18,[14,16],[15,18],[15,21]],hand:[13,19,['.dmd.','dPPsd','dPpsd','.dssd']]},
  2:{body:[1,2],hip:[-2,2],near:[10,22,['.dddddd.','dffeeeed','dfeedd..','.deed...','.dddd...'],24,[13,22],[16,24]],far:[13,22,['..ddddd.','.deeBBdd','deeBBd..','.deBdd..'],24,[16,22],[18,24]],arm:[13,16,['.lll....','dlLmm...','.dlLmd..','..dLmd..','...dmmd.','....dmd.'],19,[15,17],[17,19],[19,21]],hand:[17,19,['.dmd.','dPPsd','dPpsd','.dssd']]},
  3:{body:[2,3],hip:[-2,3],near:[9,23,['..ddddddd.','dfffeeeedd','dfeeeed...','.deed.....','..ddd.....'],25,[13,23],[17,25]],far:[12,23,['..ddddddd.','deeBBBBddd','deeBBdd...','..ddd.....'],25,[15,23],[19,25]],arm:[14,17,['.lll....','dlLmm...','.dlLmd..','..dLmd..','...dmmd.','....ddd.'],20,[16,18],[18,20],[20,22]],hand:[18,20,['.dmd.','dPPsd','dPpsd','.dssd']]}
}
function authored(key){
 if(key===0)return rest
 const p=keys[key],m=structuredClone(rest.maps),j=structuredClone(rest.joints)
 for(const n of ['Head','Hair','Neck'])m[n]=move(rest.maps[n],...p.body)
 // Upper torso leans forward but waist stays behind shoulder, drawn row-wise.
 m.Torso=new Map([...rest.maps.Torso].map(([k,c])=>{
  const y=k>>5,dx=y<16?p.body[0]:y<19?0:p.hip[0]
  return [(y+p.body[1])*32+k%32+dx,c]
 }))
 for(const id of ['torso','neck','head'])j[id]=j[id].map((n,i)=>n+p.body[i])
 j.hips=j.hips.map((n,i)=>n+p.hip[i])
 for(const [s,entry] of [['Near',p.near],['Far',p.far]]){
  const [x,y,lines,cut,hip,knee]=entry,l=s.toLowerCase()
  ;[m[s+' thigh'],m[s+' shin']]=split(rows(x,y,lines),cut)
  j[l+'-thigh']=hip;j[l+'-shin']=knee
 }
 const [x,y,r,cut,upper,elbow,hand]=p.arm
 ;[m['Near upper sleeve'],m['Near forearm']]=split(rows(x,y,r),cut)
 m['Near hand']=rows(...p.hand)
 j['near-upper-arm']=upper;j['near-forearm']=elbow;j['near-hand']=hand
 // Far arm follows head projection and is partly hidden by torso. Shorten via
 // re-placement only; no recoloring, interpolation or anti-aliased rotation.
 for(const n of ['Far upper sleeve','Far forearm','Far hand'])m[n]=move(rest.maps[n],...p.body)
 for(const n of ['far-upper-arm','far-forearm','far-hand'])j[n]=j[n].map((v,i)=>v+p.body[i])
 return {maps:m,joints:j,order:rest.order}
}
const frames=[
 {key:0,duration:180,phase:'ready'},
 {key:1,duration:90,phase:'anticipation'},
 {key:2,duration:70,phase:'descent'},
 {key:3,duration:290,phase:'weight held'},
 {key:2,duration:100,phase:'rise'},
 {key:1,duration:125,phase:'settle'},
 {key:0,duration:190,phase:'ready again'}
]
function expected(p){const b=bitmap(32,32);for(const name of p.order)for(const[k,c]of p.maps[name]){assert.ok(k>=0&&k<1024&&palette[c]);set(b,k%32,k>>5,[...palette[c].slice(1).match(/../g).map(r=>parseInt(r,16)),255])}return b}
const e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result}
const projectId=call('project.import_file',{data:sourceBytes.toString('base64')}).id
const go=(t,args={})=>call(t,{projectId,...args})
const project=()=>e.store.load(projectId).p
const before=structuredClone(project().assets)
const a0=before[proof.group.right],original=a0.frames.map((_,i)=>sha(png(e.store.render(a0,i))))
const otherHashes=Object.fromEntries(Object.entries(before).map(([id,a])=>[id,a.frames.map((_,i)=>sha(png(e.store.render(a,i))))]))
const assetId=go('asset.duplicate',{assetId:a0.id,name:'Native crouch and recovery • right'}).assetId
const ar=()=>project().assets[assetId],layers=Object.fromEntries(ar().layers.map(l=>[l.name,l.id]))
const batch=steps=>{for(let i=0;i<steps.length;i+=80)go('workflow.batch',{steps:steps.slice(i,i+80)})}
const reports=[]
const board=bitmap(32*frames.length,32);for(let i=0;i<board.data.length;i+=4)board.data.set([224,218,197,255],i)
let soles0
try {
 for(const [i,f] of frames.entries()){
  const n=ar().frames.length,p=authored(f.key)
  go('timeline.frame',{assetId,index:n-1,action:'insert'})
  go('timeline.frame',{assetId,index:n,action:'update',duration:f.duration,tag:'crouch'})
  batch(Object.entries(parents).map(([boneId,parentId])=>{
   const w=p.joints[boneId],par=parentId?p.joints[parentId]:[0,0],base=rest.joints[boneId],bp=parentId?rest.joints[parentId]:[0,0]
   return {tool:'skeleton.pose',args:{assetId,index:n,boneId,x:w[0]-par[0]-base[0]+bp[0],y:w[1]-par[1]-base[1]+bp[1],degrees:0}}
  }))
  batch(Object.entries(layers).flatMap(([name,layerId])=>[{tool:'timeline.cel',args:{assetId,index:n,layerId,op:'clear'}},...drawSteps(assetId,layerId,p.maps[name],n)]))
  const a=ar(),img=e.store.render(a,n),j=solveSkeleton(a.skeleton,a.frames[n])
  assert.deepEqual(img.data,expected(p).data,'native flattened art and author cels')
  for(const [id,[x,y]] of Object.entries(p.joints))assert.ok(Math.hypot(j.get(id).x-x,j.get(id).y-y)<1e-6,id)
  const bb=bounds(img);assert.ok(bb.x>0&&bb.y>0&&bb.x+bb.w<32&&bb.y+bb.h<32)
  // Render each planted boot separately: exact pixels/ground contact throughout the transition.
  for(const name of ['Near boot','Far boot'])assert.deepEqual(e.store.render(a,n,layers[name]).data,e.store.render(a0,0,a0.layers.find(l=>l.name===name).id).data,name+' plant')
  const owner=new Array(1024)
  for(const {layer} of framePlacements(a,a.frames[n]))if(layer.visible){
   const im=e.store.render(a,n,layer.id)
   for(let k=0;k<1024;k++)if(im.data[k*4+3])owner[k]=layer.name
  }
  const visibleSoles=Object.fromEntries(['Near boot','Far boot'].map(name=>{
   const values=owner.flatMap((v,k)=>v===name?[k]:[]),y=Math.max(...values.map(k=>k>>5))
   assert.ok(values.length>=3,name+' visible')
   return [name,{visibleCount:values.length,y,x:values.filter(k=>(k>>5)===y).map(k=>k%32)}]
  }))
  const contact=Object.fromEntries(Object.entries(visibleSoles).map(([name,v])=>[name,{x:v.x,y:v.y}]))
  if(!soles0)soles0=contact;else assert.deepEqual(contact,soles0,'visible contact pixels')
  for(let k=3;k<img.data.length;k+=4)assert.ok(img.data[k]===0||img.data[k]===255)
  put('crouch-'+i+'.png',png(img));blit(board,img,32*i,0)
  reports.push({index:n,phase:f.phase,duration:f.duration,head:p.joints.head,neck:p.joints.neck,hips:p.joints.hips,soleAnchor:p.joints.root,visibleSoles,hash:sha(png(img))})
 }
 go('timeline.clip',{assetId,tag:'crouch',direction:'right',loop:false})
 const a=ar()
 assert.deepEqual(a.frames.slice(0,9).map((_,i)=>sha(png(e.store.render(a,i)))),original)
 for(const [id,h] of Object.entries(otherHashes))assert.deepEqual(project().assets[id].frames.map((_,i)=>sha(png(e.store.render(project().assets[id],i)))),h)
 assert.deepEqual(Object.fromEntries(Object.keys(before).map(id=>[id,project().assets[id]])),before)
 assert.equal(reports[0].hash,reports.at(-1).hash)
 assert.deepEqual(clipOrder(a,'crouch'),reports.map(f=>f.index))
 for(const scale of [1,4])put('crouch-'+scale+'x.gif',Buffer.from(go('export.asset',{assetId,tag:'crouch',format:'gif',scale}).data,'base64'))
 put('native-1x.png',png(board));put('native-4x.png',png(resize(board,board.w*4,board.h*4)))
 const engineExports={}, runtimeDir=process.env.SF_CROUCH_ENGINE_PROOF
 for(const engine of ['godot','phaser']){
  const pack=go('export.engine',{ids:[assetId],engine}),files=unzipSync(Buffer.from(pack.data,'base64'))
  const clips=JSON.parse(Buffer.from(files['animations.json']))
  if(runtimeDir){
   mkdirSync(runtimeDir,{recursive:true});writeFileSync(join(runtimeDir,engine+'.zip'),Buffer.from(pack.data,'base64'))
   if(engine==='godot')writeFileSync(join(runtimeDir,'generic-proof.json'),JSON.stringify(clips.map(c=>({name:c.name,direction:c.direction,tag:c.tag,loop:c.loop,frames:c.frames.map(f=>({ms:f.ms,event:f.event??null,rgba:e.store.render(a,f.index).data.toString('hex')}))}))))
  }
  const c=clips.find(v=>v.tag==='crouch'),atlas=decode(Buffer.from(files['atlas.png']))
  assert.equal(c.loop,false);assert.deepEqual(c.frames.map(f=>f.index),reports.map(f=>f.index))
  for(const f of c.frames){assert.equal(f.ms,a.frames[f.index].duration);assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index))}
  engineExports[engine]={nativeAtlasExact:true,durationsExact:true,loop:c.loop,frames:c.frames.length}
 }
 const output=go('project.export_file',{assetIds:[assetId]})
 const file=Buffer.from(output.data,'base64');put('crouch-editable.spriteforge',file)
 const portableId=call('project.import_file',{data:output.data}).id
 const reopened=e.store.load(portableId).p.assets[assetId]
 assert.deepEqual(reopened.frames.map((_,i)=>sha(png(e.store.render(reopened,i)))),a.frames.map((_,i)=>sha(png(e.store.render(a,i)))))
 const sdk=studio({database:':memory:'})
 try{const {result:{id}}=await sdk.call('project.import_file',{data:output.data})
  const {result}=await sdk.call('render.preview',{projectId:id,assetId,frame:reports[3].index})
  assert.equal(sha(Buffer.from(result.data,'base64')),reports[3].hash)
 }finally{sdk.close()}
 assert.deepEqual(readFileSync(source),sourceBytes)
 put('proof.json',JSON.stringify({assetId,engineExports,sourceSha:sha(sourceBytes),sourceOriginalFrames:36,oldDuplicateFramesUnchanged:9,frames:reports,editableBones:a.skeleton.bones.length,editableLayers:a.layers.length,portableExact:true,sdkHeldFrameExact:true},null,2)+'\n')
 console.log('PASS native 7-frame crouch pose, exact planted feet, source/9 prior frames/reopen/SDK')
}finally{e.store.db.close()}
