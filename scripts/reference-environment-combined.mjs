// Source-only integration proof, not a generic project-merge API.
// Original context and actor project untouched; animation is never flattened.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {selectProjectAssets} from '../core/project-selection.js'
import {exportProjectFile} from '../core/project-file.js'
import {bounds,decode,png,resize} from '../core/raster.js'
const [contextFile='sample/pro-reference-environment-fit/environment-context.spriteforge',actorFile='sample/compact-native-locomotion/proof/compact-locomotion-editable.spriteforge',grassModule='sample/native-grass-wind-pro/grass.mjs',out='sample/pro-reference-environment-combined']=process.argv.slice(2)
const {authorGrass,forms}=await import(pathToFileURL(resolve(grassModule)))
mkdirSync(out,{recursive:true})
const sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const ctxBytes=readFileSync(contextFile),actorBytes=readFileSync(actorFile),grassBytes=readFileSync(grassModule)
const e=new Engine(':memory:'),app=studio({database:':memory:'})
const call=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r.result}
const sourceProject=bytes=>call('project.import_file',{data:bytes.toString('base64')}).id
const get=p=>e.store.load(p).p
const metadata=({projectId,...asset})=>asset
function clipOrder(a,tag){const clip=a.clips.find(c=>c.tag.toLowerCase()===tag);assert.ok(clip);return clip.order??a.frames.flatMap((f,i)=>f.tag.toLowerCase()===tag?[i]:[])}
function collect(img,set){for(let i=0;i<img.data.length;i+=4)if(img.data[i+3])set.add('#'+img.data.subarray(i,i+3).toString('hex'));return set}
try{
 const contextId=sourceProject(ctxBytes),actorId=sourceProject(actorBytes),context=get(contextId),actor=get(actorId)
 const style=structuredClone(context.style),originalContext=structuredClone(context.assets)
 const sceneSource=Object.values(context.assets).find(a=>a.name==='Reference environment · all-seven')
 assert.ok(sceneSource?.sceneStage)
 const views={}
 for(const [direction,n] of Object.entries({down:'Front',left:'Left',right:'Right',up:'Back'})){
  const hit=Object.values(actor.assets).find(a=>a.name==='Compact gardener locomotion · '+n)
  assert.ok(hit?.directionSet&&hit.frames.length===15&&hit.layers.length===16)
  assert.deepEqual(hit.anchor,[.5,29/32]);views[direction]=hit.id
 }
 assert.deepEqual(actor.assets[views.down].directionSet.members,views)
 // Existing editable_asset export only accepts static standalone raster.
 const unsupported=e.call('editable_asset.export',{projectId:actorId,assetId:views.down})
 assert.equal(unsupported.ok,false);assert.match(unsupported.error.message,/standalone static raster/)
 const actorSelection=selectProjectAssets(actor,Object.values(views),e.store)
 // Reuse the real grass recipe via public SDK, isolated project and exact
 // palette roles from the original map; no global recoloring.
 const grassProject=(await app.call('project.create',{name:'Combined proof · Willow grass'})).result.id
 const grassGo=async(t,args={})=>(await app.call(t,{projectId:grassProject,...args})).result
 await grassGo('style.update',{patch:{palette:style.palette,locked:true,pixelScale:1,tileSize:32,worldScale:32,perspective:style.perspective,lighting:style.lighting,shadow:style.shadow}})
 const colors={base:'#28483D',leaf:'#58804D',light:'#79A15A',midtone:'#3E6548'}
 const grass=await authorGrass(grassGo,{palette:style.palette,colors})
 const grassIds=grass.assets.map(a=>a.id),portableGrass=await grassGo('project.export_file',{assetIds:grassIds})
 const gp=sourceProject(data(portableGrass)),grassSelection=selectProjectAssets(get(gp),grassIds,e.store)
 // Destination is a new, explicitly selected source-only portable union.
 // Preserve source IDs and complete dependency closure; validate through public importer.
 const target=structuredClone(context),origins=new Map(Object.entries(context.assets).map(([id,a])=>[id,{a,pid:contextId}]))
 for(const [selection,pid] of [[actorSelection,actorId],[grassSelection,gp]])for(const [id,a] of Object.entries(selection.copy.assets)){
  assert.ok(!origins.has(id),'Conflicting asset ID in source proof: '+id)
  assert.ok(!a.sceneStage&&!a.styleFamily,'Only reviewed actor/grass inputs may be added')
  target.assets[id]={...structuredClone(a),projectId:target.id};origins.set(id,{a,pid})
 }
 target.categories=[...new Set([...target.categories,...actorSelection.copy.categories,...grassSelection.copy.categories])]
 target.name='Willow combined reference, native actor and grass'
 const union=exportProjectFile(target,e.store.db)
 const projectId=sourceProject(data(union)),p0=get(projectId)
 let exactComposite=0,exactLayer=0
 for(const [id,{a,pid}] of origins){
  const b=p0.assets[id];assert.deepEqual(metadata(b),metadata(a))
  for(let f=0;f<a.frames.length;f++){
   assert.deepEqual(e.store.render(b,f).data,e.store.render(a,f).data);exactComposite++
   for(const l of a.layers){
    assert.deepEqual(e.store.render(b,f,l.id).data,e.store.render(a,f,l.id).data);exactLayer++
   }
  }
  assert.deepEqual(get(pid).assets[id],a)
 }
 const go=(t,args={})=>call(t,{projectId,...args})
 const scene=structuredClone(sceneSource.sceneStage),beforeScene=structuredClone(scene)
 const oldCharacterIds=scene.props.filter(s=>context.assets[s.assetId].category==='Characters'||['Existing native human','AI compact reference human'].includes(context.assets[s.assetId].name)).map(s=>s.assetId)
 assert.equal(oldCharacterIds.length,2)
 scene.props=scene.props.filter(s=>!oldCharacterIds.includes(s.assetId))
 // User-controlled native player: rest/4-way walk. Optional run is enabled
 // only by caller on integrated cardinal-run implementation, never silently.
 scene.spawn=[6,5];scene.player={assetId:views.down,anchorMode:'authored',walkSpeed:20,...(process.env.SF_COMBINED_RUN==='1'?{runSpeed:48}:{})}
 const base=decode(data(go('scene.stage.preview',{scene}))),terrain=e.store.render(p0.assets[scene.mapId])
 const spots=[[0,25,20,40],[1,203,29,330],[0,261,23,580],[2,22,259,130],[0,72,265,390],[1,134,282,690],[0,191,273,150],[2,270,291,520],[0,257,305,860],[1,167,291,1040]]
 const grassProps=spots.map(([n,x,y,phaseMs])=>({assetId:grassIds[n],x,y,anchor:forms[n].anchor,animation:{tag:'breeze',phaseMs}}))
 // Every occupied native grass pixel must lie over green ground and not overlap
 // any already visible prop or player. Check all authored animation poses.
 let grassPixelChecks=0
 for(const [i,prop] of grassProps.entries()){
  const n=spots[i][0]
  for(const image of grass.rasters[n])for(let y=0;y<image.h;y++)for(let x=0;x<image.w;x++){
   const j=(y*image.w+x)*4;if(!image.data[j+3])continue
   const tx=prop.x-prop.anchor[0]+x,ty=prop.y-prop.anchor[1]+y
   assert.ok(tx>=0&&ty>=0&&tx<terrain.w&&ty<terrain.h,'Grass clipping')
   const k=(ty*terrain.w+tx)*4, t=terrain.data
   assert.ok(t[k+1]>t[k]&&t[k+1]>t[k+2],'Grass intersects non-green terrain '+i+': '+tx+','+ty)
   assert.equal(base.data.readUInt32BE(k),t.readUInt32BE(k),'Grass intersects existing object/player '+i+': '+tx+','+ty)
   grassPixelChecks++
  }
 }
 scene.props.push(...grassProps)
 const preview=go('scene.stage.preview',{scene}),render=decode(data(preview))
 assert.deepEqual([render.w,render.h],[384,320])
 const {assetId:sceneId}=go('scene.stage.save',{scene,name:'Willow combined · reference shapes, compact player and wind grass'})
 assert.deepEqual(e.store.render(get(projectId).assets[sceneId]).data,render.data)
 writeFileSync(join(out,'combined-native.png'),png(render))
 writeFileSync(join(out,'combined-2x.png'),png(resize(render,render.w*2,render.h*2)))
 // Actual payload export verifies the same native raster and frame timing.
 const g=unzipSync(data(go('scene.stage.export',{assetId:sceneId,target:'godot'}))),ph=unzipSync(data(go('scene.stage.export',{assetId:sceneId,target:'phaser'})))
 const meta=JSON.parse(Buffer.from(g['scene.json']))
 assert.deepEqual(Buffer.from(g['scene.json']),Buffer.from(ph['assets/scene.json']))
 assert.deepEqual(Buffer.from(g['preview.png']),png(render))
 assert.deepEqual(Buffer.from(g['terrain.png']),png(terrain))
 assert.equal(meta.player.walkSpeed,20);assert.deepEqual(meta.player.anchor,[16,29])
 assert.equal(meta.props.length,scene.props.length)
 let exactStatic=0,exactAnimatedOccurrences=0,exactPlayerOccurrences=0
 const matchPNG=(desc,image)=>{const raw=Buffer.from(g[desc.image]);if(desc.sha256)assert.equal(sha(raw),desc.sha256);assert.deepEqual(raw,Buffer.from(ph['assets/'+desc.image]));assert.deepEqual(decode(raw).data,image.data)}
 for(const [i,spec] of scene.props.entries()){
  const a=get(projectId).assets[spec.assetId],p=meta.props[i]
  if(p.animation){
   assert.equal(p.animation.phaseMs,spec.animation.phaseMs);assert.equal(p.animation.frames.length,8)
   for(const [f,d] of p.animation.frames.entries()){assert.equal(d.duration,a.frames[f].duration);matchPNG(d,e.store.render(a,f));exactAnimatedOccurrences++}
  }else{matchPNG(p,e.store.render(a,0));exactStatic++}
 }
 for(const [dir,v] of Object.entries(meta.player.views)){
  const a=get(projectId).assets[views[dir]],w=clipOrder(a,'walk')
  assert.equal(v.walk.length,w.length)
  for(const [i,d] of v.walk.entries()){const f=w[i];assert.equal(d.duration,a.frames[f].duration);matchPNG(d,e.store.render(a,f));exactPlayerOccurrences++}
  // Idle descriptor may be a distinct metadata shape: verify PNG through the
  // actual manifest and actor's authored idle frame independently.
  for(const [key,clip] of Object.entries(v))if(key==='idle'&&Array.isArray(clip)){
   const authored=clipOrder(a,'idle');assert.equal(clip.length,authored.length)
   for(const [i,d] of clip.entries()){const f=authored[i];assert.equal(d.duration,a.frames[f].duration);matchPNG(d,e.store.render(a,f));exactPlayerOccurrences++}
  }
  if(v.run){const c=clipOrder(a,'run');assert.equal(v.run.length,c.length);for(const [i,d] of v.run.entries()){const f=c[i];assert.equal(d.duration,a.frames[f].duration);matchPNG(d,e.store.render(a,f));exactPlayerOccurrences++}}
 }
 const groups={terrain:collect(terrain,new Set()),reference:new Set(),nativeOther:new Set(),actor:new Set(),grass:new Set(),composite:collect(render,new Set())}
 for(const spec of scene.props){const a=get(projectId).assets[spec.assetId],group=grassIds.includes(a.id)?groups.grass:a.name.startsWith('Reference ')?groups.reference:groups.nativeOther
  for(let i=0;i<a.frames.length;i++)collect(e.store.render(a,i),group)}
 for(const id of Object.values(views)){const a=get(projectId).assets[id];for(let i=0;i<a.frames.length;i++)collect(e.store.render(a,i),groups.actor)}
 const combined=new Set(Object.entries(groups).filter(([key])=>key!=='composite').flatMap(([,s])=>[...s]))
 const styleInks=new Set(style.palette.map(c=>c.toLowerCase()))
 const paletteReport=Object.fromEntries(Object.entries({...groups,combined}).map(([k,s])=>[k,{visibleUniqueRGB:s.size,outsideOriginalStyle:[...s].filter(c=>!styleInks.has(c)).length}]))
 const archive=go('project.export_file',{assetIds:[sceneId]}),portable=data(archive)
 writeFileSync(join(out,'combined.spriteforge'),portable)
 const reopened=sourceProject(portable)
 assert.deepEqual(e.store.render(get(reopened).assets[sceneId]).data,render.data)
 assert.deepEqual(get(reopened).style,style)
 let portableFrames=0
 for(const a of Object.values(get(reopened).assets)){const b=get(projectId).assets[a.id];for(let f=0;f<a.frames.length;f++){assert.deepEqual(e.store.render(a,f).data,e.store.render(b,f).data);portableFrames++}}
 assert.deepEqual(get(projectId).style,style);assert.deepEqual(get(projectId).assets[sceneSource.id].sceneStage,beforeScene)
 for(const [id,a] of Object.entries(originalContext))assert.deepEqual(metadata(get(projectId).assets[id]),metadata(a))
 assert.equal(sha(ctxBytes),sha(readFileSync(contextFile)));assert.equal(sha(actorBytes),sha(readFileSync(actorFile)));assert.equal(sha(grassBytes),sha(readFileSync(grassModule)))
 const report={scope:'Source-only actual scene union and engine payload. No arbitrary project merge API; no native style matching claim or live playback.',sceneId,inputs:{context:sha(ctxBytes),actor:sha(actorBytes),grassRecipe:sha(grassBytes)},actor:{views,dependencyCount:actorSelection.selection.retainedCount,editableAssetRejected:unsupported.error.message,walkSpeed:20,runSpeed:scene.player.runSpeed??null},originalSourceAssetsUnchanged:true,originalSceneUnchanged:true,styleUnchanged:true,sourceCompositeExact:exactComposite,sourceLayerExact:exactLayer,portableFrames,exactStatic,exactAnimatedOccurrences,exactPlayerOccurrences,grassPixelChecks,grass:grassProps,grassFrames:grass.reports,paletteReport,renderSha256:sha(png(render)),native:[render.w,render.h],scene}
 writeFileSync(join(out,'combined-proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report,null,2))
}finally{app.close();e.store.db.close()}
