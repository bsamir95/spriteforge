// Existing reviewed material layers -> editable archive reopen -> native stage -> engine exports.
// Assets use manual anchor/footprints; no inference or new artwork.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {unzipSync} from 'fflate'
import {studio} from '../../sdk.js'
import {decode,bounds} from '../../core/raster.js'
import {digest} from '../../core/store.js'
const out=resolve(process.argv[2]??'sample/reference-06-workflow/engine-placement');mkdirSync(out,{recursive:true})
const put=(name,bytes)=>writeFileSync(join(out,name),bytes),img=r=>Buffer.from(r.data,'base64')
const dir='sample/reference-06-workflow/heldout-materials',input=dir+'/apothecary-shelf-reviewed.sfasset.zip',source=readFileSync(dir+'/apothecary-shelf-source.png'),native=readFileSync(dir+'/apothecary-shelf-reviewed-asset.png'),archive=readFileSync(input)
assert.deepEqual(decode(native),decode(source))
const baseline=readFileSync('sample/asset-production-pro/pilot2/willow-market.spriteforge'),app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.import_file',{data:baseline.toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const world=(await go('workspace.inspect')).assets.find(a=>a.name==='Willow Market · scale-check scene')
 const old=(await go('asset.inspect',{assetId:world.id})).asset.sceneStage,ground=(await go('render.preview',{assetId:old.mapId})).data
 const style=(await go('style_profile.export')).profile
 const preview=await run('editable_asset.preview',{data:archive.toString('base64')})
 assert.deepEqual(decode(img(preview.result)),decode(native))
 const restored=await go('editable_asset.restore',{data:archive.toString('base64'),fingerprint:preview.result.fingerprint,expectedVersion:preview.version}),assetId=restored.assetId
 const restoredMeta=(await go('asset.inspect',{assetId})).asset
 assert.ok(restoredMeta.layers.length>=3,'Expected separately named editable material layers')
 const layerSamples=await Promise.all(restoredMeta.layers.map(async l=>({id:l.id,name:l.name,rgbaSha:digest(decode(img(await go('render.preview',{assetId,layerId:l.id}))).data)})))
 const raster=decode(native),anchor=[36,42],position=[240,219],footprint={dx:0,dy:-4,width:58,height:8}
 await go('asset.update',{assetId,patch:{pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter',pivot:anchor.map((v,i)=>v/[raster.w,raster.h][i]),anchor:anchor.map((v,i)=>v/[raster.w,raster.h][i])}})
 assert.deepEqual(decode(img(await go('render.preview',{assetId}))),raster)
 const prop={assetId,x:position[0],y:position[1],anchor,collisionFootprints:[footprint]}
 // Retain native production environment. First prop is the supplied reviewed
 // asset so engine verification targets its authored footprint.
 const scene={mapId:old.mapId,spawn:old.spawn,blocked:old.blocked,props:[prop,...old.props]}
 const before=await go('scene.stage.preview',{assetId:world.id});put('scene-before.png',img(before))
 const evaluated=await go('scene.stage.preview',{scene}),saved=await go('scene.stage.save',{scene,name:'Reviewed isolated materials · native placement'})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,evaluated.data);put('scene-native.png',img(evaluated))
 const portable=await go('project.export_file');put('reviewed-native-scene.spriteforge',img(portable))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 const open=(tool,args)=>app.call(tool,{projectId:reopened,...args}).then(r=>r.result)
 assert.equal((await open('scene.stage.preview',{assetId:saved.assetId})).data,evaluated.data)
 for(const l of layerSamples)assert.equal(digest(decode(img(await open('render.preview',{assetId,layerId:l.id}))).data),l.rgbaSha)
 for(const target of ['godot','phaser'])put(target+'.zip',img(await open('scene.stage.export',{assetId:saved.assetId,target})))
 const g=unzipSync(readFileSync(join(out,'godot.zip'))),p=unzipSync(readFileSync(join(out,'phaser.zip'))),manifest=JSON.parse(Buffer.from(g['scene.json'])),placed=manifest.props[0]
 assert.deepEqual(placed.anchor,anchor);assert.deepEqual(placed.collisionFootprints,[footprint]);assert.deepEqual([placed.x,placed.y],position)
 assert.deepEqual(decode(Buffer.from(g[placed.image])),raster);assert.deepEqual(Buffer.from(g[placed.image]),Buffer.from(p['assets/'+placed.image]))
 const sceneRaster=decode(img(evaluated));let exact=0
 for(let y=0;y<raster.h;y++)for(let x=0;x<raster.w;x++){
  const i=(y*raster.w+x)*4;if(raster.data[i+3]!==255)continue
  const j=((y+position[1]-anchor[1])*sceneRaster.w+x+position[0]-anchor[0])*4
  assert.deepEqual(sceneRaster.data.subarray(j,j+4),raster.data.subarray(i,i+4),'Visible native placement changed a texel');exact++
 }
 assert.equal((await go('render.preview',{assetId:old.mapId})).data,ground);assert.deepEqual((await go('style_profile.export')).profile,style)
 assert.deepEqual(readFileSync(input),archive);assert.deepEqual(readFileSync(dir+'/apothecary-shelf-source.png'),source)
 const proof={native:[raster.w,raster.h],visibleBounds:bounds(raster),anchor,position,footprint,layerSamples,rgbaSha:digest(raster.data),originalSha:digest(source),archiveSha:digest(archive),nativeOpaquePlacementPixels:exact,engineAssetsExact:true,portableReopen:true,groundStyleAndSourceUnchanged:true,manualAnchorAndFootprint:true,limitations:'Controlled authored diagnostic, no new art, no automatic style or collision inference; material layers remain independently editable.'}
 put('proof.json',JSON.stringify(proof,null,2)+'\n');console.log('PASS native archive restore, editable layers, placement, full portable reopen and both exact engine assets',exact)
}finally{app.close()}
