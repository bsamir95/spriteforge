// Fixture-only merger of native action masters from the same authored actor.
// Does not create a new application API or claim cross-rig retargeting.
// node .../append-native-action.mjs OUT [--donor PORTABLE PROOF]...
// Default: seven reviewed full pickup/carry directions (straight back excluded).
// All inputs are immutable. The editable output is a separate portable file.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {frameGameMetadata} from '../../../core/game-metadata.js'
import {scenePlayerViews} from '../../../public/scene-player-clips.js'
import {decode,region} from '../../../core/raster.js'
import {unzipSync} from 'fflate'
const here=new URL('../',import.meta.url)
const defaultInput=(name,proof)=>[new URL(name+'.spriteforge',here),new URL(proof+'.json',here)]
const [outArg,...args]=process.argv.slice(2);assert.ok(outArg,'Supply an output directory')
const out=resolve(outArg); const outputFiles=['directional-actions.spriteforge','proof.json','godot.zip','phaser.zip','locomotion-directional.zip']
const donorPaths=[]
for(let i=0;i<args.length;i+=3){assert.equal(args[i],'--donor');assert.ok(args[i+1]&&args[i+2]);donorPaths.push([resolve(args[i+1]),resolve(args[i+2])])}
if(!donorPaths.length)donorPaths.push(defaultInput('pickup/carry/carry','pickup/carry/proof'),defaultInput('pickup-side/carry/carry','pickup-side/carry/proof'),defaultInput('pickup-left/carry/carry','pickup-left/carry/proof'),defaultInput('pickup-diagonal-left/carry/carry','pickup-diagonal-left/carry/proof'),defaultInput('pickup-diagonal-right/carry/carry','pickup-diagonal-right/carry/proof'),defaultInput('pickup-diagonal-back-left/carry/carry','pickup-diagonal-back-left/carry/proof'),defaultInput('pickup-diagonal-back-right/carry/carry','pickup-diagonal-back-right/carry/proof'))
const sha=b=>createHash('sha256').update(b).digest('hex'),clone=structuredClone
const readChecked=([filepath,proofpath])=>{
 const raw=fs.readFileSync(filepath),proof=JSON.parse(fs.readFileSync(proofpath)),hash=sha(raw)
 assert.equal(hash,proof.projectHash,'Portable differs from its reviewed proof: '+filepath)
 const archive=JSON.parse(raw);assert.equal(archive.format,'spriteforge-project');assert.equal(archive.version,1)
 return {filepath,proofpath,raw,proof,hash,archive}
}
const run=readChecked(defaultInput('run/run','run/run-art-proof')),donors=donorPaths.map(readChecked),group=run.proof.group
const directions=Object.keys(group);assert.equal(directions.length,8);assert.equal(new Set(Object.values(group)).size,8)
const all=[run,...donors]
fs.mkdirSync(out,{recursive:true})
for(const name of outputFiles)assert.ok(!fs.existsSync(join(out,name)),'Refusing to replace existing output '+name)
const e=new Engine(':memory:')
const call=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result}
const importP=raw=>call('project.import_file',{data:raw.toString('base64')}).id
const get=(pid,id)=>e.store.load(pid).p.assets[id]
const renderChecks=(a,b,from,to,count,map)=>{let layers=0
 for(let i=0;i<count;i++){
  assert.deepEqual(e.store.render(a,from+i),e.store.render(b,to+i),a.name+' composite '+(from+i))
  assert.deepEqual(frameGameMetadata(a,from+i),frameGameMetadata(b,to+i),a.name+' game metadata '+(from+i))
  const {tag,duration,event}=a.frames[from+i],f=b.frames[to+i]
  assert.equal(f.tag,tag);assert.equal(f.duration,duration);assert.equal(f.event??null,event??null)
  for(const l of a.layers){
   assert.deepEqual(e.store.render(a,from+i,l.id),e.store.render(b,to+i,map[l.id]),a.name+' layer '+l.name+' frame '+(from+i));layers++
  }
 }
 return layers
}
const layerIdMap=a=>Object.fromEntries(a.layers.map(l=>[l.id,l.id]))
function mapKey(map,id){assert.ok(map[id],'Unmapped action layer: '+id);return map[id]}
function mapFrame(f,map){const r=clone(f);r.overrides=Object.fromEntries(Object.entries(r.overrides).map(([id,o])=>[mapKey(map,id),o]));if(r.layerOrder)r.layerOrder=r.layerOrder.map(id=>mapKey(map,id));return r}
const noKeys=(o,allowed)=>Object.keys(o).every(k=>allowed.includes(k))
const stripProject=({projectId,...a})=>a
const allowedTags=['floor-pickup','floor-putdown','carry-idle','carry-walk']
const locomotion=['idle','walk','run']
try{
 const basePid=importP(run.raw),merged=clone(run.archive),appended={}
 const baseProject=e.store.load(basePid).p
 const baseViews=scenePlayerViews(get(basePid,group.down),id=>baseProject.assets[id],'eight',true)
 assert.equal(Object.keys(baseViews).length,8)
 for(const donor of donors){
  const donorPid=importP(donor.raw),source=donor.archive.project.assets[donor.proof.assetId]
  assert.ok(source?.skeleton,'Missing authored donor rig')
  const direction=source.clips[0].direction
  assert.ok(directions.includes(direction)&&!appended[direction],'Require one complete donor per known direction')
  assert.ok(source.clips.every(c=>c.direction===direction),'Mixed-facing donor')
  const target=merged.project.assets[group[direction]],liveSrc=get(donorPid,source.id),liveTarget=get(basePid,target.id)
  assert.deepEqual(donor.archive.project.style,merged.project.style,'Project Style Profile differs')
  for(const k of ['width','height','pivot','anchor','styleId','styleVersion','perspective','pixelScale','worldScale','tileSize','gameSockets','rigs','poseLibrary'])assert.deepEqual(source[k],target[k],k+' differs')
  assert.deepEqual(source.skeleton.bones,target.skeleton.bones,'Rig geometry differs')
  assert.equal(source.skeleton.mirrorX,target.skeleton.mirrorX)
  assert.deepEqual(target.skeleton.chains,[],'Expected unmodified Run rig; do not merge conflicting chains')
  assert.equal(source.layers.length,target.layers.length+1,'Only the reviewed independent crate layer is supported')
  const names=new Set(source.layers.map(l=>l.name));assert.equal(names.size,source.layers.length)
  const layerMap={},oldLayerMap={}
  const donorCrate=source.layers.find(l=>l.name==='Wooden floor crate')
  assert.ok(donorCrate&&!target.layers.some(l=>l.name===donorCrate.name))
  for(const t of target.layers){
   const s=source.layers.find(l=>l.name===t.name);assert.ok(s,'Missing role '+t.name)
   // Every base property (pixels, mask, pivot/attachment, visibility etc.)
   // must match, except ID. No inference about arbitrary artwork.
   assert.deepEqual({...s,id:t.id},t,'Base layer differs: '+t.name)
   layerMap[s.id]=t.id;oldLayerMap[t.id]=t.id
  }
  assert.ok(!target.layers.some(l=>l.id===donorCrate.id),'Crate layer ID collision')
  assert.ok(!donorCrate.attachment&&!donorCrate.vector,'Expected independent raster crate')
  layerMap[donorCrate.id]=donorCrate.id
  assert.deepEqual(source.skeleton.bindings.map(b=>({...b,layerId:mapKey(layerMap,b.layerId)})),target.skeleton.bindings,'Rig bindings differ')
  const old=target.frames.length,firstAction=source.frames.findIndex(f=>allowedTags.includes(f.tag))
  assert.equal(firstAction,9,'Donor must derive from verified original nine Idle+Walk frames')
  assert.ok(source.frames.slice(firstAction).every(f=>allowedTags.includes(f.tag)),'Unexpected action frame')
  const newCount=source.frames.length-firstAction
  const actionClips=source.clips.filter(c=>allowedTags.includes(c.tag))
  assert.ok(actionClips.length>=2&&newCount>0&&newCount+old<=240)
  const orders=actionClips.flatMap(c=>{assert.equal(c.loop,c.tag.startsWith('carry-'));assert.ok(c.order?.length);assert.ok(c.order.every(i=>source.frames[i]?.tag===c.tag));return c.order})
  assert.deepEqual([...orders].sort((a,b)=>a-b),Array.from({length:newCount},(_,i)=>firstAction+i),'Incomplete or repeated action frames')
  assert.ok(actionClips.every(c=>!target.clips.some(t=>t.tag===c.tag)),'Action tag already present')
  // The donor has an extra layer; compare its base without the independent,
  // invisible crate to avoid falsely reporting a missing layer in Run.
  const {layers:srcLayers,...srcBody}=liveSrc;const baseDonor={...srcBody,layers:srcLayers.filter(l=>l.id!==donorCrate.id)}
  const baseDonorLayers=renderChecks(baseDonor,liveTarget,0,0,firstAction,layerMap)
  // This fixture is intentionally conservative: only known native frame
  // channels/overrides. Unknown dependencies must be explicitly reviewed.
  const allowedFrame=['duration','tag','event','overrides','bonePose','ikTargets','layerOrder','gameplay']
  const allowedOverride=['pixels','x','y','opacity','visible']
  const needed=new Set([donorCrate.pixels,donorCrate.mask].filter(Boolean))
  for(const f of source.frames.slice(firstAction)){
   assert.ok(noKeys(f,allowedFrame),'Unsupported action frame channel')
   assert.ok(!f.gameplay,'New game metadata needs an explicit transfer review')
   for(const o of Object.values(f.overrides)){assert.ok(noKeys(o,allowedOverride),'Unsupported cel channel');if(o.pixels)needed.add(o.pixels)}
  }
  for(const key of needed){
   const value=donor.archive.blobs[key];assert.ok(value,'Missing donor pixel blob')
   assert.equal(sha(Buffer.from(value,'base64')),key,'Corrupt donor pixel blob')
   if(merged.blobs[key])assert.equal(merged.blobs[key],value,'Blob collision')
   merged.blobs[key]=value
  }
  target.layers.push(clone(donorCrate));for(const f of target.frames)f.overrides[donorCrate.id]={opacity:0}
  target.skeleton.chains=clone(source.skeleton.chains)
  const shift=old-firstAction
  target.frames.push(...source.frames.slice(firstAction).map(f=>mapFrame(f,layerMap)))
  target.clips.push(...actionClips.map(c=>({...clone(c),order:c.order.map(i=>i+shift)})))
  appended[direction]={donorPid,donorId:source.id,donorHash:donor.hash,sourceReferences:source.references,oldLayerMap,layerMap,old,firstAction,newCount,baseDonorLayers,actionClips:actionClips.map(c=>c.tag),copiedBlobCount:needed.size}
 }
 // Import using the same validated public portable entry point as the UI.
 const newPid=importP(Buffer.from(JSON.stringify(merged))),newProject=e.store.load(newPid).p
 assert.deepEqual(newProject.style,baseProject.style)
 assert.deepEqual(newProject.categories,baseProject.categories)
 assert.deepEqual(Object.keys(newProject.assets),Object.keys(baseProject.assets))
 let oldFrames=0,oldLayerRenders=0,newFrames=0,newLayerRenders=0,unchangedAssets=0
 for(const [id,a] of Object.entries(baseProject.assets)){
  const b=newProject.assets[id],direction=directions.find(d=>group[d]===id)
  if(!direction||!appended[direction]){assert.deepEqual(stripProject(a),stripProject(b));unchangedAssets++}
  if(!direction)continue
  assert.deepEqual(a.references,b.references);assert.deepEqual(a.directionSet,b.directionSet)
  for(const clip of a.clips)assert.deepEqual(b.clips.find(c=>c.tag===clip.tag),clip)
  oldFrames+=a.frames.length
  oldLayerRenders+=renderChecks(a,b,0,0,a.frames.length,layerIdMap(a))
  const p=appended[direction];if(!p)continue
  assert.deepEqual(a.skeleton.bones,b.skeleton.bones)
  const d=get(p.donorPid,p.donorId)
  newFrames+=p.newCount;newLayerRenders+=renderChecks(d,b,p.firstAction,p.old,p.newCount,p.layerMap)
  for(const tag of p.actionClips){
   const expected=d.clips.find(c=>c.tag===tag)
   assert.deepEqual(b.clips.find(c=>c.tag===tag),{...expected,order:expected.order.map(i=>i+p.old-p.firstAction)})
  }
 }
 assert.equal(oldFrames,168);assert.equal(oldLayerRenders,2688)
 const available=Object.fromEntries(allowedTags.map(tag=>[tag,directions.filter(d=>newProject.assets[group[d]].clips.some(c=>c.tag===tag))]))
 const missing=Object.fromEntries(allowedTags.map(tag=>[tag,directions.filter(d=>!available[tag].includes(d))]))
 for(const tag of allowedTags.filter(t=>missing[t].length&&available[t].length)){
  const result=e.call('character.export_direction_set',{projectId:newPid,assetId:group.down,tags:[tag]})
  assert.equal(result.ok,false,'Partial direction export must refuse')
  assert.match(result.error.message,/Missing/)
 }
 const locomotionZip=call('character.export_direction_set',{projectId:newPid,assetId:group.down,tags:locomotion,columns:8})
 assert.equal(locomotionZip.metadata.frames.length,168)
 const sceneViews=scenePlayerViews(newProject.assets[group.down],id=>newProject.assets[id],'eight',true)
 for(const d of directions)assert.deepEqual(sceneViews[d].orders,baseViews[d].orders,'Existing Run scene contract changed')
 const packs={}
 for(const engine of ['godot','phaser'])packs[engine]=Buffer.from(call('export.engine',{projectId:newPid,engine,ids:Object.values(group)}).data,'base64')
 const g=unzipSync(packs.godot),p=unzipSync(packs.phaser)
 assert.deepEqual(g['atlas.png'],p['atlas.png']);assert.deepEqual(g['animations.json'],p['animations.json'])
 const atlas=decode(Buffer.from(g['atlas.png'])),clips=JSON.parse(Buffer.from(g['animations.json']))
 let exportFrames=0
 for(const c of clips){const a=newProject.assets[c.assetId];assert.ok(a);const clip=a.clips.find(x=>x.tag===c.tag);assert.ok(clip)
  assert.equal(c.direction,clip.direction);assert.equal(c.loop,clip.loop);assert.deepEqual(c.frames.map(f=>f.index),clip.order)
  for(const f of c.frames){assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index));assert.equal(f.ms,a.frames[f.index].duration);assert.equal(f.event??null,a.frames[f.index].event??null);assert.deepEqual(f.anchor,a.anchor);assert.deepEqual(f.pivot,a.pivot);exportFrames++}
 }
 assert.equal(exportFrames,oldFrames+newFrames)
 const portable=Buffer.from(call('project.export_file',{projectId:newPid}).data,'base64'),reopened=importP(portable)
 const reProject=e.store.load(reopened).p
 let reopenedLayers=0
 for(const [id,a] of Object.entries(newProject.assets)){
  const b=reProject.assets[id];assert.deepEqual(stripProject(a),stripProject(b))
  if(Object.values(group).includes(id))reopenedLayers+=renderChecks(a,b,0,0,a.frames.length,layerIdMap(a))
 }
 for(const x of all)assert.equal(sha(fs.readFileSync(x.filepath)),x.hash,'Source file changed')
 const report={sourceHash:run.hash,projectHash:sha(portable),group,oldFrames,oldLayerRenders,newFrames,newLayerRenders,reopenedLayers,unchangedAssets,assets: Object.keys(newProject.assets).length,styleExact:true,sourceFilesExact:true,referencesExact:true,portableExact:true,engineAtlasAndMetadataExact:true,exportFrames,exportClips:clips.length,sceneLocomotionExact:true,scenePickupCarryRuntime:false,available,missing,donors:Object.fromEntries(Object.entries(appended).map(([d,{donorPid,oldLayerMap,...v}])=>[d,v])),scope:'Verified native same-actor fixture integration, not cross-rig retarget or complete gameplay pickup/carry; partial action directions are explicitly unavailable.'}
 for(const [name,bytes] of [['directional-actions.spriteforge',portable],['proof.json',Buffer.from(JSON.stringify(report,null,2)+'\n')],['godot.zip',packs.godot],['phaser.zip',packs.phaser],['locomotion-directional.zip',Buffer.from(locomotionZip.data,'base64')]])fs.writeFileSync(join(out,name),bytes,{flag:'wx'})
 console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
