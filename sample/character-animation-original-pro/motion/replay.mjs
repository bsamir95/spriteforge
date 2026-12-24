import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {unzipSync} from 'fflate'
const here=new URL('./',import.meta.url)
const art=new URL('../art/',here)
const put=(name,data)=>writeFileSync(new URL(name,here),data)
const sha=data=>createHash('sha256').update(data).digest('hex')
const data=r=>Buffer.from(r.data,'base64')
const app=studio({database:':memory:'})
const directions=['down','up','right','left'],tags=['idle','walk','run','water']
const vector={down:[0,1],up:[0,-1],right:[1,0],left:[-1,0]}
const speed={walk:24,run:2/.065}
const walkComparison=bitmap(32*8,32*directions.length*2)
try{
 const manifest=JSON.parse(readFileSync(new URL('proof.json',art)))
 const projectId=(await app.call('project.import_file',{data:readFileSync(new URL('worker-original.spriteforge',art)).toString('base64')})).result.id
 const run=async(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const inspect=async(assetId)=>(await go('asset.inspect',{assetId})).asset
 const render=async(assetId,frame=0,layerId)=>data(await go('render.preview',{assetId,frame,...(layerId?{layerId}:{})}))
 const originals={},rigged={},contactsByView={}
 const donor=(await go('generator.create_character',{character:'orchard-keeper',motion:'modular-study',facing:'all'})).directionSet.members
 for(const d of directions){
  const id=manifest.assets[d]
  const source=await inspect(id)
  // A separate working copy protects the source even before skeleton.reuse forks it.
  originals[d]={asset:source,preview:sha(await render(id)),layerHashes:{}}
  for(const l of source.layers)originals[d].layerHashes[l.name]=sha(await render(id,0,l.id))
  const copy=(await go('asset.duplicate',{assetId:id,name:'Worker art copy '+d})).assetId
  const rig=(await go('skeleton.reuse',{assetId:copy,templateId:donor[d],tags,name:'Worker motion '+d})).assetId
  let a=await inspect(rig)
  assert.equal(a.skeleton.bindings.length,a.layers.length,'Unbound art layer in '+d)
  for(const [name,pivot] of Object.entries(manifest.handPivots[d])){
   const layer=a.layers.find(l=>l.name===name)
   const binding=a.skeleton.bindings.find(b=>b.layerId===layer.id)
   await go('skeleton.bind_layer',{assetId:rig,layerId:layer.id,boneId:binding.boneId,pivot})
  }
  // Source artwork stays separate; equipment visibility is a frame-level edit
  // because skeleton.reuse transfers poses, not donor tool cels.
  const can=a.layers.find(l=>l.name==='Watering can')
  if(can){
   const pivot=manifest.equipmentPivots?.[d]
   if(pivot)await go('skeleton.bind_layer',{assetId:rig,layerId:can.id,boneId:'near-hand',pivot})
   await go('layer.update',{assetId:rig,layerId:can.id,patch:{visible:true}})
   for(const [index,f] of a.frames.entries())await go('timeline.keyframe',{assetId:rig,layerId:can.id,index,opacity:f.tag==='water'?1:0})
  }
  const contactSpecs=tags.slice(1,3).flatMap(tag=>[[0,'near-foot'],[4,'far-foot']].map(([start,boneId])=>({assetId:rig,tag,boneId,start,end:start+(tag==='walk'?3:2),velocity:vector[d].map(x=>x*speed[tag]),axis:'xy',tolerance:.01})))
  const before=(await go('quality.audit_animation',{assetId:rig,tags:['walk','run'],contacts:contactSpecs})).validation
  const walkIndices=a.frames.flatMap((f,i)=>f.tag==='walk'?[i]:[])
  const row=directions.indexOf(d)*2
  for(const [i,f] of walkIndices.entries())blit(walkComparison,decode(await render(rig,f)),i*32,row*32)
  const proposed={down:[[20,28],[12,28]],up:[[12,20],[20,20]],right:[[19,26],[20,26]],left:[[12,26],[11,26]]}[d]
  for(const [n,[start,chainId]] of [[0,'near-foot'],[4,'far-foot']].entries()){
   await go('skeleton.lock_contact',{assetId:rig,chainId,start:walkIndices[start],end:walkIndices[start+3],target:proposed[n],velocity:vector[d].map(x=>x*speed.walk)})
  }
  for(const [i,f] of walkIndices.entries())blit(walkComparison,decode(await render(rig,f)),i*32,(row+1)*32)
  if(['up','down'].includes(d)){
   const indices=a.frames.flatMap((f,i)=>f.tag==='run'?[i]:[])
   for(const [start,chainId] of [[0,'near-foot'],[4,'far-foot']]){
    const startIndex=indices[start],end=indices[start+2]
    const target=a.frames[startIndex].ikTargets[chainId].slice()
    if(d==='up')target[1]=23
    const r=await go('skeleton.lock_contact',{assetId:rig,chainId,start:startIndex,end,target,velocity:[0,vector[d][1]*speed.run]})
    assert.ok(r.contact.maxError<=.01)
   }
  }
  const after=(await go('quality.audit_animation',{assetId:rig,tags,contacts:contactSpecs})).validation
  assert.ok(after.contacts.every(c=>c.drift<=.01),JSON.stringify(after.contacts))
  contactsByView[d]={before:before.contacts,after:after.contacts}
  a=await inspect(rig)
  const donorAsset=await inspect(donor[d])
  assert.deepEqual(a.frames.map(({tag,duration,event})=>[tag,duration,event]),donorAsset.frames.filter(f=>tags.includes(f.tag)).map(({tag,duration,event})=>[tag,duration,event]))
  assert.deepEqual(a.anchor,[.5,29/32])
  assert.deepEqual(await inspect(id),source)
  rigged[d]=rig
 }
 const views=Object.fromEntries(directions.map(d=>[d,{kind:'asset',assetId:rigged[d]}]))
 const group=(await go('character.create_direction_set',{name:'Original orchard worker animation',views})).directionSet.members
 const duplicate=(await go('character.duplicate_direction_set',{assetId:group.down,name:'Original worker editable copy'})).directionSet.members
 const sheet=bitmap(32*8,32*directions.length*tags.length),reports={}
 for(const [di,d] of directions.entries()){
  const id=group[d],a=await inspect(id),dup=await inspect(duplicate[d])
  assert.deepEqual(dup.frames.map(({tag,duration,event,bonePose,ikTargets})=>[tag,duration,event,bonePose,ikTargets]),a.frames.map(({tag,duration,event,bonePose,ikTargets})=>[tag,duration,event,bonePose,ikTargets]))
  const records=[]
  for(const [ti,tag] of tags.entries()){
   const frames=a.frames.flatMap((f,i)=>f.tag===tag?[i]:[])
   for(const [x,frame] of frames.entries()){
    const bytes=await render(id,frame),im=decode(bytes),copy=await render(duplicate[d],frame)
    assert.deepEqual(copy,bytes)
    blit(sheet,im,x*32,(di*tags.length+ti)*32)
    const p=await go('skeleton.inspect_pose',{assetId:id,index:frame})
    assert.ok(p.contacts.every(c=>c.error<=.01))
    records.push({frame,tag,duration:a.frames[frame].duration,event:a.frames[frame].event??null,hash:sha(bytes),bounds:bounds(im),maxIK:Math.max(0,...p.contacts.map(c=>c.error))})
   }
  }
  reports[d]={frames:records,bindings:a.skeleton.bindings.length,anchor:a.anchor,pivot:a.pivot,clips:a.clips}
 }
 const exported=await go('character.export_direction_set',{assetId:group.down,tags,columns:8})
 put('worker-directional.zip',data(exported))
 const godot=await go('export.engine',{ids:Object.values(group),engine:'godot'})
 put('worker-godot.zip',data(godot))
 const project=data(await go('project.export_file'))
 put('worker-motion.spriteforge',project)
 const reopened=(await app.call('project.import_file',{data:project.toString('base64')})).result.id
 const callReopen=async(tool,args)=>(await app.call(tool,{projectId:reopened,...args})).result
 for(const d of directions){
  const id=manifest.assets[d]
  assert.deepEqual((await callReopen('asset.inspect',{assetId:id})).asset,{...originals[d].asset,projectId:reopened})
  for(const l of originals[d].asset.layers)assert.equal(sha(data(await callReopen('render.preview',{assetId:id,frame:0,layerId:l.id}))),originals[d].layerHashes[l.name])
  for(const {frame,hash} of reports[d].frames)assert.equal(sha(data(await callReopen('render.preview',{assetId:group[d],frame}))),hash)
 }
 // Group export contains only the chosen 4 clips, not the donor catalogue.
 const first=unzipSync(data(exported))
 assert.ok(first['sheet.png'])
 put('walk-before-after-1x.png',png(walkComparison));put('walk-before-after-4x.png',png(resize(walkComparison,walkComparison.w*4,walkComparison.h*4)))
 put('motion-native-1x.png',png(sheet));put('motion-comparison-3x.png',png(resize(sheet,sheet.w*3,sheet.h*3)))
 put('proof.json',JSON.stringify({projectId,sourceIds:manifest.assets,originals,donor,group,duplicate,rigged,tags,speed,palette:manifest.palette,contactsByView,reports,exportMetadata:exported.metadata,godotMetadata:godot.metadata,interaction:'water, original separately authored can; pose motion reused',nativeSheet:{w:sheet.w,h:sheet.h}},null,2))
 console.log(JSON.stringify({group,frames:Object.fromEntries(directions.map(d=>[d,reports[d].frames.length])),contacts:Object.fromEntries(directions.map(d=>[d,contactsByView[d].after.map(x=>x.drift)]))}))
}finally{app.close()}
