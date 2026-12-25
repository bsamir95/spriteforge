// Explicit hand-authored native left-view pose study. Public editing and export
// tools only. Existing left artwork stays its own original; no raster mirroring.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve,join } from 'node:path'
import { unzipSync } from 'fflate'
import { Engine } from '../../../core/index.js'
import { bitmap,blit,bounds,decode,png,region,resize } from '../../../core/raster.js'
const sourcePath=resolve('sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge')
const donorPath=resolve(process.argv[2]??'output/human-hybrid/input/human-right/editable.spriteforge')
const out=resolve(process.argv[3]??'output/human-cardinal-left')
mkdirSync(out,{recursive:true})
const src=readFileSync(sourcePath),donorBytes=readFileSync(donorPath)
const sha=b=>createHash('sha256').update(b).digest('hex')
const e=new Engine(':memory:')
let projectId
const call=(tool,args={})=>{
 const r=e.call(tool,{...(projectId?{projectId}:{}),...args})
 assert.ok(r.ok,tool+': '+r.error?.message)
 return r.result
}
const P=(x=0,y=0,degrees=0)=>({x,y,degrees})
// These are deliberately authored left-view coordinates (NOT a general
// mirrored motion transform). The opposite native resting hand offsets,
// static boot support, crouch/landing, and death fit were checked in raster.
const frames=[
 ['attack','anticipate',{'near-upper-arm':P(0,0,-20),'near-forearm':P(0,0,78),torso:P(0,0,-6),head:P(0,0,4),'far-upper-arm':P(0,0,10)}],
 ['attack','impact',{'near-upper-arm':P(0,0,77),'near-forearm':P(0,0,9),torso:P(0,0,6),head:P(0,0,-4),'far-upper-arm':P(0,0,-8)}],
 ['attack','recover',{'near-upper-arm':P(0,0,28),'near-forearm':P(0,0,46),torso:P(0,0,2),head:P(0,0,-2)}],
 ['jump','crouch',{root:P(0,-1),hips:P(0,2),'near-thigh':P(0,0,-32),'near-shin':P(0,0,55),'far-thigh':P(0,0,22),'far-shin':P(0,0,-35),'near-upper-arm':P(0,0,-12),'near-forearm':P(0,0,20)}],
 ['jump','takeoff',{root:P(0,-1),'near-upper-arm':P(0,0,24),'near-forearm':P(0,0,12),'far-upper-arm':P(0,0,-15)}],
 ['jump','airborne',{root:P(0,-1),'near-thigh':P(0,0,-46),'near-shin':P(0,0,75),'far-thigh':P(0,0,38),'far-shin':P(0,0,-63),'near-upper-arm':P(0,0,28),'near-forearm':P(0,0,38)}],
 ['jump','land',{root:P(0,-1),hips:P(0,1),'near-thigh':P(0,0,-14),'near-shin':P(0,0,24),'far-thigh':P(0,0,12),'far-shin':P(0,0,-24),'near-upper-arm':P(0,0,10)}],
 ['death','stagger',{root:P(2,-1,-14),'near-upper-arm':P(0,0,31),'near-forearm':P(0,0,14),'near-thigh':P(0,0,-7)}],
 ['death','fall',{root:P(10,-3,-53),'near-upper-arm':P(0,0,23),'near-forearm':P(0,0,20),'near-thigh':P(0,0,-8),'near-shin':P(0,0,14)}],
 ['death','down',{root:P(12,-4,-90),'near-upper-arm':P(0,0,8),'near-forearm':P(0,0,12),'near-thigh':P(0,0,-5),'near-shin':P(0,0,8)}],
]
function inspect(id){return call('asset.inspect',{assetId:id}).asset}
function examine(im,index,palette){
 const p=im.data,seen=new Set(),components=[];let visible=0,edge=0,partial=0
 for(let i=0;i<im.w*im.h;i++)if(p[i*4+3]){
  visible++;if(p[i*4+3]!==255)partial++
  if(!((i%im.w)>0&&(i%im.w)<im.w-1&&Math.floor(i/im.w)>0&&Math.floor(i/im.w)<im.h-1))edge++
  assert.ok(palette.has(p.subarray(i*4,i*4+3).toString('hex')),'Unexpected RGB at '+index)
  if(!seen.has(i)){
   const stack=[i];let size=0;seen.add(i)
   while(stack.length){const q=stack.pop(),x=q%im.w,y=Math.floor(q/im.w);size++
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=im.w||yy>=im.h)continue
     const j=yy*im.w+xx;if(p[j*4+3]&&!seen.has(j)){seen.add(j);stack.push(j)}
    }
   }
   components.push(size)
  }
 }
 assert.ok(visible>0);assert.equal(edge,0,'Canvas clipping at '+index);assert.equal(partial,0);assert.equal(components.length,1,'Disconnected at '+index)
 return {index,visible,edge,partial,components,bounds:bounds(im),rgbaSha256:sha(p)}
}
try{
 const donorProject=call('project.import_file',{data:donorBytes.toString('base64')}).id
 const donor=e.store.load(donorProject).p.assets['77ebc419-f80']
 assert.ok(donor);assert.equal(donor.frames.length,95)
 const donorActionFrames=donor.frames.slice(85),donorClips=donor.clips.filter(c=>['attack','jump','death'].includes(c.tag))
 assert.equal(donorClips.length,3)
 projectId=call('project.import_file',{data:src.toString('base64')}).id
 const sourceId='a57422df-694',sourceProject=e.store.load(projectId).p,oldAssets=structuredClone(sourceProject.assets)
 const original=structuredClone(oldAssets[sourceId]), priorCount=original.frames.length
 assert.equal(priorCount,60)
 assert.equal(original.width,32);assert.equal(original.height,32);assert.equal(original.clips.length,9)
 assert.ok(!original.frames.some(f=>frames.some(([tag])=>tag===f.tag)))
 assert.equal(original.frames[0].tag,'idle');assert.equal(original.frames[0].ikTargets,undefined)
 assert.equal(original.frames[0].bonePose,undefined)
 assert.equal(donor.skeleton.mirrorX,undefined)
 assert.equal(original.skeleton.mirrorX,undefined)
 const differences=original.skeleton.bones.flatMap(b=>{
   const d=donor.skeleton.bones.find(v=>v.id===b.id);assert.ok(d)
   return JSON.stringify(b.offset)!==JSON.stringify(d.offset)?[{boneId:b.id,left:b.offset,right:d.offset}]:[]
 })
 assert.deepEqual(differences,[{boneId:'far-hand',left:[0,5],right:[1,5]},{boneId:'near-hand',left:[-1,4],right:[1,4]}])
 const priorImages=original.frames.map((_,i)=>e.store.render(original,i))
 const palette=new Set()
 for(const im of priorImages)for(let j=0;j<im.data.length;j+=4)if(im.data[j+3])palette.add(im.data.subarray(j,j+3).toString('hex'))
 // Render all base art once: palette may include an occluded color.
 for(const layer of original.layers){const im=e.store.pixels(original,layer.pixels);for(let j=0;j<im.data.length;j+=4)if(im.data[j+3])palette.add(im.data.subarray(j,j+3).toString('hex'))}
 const assetId=call('asset.duplicate',{assetId:sourceId,name:'Manual actions — Native herbalist left'}).assetId
 const steps=[],step=(tool,args)=>({tool,args:{assetId,...args}})
 for(const [i,[tag,event,pose]] of frames.entries()){
  const df=donorActionFrames[i];assert.equal(df.tag,tag);assert.equal(df.event,event)
  const index=priorCount+i
  steps.push(step('timeline.frame',{index:0,action:'duplicate'}))
  steps.push(step('timeline.frame',{index:1,action:'move',to:index}))
  steps.push(step('timeline.frame',{index,action:'update',tag,event,duration:df.duration}))
  for(const [boneId,key] of Object.entries(pose))steps.push(step('skeleton.pose',{index,boneId,...key}))
 }
 for(const clip of donorClips)steps.push(step('timeline.clip',{tag:clip.tag,direction:'left',loop:false,order:clip.order.map(i=>priorCount+i-85)}))
 call('workflow.batch',{steps})
 const edited=structuredClone(e.store.load(projectId).p.assets[assetId])
 assert.equal(edited.frames.length,70);assert.equal(edited.clips.length,12)
 assert.deepEqual(edited.frames.slice(0,priorCount),original.frames)
 assert.deepEqual(edited.skeleton,original.skeleton);assert.deepEqual(edited.layers,original.layers)
 assert.deepEqual(edited.clips.filter(c=>original.clips.some(old=>old.tag===c.tag)),original.clips)
 const sourceAfter=e.store.load(projectId).p.assets
 for(const [id,a] of Object.entries(oldAssets))assert.deepEqual(sourceAfter[id],a,'An existing source asset changed: '+id)
 const images=edited.frames.map((_,i)=>e.store.render(edited,i))
 for(let i=0;i<priorCount;i++)assert.deepEqual(images[i],priorImages[i])
 const newClips=edited.clips.filter(c=>['attack','jump','death'].includes(c.tag))
 for(const c of newClips){
  const d=donorClips.find(v=>v.tag===c.tag);assert.deepEqual(c.order,d.order.map(i=>priorCount+i-85));assert.equal(c.loop,false);assert.equal(c.direction,'left')
  for(const [j,i] of c.order.entries())assert.deepEqual([edited.frames[i].duration,edited.frames[i].event],[donor.frames[d.order[j]].duration,donor.frames[d.order[j]].event])
 }
 const native=images.slice(priorCount)
 assert.equal(new Set(native.map(im=>sha(im.data))).size,10)
 const visual=native.map((im,i)=>examine(im,priorCount+i,palette))
 const boots=edited.layers.filter(l=>l.name.endsWith('boot'))
 assert.equal(boots.length,2)
 for(const b of boots)for(let i=60;i<63;i++)assert.deepEqual(e.store.render(edited,i,b.id),e.store.render(original,0,b.id),'Attack boot drift '+b.name)
 const near=boots.find(b=>b.name==='Near boot')
 const nearSole=i=>{const b=bounds(e.store.render(edited,i,near.id));assert.ok(b);return b.y+b.h-1}
 const nearSoles={idle:nearSole(0),crouch:nearSole(63),takeoff:nearSole(64),airborne:nearSole(65),land:nearSole(66)}
 assert.equal(nearSoles.idle,nearSoles.crouch);assert.equal(nearSoles.idle,nearSoles.land)
 assert.ok(nearSoles.takeoff<nearSoles.idle);assert.ok(nearSoles.airborne<nearSoles.takeoff)
 // Portable selected-asset export and fresh import: actual RGBA, poses and cels.
 const archive=Buffer.from(call('project.export_file',{assetIds:[assetId]}).data,'base64')
 writeFileSync(join(out,'editable.spriteforge'),archive)
 const reopenedPid=call('project.import_file',{data:archive.toString('base64')}).id
 const reopened=e.store.load(reopenedPid).p.assets[assetId]
 assert.deepEqual(reopened.frames,edited.frames);assert.deepEqual(reopened.skeleton,edited.skeleton);assert.deepEqual(reopened.clips,edited.clips);assert.deepEqual(reopened.layers,edited.layers)
 for(let i=0;i<70;i++)assert.deepEqual(e.store.render(reopened,i),images[i])
 // Art remains attached to original side; no cross-view pixels or generator.
 const sheets={}
 for(const engine of ['godot','phaser']){
  const bytes=Buffer.from(call('export.engine',{engine,ids:[assetId]}).data,'base64');writeFileSync(join(out,engine+'.zip'),bytes);sheets[engine]=unzipSync(bytes)
 }
 assert.deepEqual(sheets.godot['atlas.png'],sheets.phaser['atlas.png']);assert.deepEqual(sheets.godot['animations.json'],sheets.phaser['animations.json'])
 const atlas=decode(Buffer.from(sheets.godot['atlas.png'])),clips=JSON.parse(Buffer.from(sheets.godot['animations.json']))
 let exportFrames=0
 assert.equal(clips.length,12)
 for(const c of clips){
   const expected=edited.clips.find(d=>d.tag===c.tag)
   assert.ok(expected);assert.equal(c.direction,'left');assert.equal(c.loop,expected.loop)
   assert.deepEqual(c.frames.map(f=>f.index),expected.order)
   for(const f of c.frames){
     assert.deepEqual(region(atlas,...f.rect),images[f.index])
     assert.equal(f.ms,edited.frames[f.index].duration);assert.equal(f.event||null,edited.frames[f.index].event||null)
     exportFrames++
   }
 }
 const sheet=bitmap(128,96)
 for(const [row,clip] of [[0,newClips.find(c=>c.tag==='attack')],[1,newClips.find(c=>c.tag==='jump')],[2,newClips.find(c=>c.tag==='death')]]){
  const unique=[...new Set(clip.order)]
  for(const [col,i] of unique.entries())blit(sheet,images[i],col*32,row*32)
  // Transparent unused cell so native frame count remains evident.
  const strip=bitmap(unique.length*32,32);for(const [j,i] of unique.entries())blit(strip,images[i],j*32,0)
  writeFileSync(join(out,clip.tag+'-native.png'),png(strip))
 }
 writeFileSync(join(out,'new-native-1x.png'),png(sheet))
 writeFileSync(join(out,'new-native-4x.png'),png(resize(sheet,sheet.w*4,sheet.h*4)))
 const proof={sourceId,sourceHash:sha(src),donorHash:sha(donorBytes),assetId,originalFrames:60,priorFramesExact:60,totalFrames:70,existingClips:9,totalClips:12,exportClips:clips.length,exportFrames,sourceExact:true,originalArtExact:true,editableRestoreExact:true,engineAtlasExact:true,newFrames:10,newClips,differences,visual,
  support:{attackBootLayerPixelsExact:6,nearSoles,scope:'native layer-local sole rows, not world collision/physical jumping or visible ownership proof; opposite far boot may overlap'},authoringTools:[...new Set(steps.map(s=>s.tool))],authoringCalls:steps.length,
  scope:'Hand-fitted left-side native articulated action study; unarmed attack, local jump poses, one-shot death. Native left layout and art retained. Only timing/event/hold data from authored right; no right pixels. Not premium artistic acceptance, no combat physics. Left fish/chop require independent prop and hand contact authoring, not included.'}
 assert.equal(sha(readFileSync(sourcePath)),sha(src));assert.equal(sha(readFileSync(donorPath)),sha(donorBytes))
 writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
 console.log('PASS',assetId,priorCount,proof.totalFrames,proof.totalClips,exportFrames,nearSoles)
}finally{e.store.db.close()}
