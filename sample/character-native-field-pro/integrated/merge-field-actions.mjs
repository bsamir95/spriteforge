// Fixture-level integration of reviewed SAME-ACTOR native Dig / Water clips.
// All sources are immutable; the new portable project is a separate copy.
// Usage: node .../merge-field-actions.mjs OUT [--base PORTABLE PROOF] [--donor PORTABLE PROOF]...
// Default accepts only the four reviewed front/right native field donors.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {frameGameMetadata} from '../../../core/game-metadata.js'
import {scenePlayerViews} from '../../../public/scene-player-clips.js'
import {decode,region} from '../../../core/raster.js'
import {unzipSync} from 'fflate'
const here=new URL('../',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex'),clone=structuredClone
const defaults=['dig-front','dig-right','water-front','water-right'].map(name=>[new URL(name+'/'+name.split('-')[0]+'.spriteforge',here),new URL(name+'/proof.json',here)])
const baseDefault=[new URL('../character-native-action-pro/directional-integrated/directional-actions.spriteforge',here),new URL('../character-native-action-pro/directional-integrated/proof.json',here)]
const [outArg,...argv]=process.argv.slice(2);assert.ok(outArg,'Supply output directory')
const out=resolve(outArg),paths=[],files=['field-actions.spriteforge','proof.json','godot.zip','phaser.zip','locomotion-directional.zip']
let basePath=baseDefault,baseExplicit=false
for(let i=0;i<argv.length;i+=3){let [flag,port,proof]=argv.slice(i,i+3);assert.ok(port&&proof,'Missing source portable or proof');const pair=[resolve(port),resolve(proof)]
 if(flag==='--base'){assert.ok(!baseExplicit,'Duplicate base');basePath=pair;baseExplicit=true}
 else{assert.equal(flag,'--donor');paths.push(pair)}
}
if(!paths.length)paths.push(...defaults)
assert.ok(paths.length>0&&paths.length<=16)
function checked([filepath,proofpath]){
 const raw=fs.readFileSync(filepath),proof=JSON.parse(fs.readFileSync(proofpath)),hash=sha(raw),proofHash=sha(fs.readFileSync(proofpath))
 assert.equal(hash,proof.projectHash,'Portable differs from its reviewed proof: '+filepath)
 const archive=JSON.parse(raw);assert.equal(archive.format,'spriteforge-project');assert.equal(archive.version,1)
 return {filepath,proofpath,raw,hash,proof,proofHash,archive}
}
const base=checked(basePath),donors=paths.map(checked),group=base.proof.group,directions=Object.keys(group)
assert.equal(directions.length,8);assert.equal(new Set(Object.values(group)).size,8)
const allowed={dig:['Gardening spade','Soil contact cue'],water:['Watering can','Water drops']}
const expectedCounts={dig:7,water:8},stripProject=({projectId,...a})=>a
const noKeys=(o,allowed)=>Object.keys(o).every(k=>allowed.includes(k))
const blank=im=>!im.data.some((v,i)=>i%4===3&&v!==0)
function mapped(map,key){assert.ok(Object.hasOwn(map,key),'Unmapped dependency '+key);return map[key]}
const identity=a=>Object.fromEntries(a.layers.map(l=>[l.id,l.id]))
function mappedFrame(f,layerMap,chainMap){
 const r=clone(f);r.overrides=Object.fromEntries(Object.entries(r.overrides).map(([k,v])=>[mapped(layerMap,k),v]))
 if(r.layerOrder)r.layerOrder=r.layerOrder.map(k=>mapped(layerMap,k))
 if(r.ikTargets)r.ikTargets=Object.fromEntries(Object.entries(r.ikTargets).map(([k,v])=>[mapped(chainMap,k),v]))
 return r
}
const scalarKeys=['width','height','pivot','anchor','styleId','styleVersion','perspective','pixelScale','worldScale','tileSize','gameSockets','rigs','poseLibrary']
const e=new Engine(':memory:')
const call=(name,args)=>{const r=e.call(name,args);assert.ok(r.ok,name+': '+JSON.stringify(r.error));return r.result}
const importP=raw=>call('project.import_file',{data:raw.toString('base64')}).id
const project=pid=>e.store.load(pid).p,get=(pid,aid)=>project(pid).assets[aid]
function renderChecks(a,b,from,to,count,map){
 let layerRenders=0
 for(let i=0;i<count;i++){
  const x=from+i,y=to+i
  assert.deepEqual(e.store.render(a,x),e.store.render(b,y),a.name+' composite '+x)
  assert.deepEqual(frameGameMetadata(a,x),frameGameMetadata(b,y),a.name+' game metadata '+x)
  const f=a.frames[x],g=b.frames[y]
  assert.equal(f.tag,g.tag);assert.equal(f.duration,g.duration);assert.equal(f.event??null,g.event??null)
  for(const l of a.layers){assert.deepEqual(e.store.render(a,x,l.id),e.store.render(b,y,mapped(map,l.id)),a.name+' isolated layer '+l.name+' '+x);layerRenders++}
 }
 return layerRenders
}
function copyBlob(donor,merged,key){
 const value=donor.archive.blobs[key];assert.ok(value,'Missing donor blob '+key);assert.equal(sha(Buffer.from(value,'base64')),key,'Corrupt donor blob')
 if(merged.blobs[key])assert.equal(merged.blobs[key],value,'Blob collision')
 merged.blobs[key]=value
}
function chainMapping(source,target){
 // The project validator prohibits overlapping driven joints even if chains
 // use different IDs. Reuse the exact geometry; refuse incompatible bend or
 // topology rather than silently changing the old rig or adding aliases.
 assert.equal(source.length,target.length,'IK chain count differs')
 const map={},seen=new Set
 for(const [i,s]of source.entries()){
  const t=target[i];assert.deepEqual({...s,id:t.id},t,'IK chain geometry/bend/order differs: '+s.id)
  assert.ok(!seen.has(t.id),'Duplicate IK chain');map[s.id]=t.id;seen.add(t.id)
 }
 return map
}
try{
 fs.mkdirSync(out,{recursive:true})
 for(const name of files)assert.ok(!fs.existsSync(join(out,name)),'Refusing to replace existing output '+name)
 const basePid=importP(base.raw),before=project(basePid),merged=clone(base.archive),appended=[],pairs=new Set,originalLayerNames={}
 const baseViews=scenePlayerViews(before.assets[group.down],id=>before.assets[id],'eight',true)
 assert.equal(Object.keys(baseViews).length,8)
 for(const d of directions)originalLayerNames[d]=new Set(before.assets[group[d]].layers.map(l=>l.name))
 for(const donor of donors){
  const donorPid=importP(donor.raw),source=donor.archive.project.assets[donor.proof.assetId],liveSrc=get(donorPid,source.id)
  assert.ok(source?.skeleton,'Missing native donor')
  const direction=source.clips[0].direction
  assert.ok(directions.includes(direction)&&source.clips.every(c=>c.direction===direction),'Mixed/unknown-facing donor')
  const first=source.frames.findIndex(f=>Object.hasOwn(allowed,f.tag)),tag=source.frames[first]?.tag
  assert.equal(first,9,'Donor must derive from original native nine idle/walk frames')
  assert.ok(source.frames.slice(first).every(f=>f.tag===tag),'Mixed action frames')
  assert.ok(Object.hasOwn(allowed,tag),'Unknown field action')
  const unique=direction+':'+tag;assert.ok(!pairs.has(unique),'Duplicate action donor '+unique);pairs.add(unique)
  const target=merged.project.assets[group[direction]],baseTarget=before.assets[target.id],clip=source.clips.find(c=>c.tag===tag)
  assert.ok(!target.clips.some(c=>c.tag===tag),'Action already exists '+unique)
  assert.ok(clip&&clip.loop===false,'Field clip must be one-shot')
  const count=source.frames.length-first,shift=target.frames.length-first
  assert.equal(count,expectedCounts[tag],'Unexpected reviewed field phase count')
  assert.deepEqual([...clip.order].sort((a,b)=>a-b),Array.from({length:count},(_,i)=>first+i),'Incomplete/duplicate field order')
  assert.equal(source.clips.length,3)
  assert.ok(target.frames.length+count<=240)
  assert.deepEqual(donor.archive.project.style,merged.project.style,'Project style differs')
  assert.equal(donor.proof.sourceHash,sha(fs.readFileSync(new URL('../character-stylized-walk-pro/art/styled-walk.spriteforge',here))),'Field donor original native actor hash differs')
  const originIds=donor.proof.sourceIds
  assert.deepEqual(Object.keys(originIds).sort(),[...directions].sort(),'Donor missing original actor views')
  for(const id of Object.values(originIds))assert.deepEqual(stripProject(donor.archive.project.assets[id]),stripProject(base.archive.project.assets[id]),'Original native actor differs '+id)
  for(const key of scalarKeys)assert.deepEqual(source[key],target[key],key+' differs')
  assert.deepEqual(source.skeleton.bones,target.skeleton.bones,'Rig geometry differs')
  assert.equal(source.skeleton.mirrorX,target.skeleton.mirrorX)
  const chainMap=chainMapping(source.skeleton.chains,target.skeleton.chains)
  const donorNames=new Set(source.layers.map(l=>l.name));assert.equal(donorNames.size,source.layers.length,'Duplicate donor layer name')
  assert.equal(source.layers.length,18)
  const extra=source.layers.filter(l=>allowed[tag].includes(l.name));assert.equal(extra.length,2)
  const extras=new Set(extra.map(l=>l.id)),layerMap={}
  for(const l of source.layers){
   if(extras.has(l.id))continue
   const t=target.layers.find(x=>x.name===l.name);assert.ok(t&&originalLayerNames[direction].has(l.name),'Unknown body layer '+l.name)
   assert.deepEqual({...l,id:t.id},t,'Body base layer differs '+l.name);layerMap[l.id]=t.id
  }
  assert.equal(Object.keys(layerMap).length,16)
  for(const l of extra){
   assert.ok(!target.layers.some(x=>x.id===l.id||x.name===l.name),'New field layer ID/name collision '+l.name)
   assert.ok(!l.attachment&&!l.vector&&!l.mask&&l.opacity===1&&l.visible&&l.blend==='normal','Only independent native raster tool/FX layers supported')
   assert.ok(blank(e.store.pixels(liveSrc,l.pixels)),'Extra field base layer must be transparent')
   assert.ok(source.frames.slice(0,first).every(f=>(f.overrides[l.id]?.opacity??1)===0),'Field layer not hidden in donor old frames')
   layerMap[l.id]=l.id
  }
  assert.deepEqual(source.skeleton.bindings.map(b=>({...b,layerId:mapped(layerMap,b.layerId)})),target.skeleton.bindings,'Rig layer bindings differ')
  const originalBody={...liveSrc,layers:liveSrc.layers.filter(l=>!extras.has(l.id))}
  const sharedNineLayers=renderChecks(originalBody,baseTarget,0,0,first,layerMap)
  const needed=new Set(extra.map(l=>l.pixels))
  for(const f of source.frames.slice(first)){
   assert.ok(noKeys(f,['duration','tag','event','overrides','bonePose','ikTargets','layerOrder','gameplay']),'Unsupported frame channel')
   assert.ok(!f.gameplay,'New gameplay metadata requires explicit transfer review')
   for(const o of Object.values(f.overrides)){assert.ok(noKeys(o,['pixels','x','y','opacity','visible']),'Unsupported cel channel');if(o.pixels)needed.add(o.pixels)}
  }
  for(const k of needed)copyBlob(donor,merged,k)
  const old=target.frames.length
  // Preserve every existing frame's metadata and order verbatim except for
  // explicit hidden overrides for the newly appended independent layers.
  target.layers.push(...clone(extra))
  for(const f of target.frames)for(const l of extra)f.overrides[l.id]={opacity:0}
  const mappedIds=new Set(Object.values(layerMap))
  const added=source.frames.slice(first).map(f=>{
   const g=mappedFrame(f,layerMap,chainMap)
   for(const l of target.layers)if(!mappedIds.has(l.id))g.overrides[l.id]={opacity:0}
   return g
  })
  target.frames.push(...added)
  target.clips.push({...clone(clip),order:clip.order.map(i=>i+shift)})
  appended.push({direction,tag,donorPid,donorId:source.id,donorHash:donor.hash,old,first,count,layerMap,chainMap,newLayers:extra.map(l=>({id:l.id,name:l.name})),sharedNineLayers,copiedBlobCount:needed.size})
 }
 const outputPid=importP(Buffer.from(JSON.stringify(merged))),after=project(outputPid)
 assert.deepEqual(after.style,before.style);assert.deepEqual(after.categories,before.categories);assert.deepEqual(Object.keys(after.assets),Object.keys(before.assets))
 let oldFrames=0,oldLayerRenders=0,newFrames=0,newLayerRenders=0,inactiveLayerChecks=0,oldFrameMetadataExact=0,unchangedAssets=0
 for(const [id,a]of Object.entries(before.assets)){
  const b=after.assets[id],d=directions.find(k=>group[k]===id),edits=appended.filter(p=>p.direction===d)
  if(!edits.length){assert.deepEqual(stripProject(a),stripProject(b));unchangedAssets++}
  if(!d)continue
  assert.deepEqual(b.references,a.references);assert.deepEqual(b.directionSet,a.directionSet);assert.deepEqual(b.skeleton,a.skeleton)
  assert.deepEqual(b.layers.slice(0,a.layers.length),a.layers)
  for(const clip of a.clips)assert.deepEqual(b.clips.find(c=>c.tag===clip.tag),clip)
  const newLayerIds=edits.flatMap(p=>p.newLayers.map(l=>l.id))
  for(let i=0;i<a.frames.length;i++){
   const f=clone(b.frames[i]);for(const lid of newLayerIds){assert.deepEqual(f.overrides[lid],{opacity:0});assert.ok(blank(e.store.render(b,i,lid)));delete f.overrides[lid];inactiveLayerChecks++}
   assert.deepEqual(f,a.frames[i],'Original frame state changed '+d+' '+i);oldFrameMetadataExact++
  }
  oldFrames+=a.frames.length;oldLayerRenders+=renderChecks(a,b,0,0,a.frames.length,identity(a))
  for(const p of edits){
   const src=get(p.donorPid,p.donorId);newFrames+=p.count;newLayerRenders+=renderChecks(src,b,p.first,p.old,p.count,p.layerMap)
   const expected=src.clips.find(c=>c.tag===p.tag);assert.deepEqual(b.clips.find(c=>c.tag===p.tag),{...expected,order:expected.order.map(i=>i+p.old-p.first)})
   const active=new Set(Object.values(p.layerMap))
   for(let i=p.old;i<p.old+p.count;i++)for(const l of b.layers)if(!active.has(l.id)){assert.deepEqual(b.frames[i].overrides[l.id],{opacity:0});assert.ok(blank(e.store.render(b,i,l.id)));inactiveLayerChecks++}
  }
 }
 assert.equal(oldFrames,base.proof.exportFrames);assert.equal(oldLayerRenders,base.proof.reopenedLayers)
 const available=Object.fromEntries([...Object.keys(base.proof.available),...Object.keys(allowed)].map(tag=>[tag,directions.filter(d=>after.assets[group[d]].clips.some(c=>c.tag===tag))]))
 const missing=Object.fromEntries(Object.entries(available).map(([tag,views])=>[tag,directions.filter(d=>!views.includes(d))]))
 for(const tag of Object.keys(base.proof.available))assert.deepEqual(available[tag],base.proof.available[tag])
 for(const tag of Object.keys(missing).filter(t=>missing[t].length&&available[t].length)){
  const r=e.call('character.export_direction_set',{projectId:outputPid,assetId:group.down,tags:[tag]});assert.equal(r.ok,false,'Partial directional export must refuse '+tag);assert.match(r.error.message,/Missing/)
 }
 const loco=call('character.export_direction_set',{projectId:outputPid,assetId:group.down,tags:['idle','walk','run'],columns:8})
 assert.equal(loco.metadata.frames.length,168)
 const views=scenePlayerViews(after.assets[group.down],id=>after.assets[id],'eight',true)
 for(const d of directions)assert.deepEqual(views[d].orders,baseViews[d].orders,'Incomplete field action must not change existing Scene player control '+d)
 // Validate actual public engine packs: exact atlas, clip metadata, order,
 // durations/events, anchors/pivots, every old and new frame, both formats.
 const packs={}
 for(const engine of ['godot','phaser'])packs[engine]=Buffer.from(call('export.engine',{projectId:outputPid,engine,ids:Object.values(group)}).data,'base64')
 const g=unzipSync(packs.godot),p=unzipSync(packs.phaser)
 assert.deepEqual(g['atlas.png'],p['atlas.png']);assert.deepEqual(g['animations.json'],p['animations.json'])
 const atlas=decode(Buffer.from(g['atlas.png'])),clips=JSON.parse(Buffer.from(g['animations.json']))
 let exportFrames=0
 for(const c of clips){
  const a=after.assets[c.assetId],clip=a.clips.find(x=>x.tag===c.tag);assert.ok(clip)
  assert.equal(c.direction,clip.direction);assert.equal(c.loop,clip.loop);assert.deepEqual(c.frames.map(f=>f.index),clip.order)
  for(const f of c.frames){
   assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index));assert.equal(f.ms,a.frames[f.index].duration);assert.equal(f.event??null,a.frames[f.index].event??null)
   assert.deepEqual(f.anchor,a.anchor);assert.deepEqual(f.pivot,a.pivot);exportFrames++
  }
 }
 assert.equal(exportFrames,oldFrames+newFrames)
 const portable=Buffer.from(call('project.export_file',{projectId:outputPid}).data,'base64'),reopened=importP(portable),final=project(reopened)
 let reopenedLayers=0
 for(const [id,a]of Object.entries(after.assets)){
  const b=final.assets[id];assert.deepEqual(stripProject(a),stripProject(b));if(Object.values(group).includes(id))reopenedLayers+=renderChecks(a,b,0,0,a.frames.length,identity(a))
 }
 for(const x of [base,...donors]){assert.equal(sha(fs.readFileSync(x.filepath)),x.hash,'Source file modified');assert.equal(sha(fs.readFileSync(x.proofpath)),x.proofHash,'Source proof modified')}
 const report={sourceHash:base.hash,projectHash:sha(portable),group,oldFrames,oldLayerRenders,oldFrameMetadataExact,newFrames,newLayerRenders,reopenedLayers,inactiveLayerChecks,unchangedAssets,assets:Object.keys(after.assets).length,styleExact:true,sourceFilesExact:true,referencesExact:true,rigExact:true,portableExact:true,engineAtlasAndMetadataExact:true,exportFrames,exportClips:clips.length,sceneExistingControlsExact:true,sceneFieldRuntime:false,available,missing,donors:appended.map(({donorPid,...v})=>v),scope:'Reviewed same-actor editable Dig/Water native layers/frames only; partial direction exports rejected. No arbitrary retarget or scene gameplay changes.'}
 for(const[name,bytes]of[['field-actions.spriteforge',portable],['proof.json',Buffer.from(JSON.stringify(report,null,2)+'\n')],['godot.zip',packs.godot],['phaser.zip',packs.phaser],['locomotion-directional.zip',Buffer.from(loco.data,'base64')]])fs.writeFileSync(join(out,name),bytes,{flag:'wx'})
 console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
