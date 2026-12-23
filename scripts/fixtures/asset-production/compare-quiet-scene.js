import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png} from '../../../core/raster.js'
const src=resolve(process.argv[2]??'output/pilot12-woodland'),out=resolve(process.argv[3]??'output/pilot12-scene-distribution')
await mkdir(out,{recursive:true});const app=studio({database:':memory:'})
try{
 const data=(await readFile(join(src,'woodland-undergrowth-scene.spriteforge'))).toString('base64')
 const projectId=(await app.call('project.import_file',{data})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 const proof=JSON.parse(await readFile(join(src,'proof.json'),'utf8'))
 const original=await go('scene.stage.preview',{assetId:proof.assetId}),oldMap=(await go('tileset.preview',{assetId:original.scene.mapId})).map
 const byName=new Map((await go('workspace.inspect')).assets.map(a=>[a.name,a.id]))
 const baseTiles={foregroundAssetId:byName.get('Quiet track · scattered small shale'),foregroundVariantAssetIds:[byName.get('Quiet track · embedded grit'),byName.get('Quiet track · open loam')],backgroundAssetId:byName.get('Quiet meadow · sparse tufts'),backgroundVariantAssetIds:[byName.get('Quiet meadow · open clearing'),byName.get('Quiet meadow · soft shade pockets')],variants:true,distribution:'quiet',variantWeights:{foreground:[1,3,3],background:[1,3,3]}}
 assert.ok(baseTiles.foregroundAssetId&&baseTiles.backgroundAssetId)
 const map=(await go('tileset.save',{baseTiles,grid:oldMap.grid,variantOverrides:oldMap.variantOverrides,name:'Alder Glade · calm weighted meadow'}))
 assert.equal(map.validation.seams,0);assert.deepEqual(map.map.variantOverrides,oldMap.variantOverrides)
 const next={...original.scene,mapId:map.assetId},changed=await go('scene.stage.preview',{scene:next});assert.notEqual(changed.data,original.data)
 assert.deepEqual(changed.scene.props,original.scene.props);assert.deepEqual(changed.scene.pathOverlay,original.scene.pathOverlay);assert.deepEqual(changed.scene.spawn,original.scene.spawn)
 const saved=await go('scene.stage.save',{scene:next,name:'Alder Glade · calm material distribution'})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,changed.data)
 assert.equal((await go('scene.stage.preview',{assetId:proof.assetId})).data,original.data)
 const a=decode(Buffer.from(original.data,'base64')),b=decode(Buffer.from(changed.data,'base64')),board=bitmap(a.w*2+8,a.h)
 blit(board,a,0,0);blit(board,b,a.w+8,0)
 await writeFile(join(out,'before-after.png'),png(board));await writeFile(join(out,'weighted.png'),Buffer.from(changed.data,'base64'))
 // The prior fixture includes many historical proof assets; export a separate
 // focused scene copy under the existing 12 MB decoded pixel budget. This
 // temporary imported workspace is independent of the original disk project.
 await go('asset.delete',{assetId:proof.assetId});await go('asset.delete',{assetId:proof.baselineId})
 await go('asset.delete',{assetId:original.scene.mapId})
 const file=await go('project.export_file');await writeFile(join(out,'calm-scene.spriteforge'),Buffer.from(file.data,'base64'))
 const imported=(await app.call('project.import_file',{data:file.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:imported,assetId:saved.assetId})).result.data,changed.data)
 await writeFile(join(out,'proof.json'),JSON.stringify({sceneId:saved.assetId,mapId:map.assetId,manual:map.map.variantOverrides,weighted:map.tileset.authored.variantWeights,originalProps:original.scene.props.length,sourceUnchanged:true,reopened:true},null,2)+'\n')
 console.log('Same path, manual variant and props preserved with weighted terrain; independent portable scene copy.')
}finally{app.close()}
