// Native authored human proof. Input: previous editable action-pack ZIP.
// No generator or reference sprite; manual native ink corrections on an
// independent donor copy, followed by frame-scoped appearance replacement.
import assert from 'node:assert/strict'
import { Engine } from '../../core/index.js'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { unzipSync } from 'fflate'
import { bitmap, blit, bounds, png, decode, region } from '../../core/raster.js'
const pack=process.argv[2]??'../SpriteForge-Editable-Action-Pack.zip'
const out=process.argv[3]??'output/human-hybrid-authoring-pro/slots'
mkdirSync(out,{recursive:true})
const e=new Engine(':memory:'),sha=s=>createHash('sha256').update(s).digest('hex')
const call=(tool,o)=>{const r=e.call(tool,o);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
try{
 const entry=unzipSync(readFileSync(pack))['human-right/editable.spriteforge']
 const projectId=call('project.import_file',{data:Buffer.from(entry).toString('base64')}).id
 const api=(t,o)=>call(t,{projectId,...o}),get=id=>e.store.load(projectId).p.assets[id]
 const masterId='77ebc419-f80',master=structuredClone(get(masterId))
 const target=api('asset.duplicate',{assetId:masterId,name:'Manual human • local action variants'}).assetId
 const donor=api('asset.duplicate',{assetId:masterId,name:'Manual human • source art'}).assetId
 const layer=(a,name)=>a.layers.find(l=>l.name===name).id
 const h=layer(get(donor),'Hair'),c=layer(get(donor),'Wooden floor crate')
 const hTarget=layer(get(target),'Hair'),cTarget=layer(get(target),'Wooden floor crate')
 const before=structuredClone(get(target))
 const beforeRenders=before.frames.map((_,i)=>e.store.render(before,i))
 // Native headband in matching clothing ramp, added on an explicit donor cel.
 // A wood label is a small independent drawing on the existing crate cel.
 const paint=(layerId,frame,points,ink)=>points.forEach(([x,y])=>api('draw.set_pixel',{assetId:donor,layerId,frame,x,y,color:ink}))
 const headFrame=85,crateFrame=27
 paint(h,headFrame,[[11,5],[11,6],[12,6],[20,5]],'#342a32')
 paint(h,headFrame,[[12,5],[13,5],[14,5],[15,5],[16,5],[17,5],[18,5],[19,5]],'#345a58')
 paint(h,headFrame,[[13,5],[14,5],[15,5],[16,5],[17,5]],'#6f9877')
 paint(h,headFrame,[[11,7],[12,6]],'#56846b')
 paint(c,crateFrame,[[24,18],[25,18],[26,18],[24,19],[25,19],[26,19],[24,20],[25,20],[26,20]],'#e1ae7c')
 paint(c,crateFrame,[[25,19],[26,19],[25,20]],'#345a58')
 const donorAfterPaint=structuredClone(get(donor))
 const hairIndices=before.frames.flatMap((f,i)=>['attack','jump'].includes(f.tag)?[i]:[])
 const oldCrateHash=before.frames[crateFrame].overrides[cTarget].pixels
 const crateIndices=before.frames.flatMap((f,i)=>f.overrides[cTarget]?.pixels===oldCrateHash?[i]:[])
 assert.deepEqual(hairIndices,[85,86,87,88,89,90,91])
 assert.deepEqual(crateIndices,[27,28,33,36])
 const common={assetId:target,sourceAssetId:donor,slot:'custom',replaceCels:true}
 const steps=[
  {tool:'character.swap_attachment',args:{...common,sourceFrame:headFrame,indices:hairIndices,layerPairs:[{targetLayerId:hTarget,sourceLayerId:h}]}},
  {tool:'character.swap_attachment',args:{...common,sourceFrame:crateFrame,indices:crateIndices,layerPairs:[{targetLayerId:cTarget,sourceLayerId:c}]}}
 ]
 const version=e.store.row(projectId).version
 api('workflow.preview',{steps})
 assert.equal(e.store.row(projectId).version,version);assert.deepEqual(get(target),before)
 const start=performance.now()
 api('workflow.batch',{steps,review:true,expectedVersion:version})
 const applyMs=performance.now()-start,after=structuredClone(get(target))
 assert.deepEqual(after.layers,before.layers);assert.deepEqual(after.skeleton,before.skeleton);assert.deepEqual(after.clips,before.clips)
 assert.deepEqual(get(masterId),master);assert.deepEqual(get(donor),donorAfterPaint)
 const selected=[...hairIndices,...crateIndices].sort((a,b)=>a-b)
 const records=after.frames.map((frame,i)=>{
  const expected=structuredClone(before.frames[i])
  if(hairIndices.includes(i))expected.overrides[hTarget]={...expected.overrides[hTarget],pixels:donorAfterPaint.frames[headFrame].overrides[h].pixels}
  if(crateIndices.includes(i))expected.overrides[cTarget]={...expected.overrides[cTarget],pixels:donorAfterPaint.frames[crateFrame].overrides[c].pixels}
  if(hairIndices.includes(i))delete expected.overrides[hTarget].celLink
  if(crateIndices.includes(i))delete expected.overrides[cTarget].celLink
  assert.deepEqual(frame,expected,'frame '+i)
  const old=beforeRenders[i],newImage=e.store.render(after,i),differentPixels=Array.from({length:old.w*old.h},(_,j)=>!old.data.subarray(j*4,j*4+4).equals(newImage.data.subarray(j*4,j*4+4))).filter(Boolean).length
  if(selected.includes(i))assert.ok(differentPixels>0,'selected frame actual visual change '+i);else assert.equal(differentPixels,0,'unselected frame '+i)
  assert.ok(bounds(newImage),'empty frame '+i)
  return {index:i,tag:frame.tag,differentPixels,before:sha(old.data),after:sha(newImage.data)}
 })
 // Actual independent edit history, not a regenerated image set.
 api('history.undo',{});assert.deepEqual(get(target),before)
 api('history.redo',{});assert.deepEqual(get(target).frames,after.frames)
 const reopened=call('project.import_file',{data:api('project.export_file',{assetIds:[target]}).data}).id
 const round=e.store.load(reopened).p.assets[target]
 assert.deepEqual(round.frames,after.frames);assert.deepEqual(round.layers,after.layers);assert.deepEqual(round.skeleton,after.skeleton)
 for(const [i,r] of records.entries())assert.equal(sha(e.store.render(round,i).data),r.after,'portable RGBA '+i)
 const gallery=bitmap(32*7,32*4)
 for(const [row,indices] of [hairIndices,crateIndices].entries())for(const [col,i] of indices.entries()){
   blit(gallery,beforeRenders[i],col*32,row*64)
   blit(gallery,e.store.render(after,i),col*32,row*64+32)
 }
 writeFileSync(join(out,'selected-slots-before-after-native.png'),png(gallery))
 const portable=api('project.export_file',{assetIds:[target]})
 writeFileSync(join(out,'selected-slots-editable.spriteforge'),Buffer.from(portable.data,'base64'))
 const engines={}
 for(const engine of ['godot','phaser']){
   const bytes=Buffer.from(api('export.engine',{ids:[target],engine}).data,'base64'),f=unzipSync(bytes),atlas=decode(Buffer.from(f['atlas.png'])),clips=JSON.parse(Buffer.from(f['animations.json']))
   for(const clip of clips)for(const frame of clip.frames)assert.deepEqual(region(atlas,...frame.rect),e.store.render(after,frame.index))
   engines[engine]={clips:clips.length,occurrences:clips.reduce((s,c)=>s+c.frames.length,0),nativeAtlasRGBAExact:true}
   writeFileSync(join(out,engine+'.zip'),bytes)
 }
 const proof={scope:'Native manual source art and selected-frame attachment/cel replacement; no full appearance generation, not all action states',target,donor,masterId,
   frameCount:95,selected,changed:records.filter(r=>r.differentPixels>0).length,unselectedExact:records.filter(r=>!r.differentPixels).length,
   changes:[{slot:'Hair',sourceFrame:headFrame,indices:hairIndices},{slot:'Wooden floor crate',sourceFrame:crateFrame,indices:crateIndices}],
   records,applyMs,operationCount:2,sourceAndMasterUnchanged:true,baseAndRigUnchanged:true,poseOrderEventsExact:true,undoRedo:true,portableExact:true,engines}
 writeFileSync(join(out,'slot-proof.json'),JSON.stringify(proof,null,2)+'\n')
 console.log(JSON.stringify({selected:proof.selected,changed:proof.changed,unselectedExact:proof.unselectedExact,applyMs,engines},null,2))
}finally{e.store.db.close()}
