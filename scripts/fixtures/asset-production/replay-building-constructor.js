// Actual native construction + world integration. Existing source project is
// read only, all edits run through SDK on its independent imported draft.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,bounds,decode,png,resize} from '../../../core/raster.js'
import {unzipSync} from 'fflate'
import {createHash} from 'node:crypto'
import {applyGroundContact,contactRuns} from './pilot15-ground-contact.js'
const input=process.argv[2]??'/tmp/pilot14-farmstead-porch/mature-farmstead.spriteforge'
const out=resolve(process.argv[3]??'output/pilot15-constructor')
const recipes=JSON.parse(await readFile('sample/asset-production-pro/pilot15-constructor/recipes.json','utf8'))
const app=studio({database:':memory:'}),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
await mkdir(out,{recursive:true})
try{
 const projectId=(await app.call('project.import_file',{data:(await readFile(input)).toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const assets=(await go('workspace.inspect')).assets,old=assets.find(a=>a.name==='Mature native farmstead with real actor')
 assert.ok(old,'Use the prior verified Pilot14 porch source project')
 const sourceScene=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage
 const pathSource=(await go('asset.inspect',{assetId:sourceScene.pathOverlay.assetId})).asset.terrainPath
 const oldMap=(await go('asset.inspect',{assetId:sourceScene.mapId})).asset
 const oldNative=(await go('scene.stage.preview',{scene:sourceScene})).data
 await writeFile(join(out,'scene-pilot14.png'),bytes(oldNative))
 await go('asset.delete',{assetId:old.id})
 await go('asset.delete',{assetId:sourceScene.pathOverlay.assetId})
 await go('asset.delete',{assetId:sourceScene.mapId})
 // No source pixels or source project files are rewritten.
 const results=[]
 for(const recipe of recipes){
   const version=(await run('workspace.inspect')).version
   const r=(await run('building_constructor.preview',{expectedVersion:version,recipe})).result
   assert.equal((await run('workspace.inspect')).version,version)
   const saved=await run('building_constructor.apply',{recipe:r.recipe,expectedVersion:version,fingerprint:r.fingerprint})
   assert.equal(saved.version,version+1)
   const id=saved.result.assetId
   assert.equal((await go('render.preview',{assetId:id})).data,r.data)
   const archive=await go('editable_asset.export',{assetId:id})
   assert.equal((await go('editable_asset.preview',{data:archive.data})).data,r.data)
   const pack=await go('export.reusable_asset',{assetId:id})
   assert.equal(pack.metadata.buildingConstructionPixelsMatch,true)
   const slug=recipe.name.toLowerCase().replaceAll(' ','-')
   await writeFile(join(out,slug+'.png'),bytes(r.data))
   await writeFile(join(out,slug+'.sfasset.zip'),bytes(archive.data))
   await writeFile(join(out,slug+'-asset.zip'),bytes(pack.data))
   results.push({recipe:r.recipe,assetId:id,metrics:r.metrics,metadata:r.metadata,width:r.width,height:r.height,pivot:r.pivot,collisionRects:r.collisionRects})
 }
 const board=bitmap(400,256)
 for(const [i,r] of results.entries())blit(board,decode(await readFile(join(out,r.recipe.name.toLowerCase().replaceAll(' ','-')+'.png'))),(i%2)*200,Math.floor(i/2)*128)
 await writeFile(join(out,'native-building-family.png'),png(board))
 await writeFile(join(out,'native-building-family-2x.png'),png(resize(board,board.w*2,board.h*2)))
 // Two different real generated footprints, authored path comes to each actual
 // native entrance. Keep previous trees, crops, real actor and scale.
 const hero=results[0],workshop=results[1]
 const entranceAt=(r,x,y)=>[x-r.pivot[0]+r.metadata.doorFoot[0],y-r.pivot[1]+r.metadata.doorFoot[1]]
 const target=[243,192],heroX=target[0]+hero.pivot[0]-hero.metadata.doorFoot[0],heroY=target[1]+hero.pivot[1]-hero.metadata.doorFoot[1]
 const target2=[475,225],shopX=target2[0]+workshop.pivot[0]-workshop.metadata.doorFoot[0],shopY=target2[1]+workshop.pivot[1]-workshop.metadata.doorFoot[1]
 const buildProps=[(await go('building_constructor.placement',{assetId:hero.assetId,x:heroX,y:heroY})).prop,
   (await go('building_constructor.placement',{assetId:workshop.assetId,x:shopX,y:shopY})).prop]
 assert.ok(buildProps[0].collisionFootprints.length>4)
 const grid=oldMap.grid.map((row,y)=>y>=4&&y<=6?row.replace(/1/g,'0'):row)
 const terrain=await go('tileset.save',{baseTiles:{...pathSource.baseTiles,variants:true,distribution:'quiet',
   variantWeights:{foreground:[1,3,3],background:[1,3,3]},boundary:{mode:'organic',strength:1,seed:97}},grid,name:'Pilot15 village ground'})
 assert.equal(terrain.validation.seams,0)
 const recipe=structuredClone(pathSource.recipe)
 recipe.paths[0][4]={x:target[0],y:target[1]+26,width:21}
 recipe.paths[0][5]={x:target[0]-3,y:target[1]+10,width:13}
 // Branch terminates at workshop stairs instead of a decorative tail.
 recipe.paths[2]=[{x:243,y:218,width:20},{x:315,y:227,width:18},{x:378,y:242,width:17},{x:434,y:260,width:18},{x:target2[0]-3,y:target2[1]+11,width:12}]
 const p=await go('terrain.path.save',{recipe,baseTiles:pathSource.baseTiles,name:'Pilot15 paths to actual entrances'})
 const layerId=p.asset.layers.find(l=>l.name==='Continuous path').id
 const beforeScene={...sourceScene,mapId:terrain.assetId,pathOverlay:{assetId:p.assetId,layerId},
   props:[...buildProps,...sourceScene.props.slice(1)]}
 // Old woodpile now overlaps wing edge: reposition to functional workshop side.
 const woodpile=beforeScene.props.find(p=>assets.find(a=>a.id===p.assetId)?.name==='yard-woodpile')
 woodpile.x=537;woodpile.y=225
 // Deliberate small, nonblocking clusters near foundation edges. Reuse
 // existing authored native props, not noisy texture stamps.
 for(const [name,x,y,anchor] of [['Woodland fern',208,197,[12,18]],['Woodland yellow wildflowers',522,234,[10,18]]]){
   const item=assets.find(a=>a.name===name);assert.ok(item,name)
   beforeScene.props.push({assetId:item.id,x,y,anchor})
 }
 const without=await go('scene.stage.preview',{scene:beforeScene})
 await writeFile(join(out,'scene-before-contact.png'),bytes(without.data))
 const footprintWorld=prop=>prop.collisionFootprints.map(f=>({x:prop.x+f.dx-f.width/2,y:prop.y+f.dy-f.height/2,width:f.width,height:f.height}))
 // Duplicate the path once, then apply both local contact regions to its editable layer.
 const one=await applyGroundContact(go,{pathAssetId:p.assetId,terrainAssetId:terrain.assetId,footprints:footprintWorld(buildProps[0]),threshold:target,doorWidth:16,seed:17})
 const editedPath=decode(Buffer.from(unzipSync(bytes((await go('terrain.path.export',{assetId:one.assetId})).data))['path.png']))
 const terrainRaster=decode(bytes((await go('render.preview',{assetId:terrain.assetId})).data))
 const second=contactRuns({width:editedPath.w,height:editedPath.h,footprints:footprintWorld(buildProps[1]),threshold:target2,doorWidth:16,seed:31,pathRaster:editedPath,terrainRaster})
 const two=await go('draw.pixel_runs',{assetId:one.assetId,layerId:one.layerId,runs:second.runs})
 const scene={...beforeScene,pathOverlay:{assetId:one.assetId,layerId:one.layerId}}
 const final=await go('scene.stage.preview',{scene})
 const a=decode(bytes(without.data)),b=decode(bytes(final.data))
 const boxes=buildProps.flatMap(footprintWorld)
 let changed=0,outside=0
 for(let i=0;i<a.w*a.h;i++)if(a.data.readUInt32BE(i*4)!==b.data.readUInt32BE(i*4)){
   changed++;const x=i%a.w,y=Math.floor(i/a.w)
   if(!boxes.some(f=>x>=f.x-4&&x<=f.x+f.width+10&&y>=f.y&&y<=f.y+f.height+12))outside++
 }
 assert.equal(outside,0)
 assert.deepEqual((await go('scene.stage.preview',{scene:beforeScene})).data,without.data)
 await writeFile(join(out,'scene-native.png'),bytes(final.data))
 const cmp=bitmap(a.w*2+8,a.h);blit(cmp,decode(bytes(oldNative)),0,0);blit(cmp,b,a.w+8,0)
 await writeFile(join(out,'scene-comparison.png'),png(cmp))
 const save=await go('scene.stage.save',{scene,name:'Pilot15 native constructor village'})
 // Keep the source path because the edited derivative retains a legitimate provenance link.
 for(const target of ['godot','phaser'])await writeFile(join(out,target+'.zip'),bytes((await go('scene.stage.export',{assetId:save.assetId,target})).data))
 const route=(r,prop,i)=>{
   const [x,y]=entranceAt(r,prop.x,prop.y)
   const world=footprintWorld(prop)
   const colliderIndex=world.findIndex(f=>x>=f.x+5&&x<=f.x+f.width-5&&f.y+f.height===y)
   assert.ok(colliderIndex>=0,'No matching solid wall at authored entrance')
   return {propIndex:i,label:r.recipe.name,collisionRects:r.collisionRects,entry:r.metadata.doorFoot,colliderIndex,
     approach:[x,y+23],stop:[x,y+5],porch:{start:[x,y+25],end:[x,y+10]}}
 }
 const runtime={requireExtended:true,sceneImage:'scene-native.png',buildings:[route(hero,buildProps[0],0),route(workshop,buildProps[1],1)]}
 await writeFile(join(out,'runtime-checks.json'),JSON.stringify(runtime,null,2))
 // Data and images evaluate real build. Project reopens with original plans.
 const portable=await go('project.export_file')
 await writeFile(join(out,'constructor-village.spriteforge'),bytes(portable.data))
 const reopen=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopen,assetId:save.assetId})).result.data,final.data)
 for(const r of results){
   const a=(await app.call('asset.inspect',{projectId:reopen,assetId:r.assetId})).result.asset
   assert.deepEqual(a.buildingConstruction.recipe,r.recipe)
 }
 const proof={sceneId:save.assetId,results,changedContactPixels:changed,contactPixelsOutsideNeighbourhood:outside,
   authoredContactPixels:[one.changedPixels,two.changedPixels],sourceSceneUnchanged:true,nativeMap:[grid[0].length,grid.length],
   sceneProps:scene.props.length,collisionFootprints:scene.props.reduce((n,p)=>n+(p.collisionFootprints?.length??0),0),
   seams:terrain.validation.seams,nativeSha256:sha(bytes(final.data)),portableExact:true}
 await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2))
 console.log(JSON.stringify({...proof,results:results.map(r=>({name:r.recipe.name,width:r.width,height:r.height,metrics:r.metrics,collisionRects:r.collisionRects.length}))},null,2))
}finally{app.close()}
