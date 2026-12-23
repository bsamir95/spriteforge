// Independent copy of the verified gameplay-scale native scene.
// Replacement art is explicit native archives, never scaled. Optional world
// accents paint only previously transparent pixels of a duplicate path layer.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {decode,png,bitmap,blit,bounds} from '../../../core/raster.js'
const source=resolve(process.argv[2]??'/tmp/pilot19-gameplay-scene-final/gameplay-scale-village.spriteforge')
const specPath=resolve(process.argv[3]??'sample/asset-production-pro/pilot20-style/scene-replacements.json'),out=resolve(process.argv[4]??'output/pilot20-style')
const previewOnly=process.argv.includes('--preview-only')
const spec=JSON.parse(await readFile(specPath,'utf8')),specDir=dirname(specPath)
const inputPath=p=>resolve(specDir,p)
const proof19=JSON.parse(await readFile('sample/asset-production-pro/pilot19-gameplay-scale/proof.json','utf8'))
const app=studio({database:':memory:'}),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const sourceBytes=await readFile(source),sourceHash=sha(sourceBytes)
await mkdir(out,{recursive:true})
try{
 const projectId=(await app.call('project.import_file',{data:sourceBytes.toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const assets=(await go('workspace.inspect')).assets,old=assets.find(a=>a.name==='Pilot19 gameplay-scale market stop')
 assert.ok(old,'Original verified Pilot19 scene missing')
 const s=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage,original=await go('scene.stage.preview',{assetId:old.id})
 assert.equal(sha(bytes(original.data)),proof19.nativeSceneSha256,'Original recovered scene identity mismatch')
 const originalZip=unzipSync(bytes((await go('scene.stage.export',{assetId:old.id,target:'godot'})).data))
 const originalRaster=decode(bytes(original.data)),originalPath=decode(Buffer.from(originalZip['path-overlay.png']))
 const affected=new Uint8Array(originalRaster.w*originalRaster.h)
 const mark=(x,y)=>{if(x>=0&&y>=0&&x<originalRaster.w&&y<originalRaster.h)affected[y*originalRaster.w+x]=1}
 const previousArt=new Map(),replacementById=new Map(),replacementProof=[]
 for(const entry of spec.replacements??[]){
   const matches=assets.filter(a=>a.name===entry.oldName&&s.props.some(p=>p.assetId===a.id))
   assert.equal(matches.length,1,entry.oldName+' must identify one actual placed source asset')
   const existing=(await go('asset.inspect',{assetId:matches[0].id})).asset
   const visibleBefore=(await go('render.preview',{assetId:existing.id})).data,oldArt=decode(bytes(visibleBefore))
   previousArt.set(existing.id,visibleBefore)
   const data=(await readFile(inputPath(entry.archive))).toString('base64'),p=await run('editable_asset.preview',{data})
   const restored=await go('editable_asset.restore',{data,expectedVersion:p.version,fingerprint:p.result.fingerprint})
   const id=restored.assetId,render=await go('render.preview',{assetId:id}),newArt=decode(bytes(render.data))
   assert.equal(render.data,p.result.data)
   if(entry.expectedPng)assert.deepEqual(newArt.data,decode(await readFile(inputPath(entry.expectedPng))).data)
   let variant=(await go('asset.inspect',{assetId:id})).asset
   assert.deepEqual([variant.width,variant.height,variant.anchor,variant.pivot,variant.collision],[existing.width,existing.height,existing.anchor,existing.pivot,existing.collision],entry.oldName+' native geometry, pivot or collision changed')
   await go('asset.update',{assetId:id,patch:{pixelScale:1,worldScale:32,tileSize:32,perspective:'Three-quarter'}})
   variant=(await go('asset.inspect',{assetId:id})).asset
   assert.equal((await go('render.preview',{assetId:id})).data,render.data)
   let changed=0,alphaChanged=0
   for(let i=0;i<oldArt.data.length;i+=4){
     if(oldArt.data.readUInt32BE(i)!==newArt.data.readUInt32BE(i))changed++
     if(oldArt.data[i+3]!==newArt.data[i+3])alphaChanged++
   }
   assert.ok(changed>0,entry.oldName+' replacement identical')
   if(entry.alphaPreserved!==false)assert.equal(alphaChanged,0,entry.oldName+' alpha changed')
   const placements=s.props.filter(p=>p.assetId===existing.id)
   for(const p of placements){
     if(existing.buildingConstruction){
       // Native constructor placement must be newly canonical, not stale
       // manually edited extended geometry. Exact original placement required.
       const fresh=(await go('building_constructor.placement',{assetId:id,x:p.x,y:p.y})).prop
       assert.deepEqual({...fresh,assetId:p.assetId},p,entry.oldName+' canonical collision changed')
     }
     const [ax,ay]=p.anchor??[existing.width/2,existing.height]
     for(let y=0;y<existing.height;y++)for(let x=0;x<existing.width;x++)mark(p.x-Math.floor(ax)+x,p.y-ay+y)
   }
   replacementById.set(existing.id,id)
   replacementProof.push({name:entry.oldName,newName:variant.name,native:[variant.width,variant.height],anchor:variant.anchor,placements:placements.length,changed,alphaChanged,oldSha:sha(oldArt.data),newSha:sha(newArt.data),nativeLayers:variant.layers.length,canonicalBuilding:Boolean(existing.buildingConstruction)})
 }
 let pathOverlay=s.pathOverlay,groundProof=null
 if(spec.groundRuns){
   const plan=JSON.parse(await readFile(inputPath(spec.groundRuns),'utf8')),runs=plan.runs
   assert.ok(Array.isArray(runs)&&runs.length)
   if(plan.sourceAssetId)assert.equal(pathOverlay.assetId,plan.sourceAssetId);if(plan.sourceLayerId)assert.equal(pathOverlay.layerId,plan.sourceLayerId)
   const beforeHash=plan.beforeSha256??plan.sourceLayerRgbaSha256;const afterHash=plan.afterSha256??plan.newLayerRgbaSha256
   if(beforeHash)assert.equal(sha(originalPath.data),beforeHash)
   const sourceMeta=(await go('asset.inspect',{assetId:pathOverlay.assetId})).asset
   assert.equal(sourceMeta.width,originalRaster.w);assert.equal(sourceMeta.height,originalRaster.h)
   const originalLayer=(await go('render.preview',{assetId:pathOverlay.assetId,layerId:pathOverlay.layerId})).data
   const isolated=decode(bytes(originalLayer));assert.deepEqual(isolated.data,originalPath.data)
   const duplicate=await go('layer.duplicate',{assetId:pathOverlay.assetId,layerId:pathOverlay.layerId})
   const newLayer=duplicate.layerId
   await go('layer.update',{assetId:pathOverlay.assetId,layerId:newLayer,patch:{name:'Quiet ground • continuous path and sparse accents'}})
   const seen=new Set()
   for(const {x,y,length,color}of runs){
     assert.ok(color&&/^#[\da-f]{6}$/i.test(color)&&[x,y,length].every(Number.isInteger)&&length>0)
     assert.ok(x>=0&&y>=0&&x+length<=isolated.w&&y<isolated.h)
     for(let u=x;u<x+length;u++){const i=y*isolated.w+u;assert.equal(originalPath.data[i*4+3],0,'Accent overlaps existing path');assert.ok(!seen.has(i));seen.add(i);mark(u,y)}
   }
   for(let i=0;i<runs.length;i+=8192)await go('draw.pixel_runs',{assetId:pathOverlay.assetId,layerId:newLayer,runs:runs.slice(i,i+8192)})
   const newPathData=(await go('render.preview',{assetId:pathOverlay.assetId,layerId:newLayer})).data,newPath=decode(bytes(newPathData))
   let changed=0
   for(let i=0;i<originalPath.data.length;i+=4){
     if(originalPath.data.readUInt32BE(i)!==newPath.data.readUInt32BE(i)){assert.equal(originalPath.data[i+3],0);assert.ok(seen.has(i/4));changed++}
   }
   assert.equal(changed,seen.size)
   assert.equal((await go('render.preview',{assetId:pathOverlay.assetId,layerId:pathOverlay.layerId})).data,originalLayer,'Old path layer changed')
   if(afterHash)assert.equal(sha(newPath.data),afterHash);if(plan.addedPixels!==undefined)assert.equal(changed,plan.addedPixels)
   await writeFile(join(out,'old-path-overlay.png'),Buffer.from(originalZip['path-overlay.png']))
   await writeFile(join(out,'new-path-overlay.png'),bytes(newPathData))
   pathOverlay={assetId:pathOverlay.assetId,layerId:newLayer}
   groundProof={addedNativePixels:changed,oldPathNontransparentExact:true,oldSha:sha(originalPath.data),newSha:sha(newPath.data)}
 }
 const scene={...s,pathOverlay,props:s.props.map(p=>({...p,assetId:replacementById.get(p.assetId)??p.assetId}))}
 for(let i=0;i<s.props.length;i++)assert.deepEqual({...scene.props[i],assetId:s.props[i].assetId},s.props[i])
 assert.deepEqual({...scene,props:s.props,pathOverlay:s.pathOverlay},s)
 const preview=await go('scene.stage.preview',{scene}),final=decode(bytes(preview.data))
 let changedScenePixels=0
 for(let i=0;i<final.data.length;i+=4)if(final.data.readUInt32BE(i)!==originalRaster.data.readUInt32BE(i)){assert.ok(affected[i/4],'Pixels outside reviewed replacement regions changed');changedScenePixels++}
 assert.ok(changedScenePixels>0)
 assert.equal((await go('scene.stage.preview',{assetId:old.id})).data,original.data)
 for(const [id,d]of previousArt)assert.equal((await go('render.preview',{assetId:id})).data,d)
 await writeFile(join(out,'scene-before.png'),bytes(original.data));await writeFile(join(out,'scene-native.png'),bytes(preview.data))
 const board=bitmap(final.w*2+8,final.h);blit(board,originalRaster,0,0);blit(board,final,final.w+8,0);await writeFile(join(out,'scene-ab-native.png'),png(board))
 const report={originalSha:sha(bytes(original.data)),finalSha:sha(bytes(preview.data)),sourceFileUnchanged:sha(await readFile(source))===sourceHash,oldSceneExact:true,unchangedSceneGeometry:true,replacements:replacementProof,ground:groundProof,changedScenePixels,previewOnly}
 assert.ok(report.sourceFileUnchanged)
 if(previewOnly){await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2));console.log(report);process.exitCode=0}
 else{
   if(spec.styleProfile){
     const profile=JSON.parse(await readFile(inputPath(spec.styleProfile),'utf8'))
     const oldStyle=(await go('workspace.inspect')).style
     for(const key of ['perspective','pixelScale','worldScale','tileSize','lighting','shadow'])assert.equal(profile.style[key],oldStyle[key],key+' style geometry/lighting changed')
     assert.equal(profile.style.locked,false,'Do not lock existing mixed asset palettes')
     const p=await run('style_profile.preview',{profile}),r=await run('style_profile.apply',{profile:p.result.profile,expectedVersion:p.version,fingerprint:p.result.fingerprint})
     assert.equal(r.version,p.version+1)
     assert.equal((await go('scene.stage.preview',{scene})).data,preview.data,'Style profile changed existing scene raster')
     assert.equal((await go('scene.stage.preview',{assetId:old.id})).data,original.data,'Style profile changed prior scene raster')
     const exported=await go('style_profile.export')
     assert.deepEqual(exported.profile,p.result.profile)
     await writeFile(join(out,'style-profile.json'),bytes(exported.data))
     report.styleProfile={changes:p.result.changes.map(c=>c.field),revisionDelta:1,noRasterChanges:true,locked:false}
   }
   const save=await go('scene.stage.save',{scene,name:'Pilot20 coherent native village'})
   assert.equal((await go('scene.stage.preview',{assetId:save.assetId})).data,preview.data)
   // Remove only copied old snapshot, never the external archived project.
   await go('asset.delete',{assetId:old.id})
   let portable,removedOldPathLayer=false,removedUnreferencedOriginals=[],lastCap
   const tryExport=async()=>{try{return await go('project.export_file')}catch(e){if(!/12 MB/.test(e.message))throw e;lastCap=e;return null}}
   portable=await tryExport()
   if(!portable&&groundProof){
     // Approved fallback, old layer is unused in copied output only.
     await go('layer.delete',{assetId:s.pathOverlay.assetId,layerId:s.pathOverlay.layerId})
     removedOldPathLayer=true
     assert.equal((await go('scene.stage.preview',{assetId:save.assetId})).data,preview.data)
     portable=await tryExport()
   }
   if(!portable){
     // Only replaced, no-longer-placed old art on this independent copy.
     // SDK enforces dependency protection. Never remove referenced inputs.
     const placed=new Set(scene.props.map(p=>p.assetId))
     const candidates=[]
     for(const id of previousArt.keys()){
       if(placed.has(id))continue
       const a=(await go('asset.inspect',{assetId:id})).asset
       candidates.push(a)
     }
     candidates.sort((a,b)=>b.width*b.height*b.layers.length-a.width*a.height*a.layers.length)
     for(const a of candidates){
       try{await go('asset.delete',{assetId:a.id})}
       catch(e){if(/referenced|applied|linked/i.test(e.message))continue;throw e}
       removedUnreferencedOriginals.push({id:a.id,name:a.name})
       assert.equal((await go('scene.stage.preview',{assetId:save.assetId})).data,preview.data)
       portable=await tryExport();if(portable)break
     }
   }
   if(!portable)throw lastCap??Error('Portable export unavailable')
   await writeFile(join(out,'coherent-village.spriteforge'),bytes(portable.data))
   const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
   assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:save.assetId})).result.data,preview.data)
   for(const mode of ['godot','phaser'])await writeFile(join(out,mode+'.zip'),bytes((await go('scene.stage.export',{assetId:save.assetId,target:mode})).data))
   const newZip=unzipSync(await readFile(join(out,'godot.zip')))
   const unchanged=Object.keys(originalZip).filter(k=>k==='terrain.png'||(!groundProof&&k==='path-overlay.png')||k==='atlas.png'||k==='tileset.json'||k==='map.json'||k.startsWith('player-'))
   for(const k of unchanged)assert.deepEqual(Buffer.from(newZip[k]),Buffer.from(originalZip[k]),k+' changed')
   if(groundProof)assert.equal(sha(decode(Buffer.from(newZip['path-overlay.png'])).data),groundProof.newSha)
   const runtime=JSON.parse(await readFile('sample/asset-production-pro/pilot19-gameplay-scale/runtime-checks.json','utf8'))
   runtime.sceneImage='scene-native.png'
   await writeFile(join(out,'runtime-checks.json'),JSON.stringify(runtime,null,2))
   Object.assign(report,{portableExact:true,removedOldUnusedPathLayer:removedOldPathLayer,removedUnreferencedOriginals,unchangedTerrainActorFiles:unchanged,props:scene.props.length,physicalFootprints:scene.props.reduce((n,p)=>n+(p.collisionFootprints?.length??(p.collision?1:0)),0)})
   await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
 }
}finally{app.close()}
