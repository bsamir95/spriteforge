// Compose a new playable mini town using actual native editable SpriteForge
// assets and a validated river recipe. The source Pilot20 project is immutable.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {decode,png,bitmap,blit,bounds} from '../../../core/raster.js'
const source=resolve(process.argv[2]),riverPath=resolve(process.argv[3]),layoutPath=resolve(process.argv[4]),out=resolve(process.argv[5]??'output/pilot21-town')
const previewOnly=process.argv.includes('--preview-only'),assetRoot=process.env.PILOT21_ASSET_ROOT
const spec=JSON.parse(await readFile(layoutPath,'utf8')),river=JSON.parse(await readFile(riverPath,'utf8'))
const app=studio({database:':memory:'}),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const raw=await readFile(source),sourceHash=sha(raw),priorProof=JSON.parse(await readFile('sample/asset-production-pro/pilot20-style/proof.json','utf8'))
await mkdir(out,{recursive:true})
try{
 const projectId=(await app.call('project.import_file',{data:raw.toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const originalAssets=(await go('workspace.inspect')).assets,old=originalAssets.find(a=>a.name==='Pilot20 coherent native village');assert.ok(old)
 const baseline=(await go('scene.stage.preview',{assetId:old.id})).data;assert.equal(sha(bytes(baseline)),priorProof.finalSha)
 const oldScene=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage
 const oldZip=unzipSync(bytes((await go('scene.stage.export',{assetId:old.id,target:'godot'})).data))
 const oldPath=(await go('asset.inspect',{assetId:oldScene.pathOverlay.assetId})).asset.terrainPath
 const styleBefore=(await go('style_profile.export')).profile
 assert.equal(styleBefore.style.pixelScale,1);assert.equal(styleBefore.style.tileSize,32);assert.equal(styleBefore.style.locked,false)
 await writeFile(join(out,'prior-native.png'),bytes(baseline))
 const originalByName=new Map(originalAssets.map(a=>[a.name,a.id])),sourcePixels=new Map(),selected=new Map()
 const keep=new Set([oldScene.player.assetId])
 const names=[...spec.buildings.filter(b=>!b.archive).map(b=>b.name),...spec.props.map(p=>p.name).filter(n=>n!=='Weathered Sandstone Shelf')]
 for(const n of new Set(names)){
   const id=originalByName.get(n);assert.ok(id,n)
   const a=(await go('asset.inspect',{assetId:id})).asset
   selected.set(n,a);keep.add(id);for(const ref of a.references??[])keep.add(ref)
   sourcePixels.set(id,(await go('render.preview',{assetId:id})).data)
 }
 // Close dependency ancestry before deleting only unused assets in this copy.
 const meta=new Map()
 for(const a of originalAssets)meta.set(a.id,(await go('asset.inspect',{assetId:a.id})).asset)
 let changed=true;while(changed){changed=false;for(const id of [...keep])for(const ref of meta.get(id)?.references??[])if(!keep.has(ref)){keep.add(ref);changed=true}}
 await go('asset.delete',{assetId:old.id})
 const pending=new Set(originalAssets.map(a=>a.id).filter(id=>id!==old.id&&!keep.has(id))),pruned=[]
 while(pending.size){
   let progress=0
   for(const id of [...pending]){
     try{await go('asset.delete',{assetId:id});pending.delete(id);pruned.push(meta.get(id).name);progress++}
     catch(e){if(!/referenced|linked|approved|in use/i.test(e.message))throw e}
   }
   if(!progress)break
 }
 async function restore(role,data){
   const p=await run('editable_asset.preview',{data}),r=await go('editable_asset.restore',{data,expectedVersion:p.version,fingerprint:p.result.fingerprint})
   const id=r.assetId,initial=(await go('render.preview',{assetId:id})).data;assert.equal(initial,p.result.data)
   await go('asset.update',{assetId:id,patch:{pixelScale:1,worldScale:32,tileSize:32,perspective:'Three-quarter'}})
   assert.equal((await go('render.preview',{assetId:id})).data,initial)
   const a=(await go('asset.inspect',{assetId:id})).asset;selected.set(role,a);sourcePixels.set(id,initial);return a
 }
 const archivePath=file=>assetRoot?resolve(assetRoot,file.split('/').pop()):resolve(dirname(layoutPath),file)
 for(const b of spec.buildings.filter(b=>b.archive))await restore(b.name,(await readFile(archivePath(b.archive))).toString('base64'))
 const bridge=await restore('bridge',(await readFile(archivePath(spec.bridge.archive))).toString('base64'))
 const shelfPath=process.env.PILOT21_SHELF_ARCHIVE??resolve(dirname(layoutPath),'../pilot21-sandstone/sandstone-quiet.sfasset.zip')
 await restore('Weathered Sandstone Shelf',(await readFile(shelfPath)).toString('base64'))
 // Existing native canonical river recipe; no image upload, no fake map.
 const map=await go('tileset.save',{...river.args,name:'Mini town river and meadow'})
 assert.equal(map.validation.seams,0);assert.equal(map.validation.variants.seams,0)
 const width=spec.size[0]*32,height=spec.size[1]*32
 const paths=spec.paths.map(nodes=>nodes.map(([x,y,width])=>({x,y,width})))
 const pathRecipe={width,height,seed:97,edgeStrength:1,paths}
 const path=await go('terrain.path.save',{recipe:pathRecipe,baseTiles:oldPath.baseTiles,name:'Mini town roads, market approach and crop soil'})
 const pathOverlay={assetId:path.assetId,layerId:path.asset.layers.find(l=>l.name==='Continuous path').id}
 let pathIm=decode(bytes((await go('render.preview',{assetId:pathOverlay.assetId,layerId:pathOverlay.layerId})).data))
 const props=[],buildings=[],routes=[]
 const nativeAnchor=a=>a.pivot.map((n,i)=>Math.round(n*(i?a.height:a.width)))
 for(const b of spec.buildings){
   const a=selected.get(b.name);assert.ok(a,b.name)
   const p=(await go('building_constructor.placement',{assetId:a.id,x:b.x,y:b.y})).prop
   const m=a.buildingConstruction;assert.ok(m)
   // Canonical native door metadata resolved from actual preview recipe (asset
   // provenance retains plan and colliders but not the door metadata).
   const review=await go('building_constructor.preview',{recipe:m.recipe,expectedVersion:(await run('workspace.inspect')).version})
   const image=decode(bytes(sourcePixels.get(a.id)));assert.deepEqual(image.data,decode(bytes(review.data)).data,b.name+' recipe changed')
   assert.deepEqual(m.collisionRects,review.collisionRects)
   const door=review.metadata.doorFoot,world=[p.x-p.anchor[0]+door[0],p.y-p.anchor[1]+door[1]]
   const i=props.length;props.push(p);buildings.push({name:b.name,role:b.role,assetId:a.id,door,world,pivot:p.anchor,native:[a.width,a.height],roofGroups:review.metadata.roofGroups.map(g=>g.roof),collisionRects:m.collisionRects})
   const f=p.collisionFootprints.findIndex(f=>world[0]>=p.x+f.dx-f.width/2+5&&world[0]<=p.x+f.dx+f.width/2-5&&world[1]===p.y+f.dy+f.height/2)
   assert.ok(f>=0,b.name+' south door not on a valid collider face')
   routes.push({label:b.name,propIndex:i,collisionRects:m.collisionRects,entry:door,colliderIndex:f,approach:[world[0],world[1]+25],stop:[world[0],world[1]+5]})
 }
 assert.deepEqual(nativeAnchor(bridge),[50,38]);props.push({assetId:bridge.id,x:spec.bridge.x,y:spec.bridge.y,anchor:nativeAnchor(bridge)})
 const getOldPlacement=name=>oldScene.props.find(p=>p.assetId===originalByName.get(name))
 for(const e of spec.props){
   const a=selected.get(e.name);assert.ok(a,e.name)
   const prev=getOldPlacement(e.name)
   let p={assetId:a.id,x:e.x,y:e.y,anchor:prev?.anchor??nativeAnchor(a)}
   if(prev?.collisionFootprints)p.collisionFootprints=prev.collisionFootprints
   else if(prev?.collision)p.collision=prev.collision
   else if(e.name==='Weathered Sandstone Shelf')p.collisionFootprints=[{dx:1,dy:-11,width:50,height:10}] // contained 10 of native 11 height
   props.push(p)
 }
 assert.ok(props.length<=32)
 // Native sparse art-direction accents on this new map only. Ground
 // shading/tufts near grove/rocks, a few worn pavers around market entry.
 // No texture noise pass; no water or existing solid collision changes.
 const decor=new Map(),oldPathRaster=pathIm
 const setDecor=(x,y,color,where='grass')=>{
   if(x<0||y<0||x>=width||y>=height)return
   const i=y*width+x,cell=river.args.grid[Math.floor(y/32)]?.[Math.floor(x/32)]
   if(cell!=='1')return
   if(where==='grass'&&oldPathRaster.data[i*4+3])return
   if(where==='path'&&!oldPathRaster.data[i*4+3])return
   decor.set(i,{x,y,color})
 }
 const tuft=(x,y)=>{for(const [dx,dy,c] of [[-2,0,'#638057'],[-1,-1,'#5c7652'],[0,-2,'#6e895d'],[1,-1,'#638057'],[1,0,'#5c7652'],[2,0,'#6e895d']])setDecor(x+dx,y+dy,c)}
 for(const p of props.filter(p=>{const a=[...selected.values()].find(a=>a.id===p.assetId);return /alder|broadleaf|granite|shelf|juniper/i.test(a?.name??'')})){
   for(let y=0;y<3;y++)for(let x=-11+y*2;x<=12-y*2;x++)if((x+y*3)%7!==0)setDecor(p.x+x,p.y+3+y,y===0?'#638057':'#6e895d')
   tuft(p.x-15,p.y+4);tuft(p.x+16,p.y+3)
 }
 const market=buildings.find(b=>b.role==='market')
 for(const [ox,oy,w,h] of [[-8,7,6,3],[1,8,7,3],[-3,12,6,3],[6,14,5,3],[-9,18,5,3],[0,20,6,3]]){
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!(x===0&&y===0)&&!(x===w-1&&y===h-1))setDecor(market.world[0]+ox+x,market.world[1]+oy+y,y===h-1?'#8b8879':y===0?'#b6a083':'#a6a18d','path')
 }
 let runs=[]
 for(const p of [...decor.values()].sort((a,b)=>a.y-b.y||a.x-b.x)){
   const r=runs.at(-1);if(r&&r.y===p.y&&r.x+r.length===p.x&&r.color===p.color)r.length++;else runs.push({x:p.x,y:p.y,length:1,color:p.color})
 }
 if(runs.length)await go('draw.pixel_runs',{assetId:path.assetId,layerId:pathOverlay.layerId,runs})
 // Optional reviewed river visual runs (never paint over the street/deck).
 let riverDecorPixels=0
 if(process.env.PILOT21_RIVER_DECOR){
   const plan=JSON.parse(await readFile(process.env.PILOT21_RIVER_DECOR,'utf8')),extra=plan.runs
   const baseData=bytes((await go('render.preview',{assetId:map.assetId})).data),base=decode(baseData),overlay=decode(bytes((await go('render.preview',{assetId:path.assetId,layerId:pathOverlay.layerId})).data))
   assert.equal(sha(baseData),plan.sourceSha256,'Review river decorator against exact native source')
   for(const r of extra){
     assert.ok(r.y<248||r.y>296,'River decorative run reaches crossing')
     for(let x=r.x;x<r.x+r.length;x++){
       const i=(r.y*width+x)*4;assert.equal(overlay.data[i+3],0,'River decorative run overwrites route art');assert.equal('#'+base.data.subarray(i,i+3).toString('hex'),'#346873');riverDecorPixels++
     }
   }
   assert.equal(riverDecorPixels,plan.proof.changedPixels)
   for(let i=0;i<extra.length;i+=8192)await go('draw.pixel_runs',{assetId:path.assetId,layerId:pathOverlay.layerId,runs:extra.slice(i,i+8192)})
 }
 pathIm=decode(bytes((await go('render.preview',{assetId:pathOverlay.assetId,layerId:pathOverlay.layerId})).data))
 const scene={mapId:map.assetId,pathOverlay,spawn:spec.spawn,player:oldScene.player,blocked:river.blocked,props}
 // Collision overlap checks; preserve authored rectangles, avoid blocking any
 // actual river water other than the intentionally open tile bridge deck.
 const rectangles=props.flatMap((p,i)=>(p.collisionFootprints??(p.collision?[{...p.collision,dx:0,dy:0}]:[])).map(f=>({i,x:p.x+f.dx-f.width/2,y:p.y+f.dy-f.height/2,w:f.width,h:f.height})))
 const blockedSet=new Set(river.blocked.map(([x,y])=>y*spec.size[0]+x))
 const warnings=[]
 for(const r of rectangles){
   for(let y=Math.floor(r.y);y<Math.ceil(r.y+r.h);y++)for(let x=Math.floor(r.x);x<Math.ceil(r.x+r.w);x++){
     assert.ok(x>=0&&x<width&&y>=0&&y<height)
     assert.ok(!blockedSet.has(Math.floor(y/32)*spec.size[0]+Math.floor(x/32)),'Prop collider overlaps blocked river: '+r.i)
     if(oldPathRaster.data[(y*width+x)*4+3]){warnings.push({prop:r.i,reason:'footprint-adjacent path pixel',x,y});break}
   }
 }
 const preview=await go('scene.stage.preview',{scene}),final=decode(bytes(preview.data))
 await writeFile(join(out,'scene-native.png'),bytes(preview.data))
 const before=decode(bytes(baseline)),board=bitmap(before.w+8+final.w,Math.max(before.h,final.h));blit(board,before,0,0);blit(board,final,before.w+8,0);await writeFile(join(out,'scene-ab-native.png'),png(board))
 const previewProof={sourceFileUnchanged:sha(await readFile(source))===sourceHash,priorSceneSha:sha(bytes(baseline)),nativeSha:sha(bytes(preview.data)),buildings,props:props.length,dimensions:[width,height],blocked:river.blocked.length,validation:map.validation,warnings,prunedCount:pruned.length,sourceStyleMetadataUnchangedBeforeDerivation:true,decorativeGroundPixels:decor.size,riverDecorPixels,previewOnly}
 assert.ok(previewProof.sourceFileUnchanged)
 const cartIndex=props.findIndex(p=>p.assetId===selected.get('Warm timber handcart · selective contour').id),cart=props[cartIndex]
 const runtime={requireExtended:true,sceneImage:'scene-native.png',buildings:routes,objectStops:[{label:'Market handcart',propIndex:cartIndex,colliderIndex:0,approach:[cart.x,cart.y+18],stop:[cart.x,cart.y+2]}],bridgeRoute:{start:[416,272],end:[544,272]},bridgeRouteReverse:true,alphaRoundingAllowance:{propIndex:props.findIndex(p=>p.assetId===selected.get('Weathered Sandstone Shelf').id),alpha:107,maxChannelDelta:1,maxPixels:87},waterBlockProbe:{start:[416,304],direction:'right',stop:[443,304]}}
 await writeFile(join(out,'runtime-checks.json'),JSON.stringify(runtime,null,2))
 for(const [id,img]of sourcePixels)assert.equal((await go('render.preview',{assetId:id})).data,img)
 assert.deepEqual((await go('style_profile.export')).profile,styleBefore)
 if(!previewOnly){
   const newColors=new Set()
   for(let i=0;i<final.data.length;i+=4)if(final.data[i+3])newColors.add('#'+final.data.subarray(i,i+3).toString('hex'))
   const palette=[...new Set([...styleBefore.style.palette,...newColors])];assert.ok(palette.length<=256)
   const townProfile={...styleBefore,style:{...styleBefore.style,name:'Quiet timber mini town',palette,locked:false,materials:{...styleBefore.style.materials,water:river.recipe.profile.materials.water}}}
   const reviewed=await run('style_profile.preview',{profile:townProfile})
   const applied=await run('style_profile.apply',{profile:reviewed.result.profile,expectedVersion:reviewed.version,fingerprint:reviewed.result.fingerprint})
   assert.equal(applied.version,reviewed.version+1)
   assert.equal((await go('scene.stage.preview',{scene})).data,preview.data,'Style metadata must not rewrite art')
   const exported=await go('style_profile.export');await writeFile(join(out,'style-profile.json'),bytes(exported.data))
   previewProof.derivedStyle={unlocked:true,originalPalette:styleBefore.style.palette.length,newPalette:palette.length,actualSceneColors:newColors.size,newSceneColorsOutsideOld:[...newColors].filter(c=>!styleBefore.style.palette.includes(c)).length,waterRamp:townProfile.style.materials.water,originalExternalProfilePreserved:true}
   const saved=await go('scene.stage.save',{scene,name:'Pilot21 mini town river crossing'})
   assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,preview.data)
   // A separate native TileMap renders the ground. The path asset's opaque
   // Ground field is a redundant preview-only layer in this copied project.
   let portable,removedRedundantGround=false
   try{portable=await go('project.export_file')}catch(e){
     if(!/12 MB/.test(e.message))throw e
     const unused=path.asset.layers.find(l=>l.name==='Ground field');assert.ok(unused)
     await go('layer.delete',{assetId:path.assetId,layerId:unused.id});removedRedundantGround=true
     assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,preview.data)
     portable=await go('project.export_file')
   }
   await writeFile(join(out,'mini-town.spriteforge'),bytes(portable.data))
   const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
   assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId})).result.data,preview.data)
   for(const target of ['godot','phaser'])await writeFile(join(out,target+'.zip'),bytes((await go('scene.stage.export',{assetId:saved.assetId,target})).data))
   const newZip=unzipSync(await readFile(join(out,'godot.zip'))),actorFiles=Object.keys(oldZip).filter(k=>k.startsWith('player-'))
   for(const k of actorFiles)assert.deepEqual(Buffer.from(newZip[k]),Buffer.from(oldZip[k]))
   Object.assign(previewProof,{portableExact:true,removedRedundantGround,actorFilesExact:actorFiles,physicalFootprints:rectangles.length,pruned,retainedUnreferenced:[...pending].map(id=>meta.get(id).name)})
 }
 await writeFile(join(out,'proof.json'),JSON.stringify(previewProof,null,2)+'\n')
 console.log({nativeSha:previewProof.nativeSha,props:props.length,buildings:buildings.map(b=>[b.name,b.world]),blocked:river.blocked.length,warnings:warnings.length,previewOnly,pruned:pruned.length})
}finally{app.close()}
