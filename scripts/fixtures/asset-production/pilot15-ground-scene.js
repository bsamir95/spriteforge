import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
import {applyGroundContact} from './pilot15-ground-contact.js'
import {createHash} from 'node:crypto'
const input=process.argv[2]??'/tmp/pilot14-farmstead-porch/mature-farmstead.spriteforge',out=resolve(process.argv[3]??'sample/asset-production-pro/pilot15-ground')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'}),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
try{
 const projectId=(await app.call('project.import_file',{data:(await readFile(input)).toString('base64')})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 const assets=(await go('workspace.inspect')).assets,oldScene=assets.find(a=>a.name==='Mature native farmstead with real actor'),spec=(await go('asset.inspect',{assetId:oldScene.id})).asset.sceneStage
 const source=(await go('asset.inspect',{assetId:spec.pathOverlay.assetId})).asset,oldMap=(await go('asset.inspect',{assetId:spec.mapId})).asset
 const oldPreview=(await go('scene.stage.preview',{scene:spec})).data
 const base=source.terrainPath.baseTiles,grid=[...oldMap.grid]
 for(let y=4;y<=6;y++){grid[y]=grid[y].replace(/1/g,'0')}
 const map=await go('tileset.save',{baseTiles:{...base,variants:true,distribution:'quiet',variantWeights:{foreground:[1,3,3],background:[1,3,3]},boundary:{mode:'organic',strength:1,seed:97}},grid,name:'Pilot15 quiet yard terrain'})
 assert.equal(map.validation.seams,0)
 const pathRecipe=structuredClone(source.terrainPath.recipe)
 // Only narrow terminal yard approaches; the main trail and garden stay.
 pathRecipe.paths[0][4].width=23;pathRecipe.paths[0][5].width=22
 pathRecipe.paths[2][0].width=20;pathRecipe.paths[2][1].width=15
 const path=await go('terrain.path.save',{recipe:pathRecipe,baseTiles:base,name:'Pilot15 organic doorstep approach'})
 const layerId=path.asset.layers.find(l=>l.name==='Continuous path').id
 const terrainScene={...spec,mapId:map.assetId,pathOverlay:{assetId:path.assetId,layerId}}
 const clean=(await go('scene.stage.preview',{scene:terrainScene})).data
 const hero=spec.props[0],footprints=hero.collisionFootprints.map(f=>({x:hero.x+f.dx-f.width/2,y:hero.y+f.dy-f.height/2,width:f.width,height:f.height}))
 const threshold=[243,192]
 const contact=await applyGroundContact(go,{pathAssetId:path.assetId,terrainAssetId:map.assetId,footprints,threshold,doorWidth:20})
 const finalScene={...terrainScene,pathOverlay:{assetId:contact.assetId,layerId:contact.layerId}},final=(await go('scene.stage.preview',{scene:finalScene})).data
 assert.equal((await go('scene.stage.preview',{scene:spec})).data,oldPreview)
 assert.equal((await go('scene.stage.preview',{scene:terrainScene})).data,clean)
 assert.deepEqual(finalScene.props,terrainScene.props)
 const a=decode(bytes(oldPreview)),b=decode(bytes(clean)),c=decode(bytes(final));let changed=0,outside=0
 for(let i=0;i<c.w*c.h;i++){if(b.data.readUInt32BE(i*4)!==c.data.readUInt32BE(i*4)){changed++;const x=i%c.w,y=Math.floor(i/c.w);if(!footprints.some(f=>x>=f.x-4&&x<=f.x+f.width+10&&y>=f.y&&y<=f.y+f.height+12))outside++}}
 assert.ok(changed>0);assert.equal(outside,0)
 let yardChanged=0,yardOutside=0;for(let i=0;i<a.w*a.h;i++){if(a.data.readUInt32BE(i*4)!==c.data.readUInt32BE(i*4)){yardChanged++;const x=i%a.w,y=Math.floor(i/a.w);if(x<115||x>385||y<100||y>280)yardOutside++}}assert.equal(yardOutside,0)
 const board=bitmap(a.w*2+8,a.h);blit(board,a,0,0);blit(board,c,a.w+8,0)
 await writeFile(join(out,'yard-cd-native.png'),png(board));await writeFile(join(out,'yard-c-original.png'),bytes(oldPreview));await writeFile(join(out,'yard-d-contact.png'),bytes(final));await writeFile(join(out,'yard-d-before-contact.png'),bytes(clean))
 const save=await go('scene.stage.save',{scene:finalScene,name:'Pilot15 grounded yard'});await go('asset.delete',{assetId:oldScene.id});await go('asset.delete',{assetId:spec.mapId});await go('asset.delete',{assetId:spec.pathOverlay.assetId});const portable=await go('project.export_file')
 await writeFile(join(out,'grounded-yard.spriteforge'),bytes(portable.data))
 const reopen=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopen,assetId:save.assetId})).result.data,final)
 const proof={sceneId:save.assetId,contact,footprints,threshold,approachPoints:[[243,237],[243,219],[243,204]],yardChangedPixels:yardChanged,yardPixelsOutsideLocalRegion:yardOutside,sourceSceneUnchanged:true,propsAndCollisionsUnchanged:true,contactOnlyVisiblePixels:changed,contactPixelsOutsideFootprintNeighbourhood:outside,seams:map.validation.seams,hashes:[oldPreview,clean,final].map(x=>sha(bytes(x))),portableExact:true}
 await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2));console.log(proof)
}finally{app.close()}
