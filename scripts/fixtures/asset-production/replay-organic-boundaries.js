import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
import {createHash} from 'node:crypto'

const input=resolve(process.argv[2]??'sample/asset-production-pro/pilot9-forest-materials')
const output=resolve(process.argv[3]??'output/pilot9-boundaries')
const desertBaseline=resolve(process.argv[4]??'output/pilot8-proof')
const selected=JSON.parse(await readFile(join(input,'boundary-settings.json'),'utf8'))
await mkdir(output,{recursive:true})
const write=(name,data)=>writeFile(join(output,name),data)
const bytes=s=>Buffer.from(s,'base64')
const sha=b=>createHash('sha256').update(b).digest('hex')
const app=studio({database:':memory:'})
const run=(projectId,tool,args={})=>app.call(tool,{projectId,...args})
const call=async(projectId,tool,args={})=>(await run(projectId,tool,args)).result
function compare(a,b){
 a=decode(bytes(a));b=decode(bytes(b))
 assert.equal(a.w,b.w);assert.equal(a.h,b.h)
 let changed=0
 for(let i=0;i<a.data.length;i+=4)if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i))changed++
 const board=bitmap(a.w*2+8,a.h)
 blit(board,a,0,0);blit(board,b,a.w+8,0)
 return {changed,board:png(board)}
}
async function compareMaps(id,baseTiles,grid,settings,tag){
 const v=(await run(id,'workspace.inspect')).version
 const baseline=await call(id,'tileset.preview',{baseTiles,grid})
 const next=await run(id,'tileset.preview',{baseTiles:{...baseTiles,boundary:settings},grid})
 assert.equal(next.version,v);assert.equal(next.result.validation.seams,0)
 assert.ok(next.result.tileset.authored.boundary)
 assert.deepEqual(next.result.map.grid,grid)
 assert.deepEqual(next.result.map.cells,baseline.map.cells,'Canonical placement/variant selection unchanged')
 assert.deepEqual(next.result,(await call(id,'tileset.preview',{baseTiles:{...baseTiles,boundary:settings},grid})))
 const summary=compare(baseline.data,next.result.data);assert.ok(summary.changed>0)
 await write(tag+'-before.png',bytes(baseline.data));await write(tag+'-after.png',bytes(next.result.data));await write(tag+'-compare.png',summary.board)
 const {assetId}=await call(id,'tileset.save',{baseTiles:{...baseTiles,boundary:settings},grid,name:tag+' organic boundary'})
 const reopened=await call(id,'tileset.preview',{assetId})
 assert.deepEqual(reopened,next.result)
 const pack=await call(id,'tileset.export',{assetId})
 await write(tag+'-tileset.zip',bytes(pack.data))
 const inserted=await call(id,'tileset.import',{data:pack.data})
 assert.deepEqual((await call(id,'tileset.preview',{assetId:inserted.assetId})),reopened)
 return {assetId,before:baseline.map,after:next.result.map,contract:next.result.tileset.authored,validation:next.result.validation,changed:summary.changed}
}
try{
 const desertProof=JSON.parse(await readFile(join(desertBaseline,'proof.json'),'utf8'))
 const oldProof=JSON.parse(await readFile('sample/asset-production-pro/pilot7-desert/proof.json','utf8'))
 const desertId=(await app.call('project.import_file',{data:(await readFile(join(desertBaseline,'varied-courtyard.spriteforge'))).toString('base64')})).result.id
 const fullBefore=await call(desertId,'scene.stage.preview',{assetId:desertProof.sceneId})
 assert.equal(sha(bytes(fullBefore.data)),desertProof.sceneSha)
 const ds={foregroundAssetId:oldProof.records.flagstone.assetId,backgroundAssetId:oldProof.records.sand.assetId,variants:true,
  foregroundVariantAssetIds:desertProof.restored.filter(v=>v.material==='foreground').map(v=>v.assetId),
  backgroundVariantAssetIds:desertProof.restored.filter(v=>v.material==='background').map(v=>v.assetId)}
 const desert=await compareMaps(desertId,ds,oldProof.grid,selected.desert,'desert')
 const scene={...fullBefore.scene,mapId:desert.assetId}
 const draft=await run(desertId,'scene.stage.preview',{scene})
 const {assetId:sceneId}=await call(desertId,'scene.stage.save',{scene,name:'Saffron Courtyard · organic material border',expectedVersion:draft.version})
 const fullAfter=await call(desertId,'scene.stage.preview',{assetId:sceneId})
 assert.deepEqual(fullAfter.scene.props,fullBefore.scene.props)
 assert.deepEqual(fullAfter.scene.spawn,fullBefore.scene.spawn)
 assert.equal((await call(desertId,'scene.stage.preview',{assetId:desertProof.sceneId})).data,fullBefore.data)
 const sceneDiff=compare(fullBefore.data,fullAfter.data)
 await write('desert-scene-before.png',bytes(fullBefore.data));await write('desert-scene-after.png',bytes(fullAfter.data));await write('desert-scene-compare.png',sceneDiff.board)
 for(const type of ['godot','phaser'])await write('desert-scene-'+type+'.zip',bytes((await call(desertId,'scene.stage.export',{assetId:sceneId,target:type})).data))
 const desertFile=await call(desertId,'project.export_file')
 await write('desert-organic.spriteforge',bytes(desertFile.data))
 const reDesert=(await app.call('project.import_file',{data:desertFile.data})).result.id
 assert.equal((await call(reDesert,'scene.stage.preview',{assetId:sceneId})).data,fullAfter.data)
 // New forest art. Restore actual editable source archives, not just images.
 const forestId=(await app.call('project.create',{name:'Moss Ridge · original rocky forest terrain'})).result.id
 const manifest=JSON.parse(await readFile(join(input,'forest-manifest.json'),'utf8'))
 await call(forestId,'style.update',{patch:{name:'Moss Ridge',palette:manifest.palette,locked:true,pixelScale:1,worldScale:32,tileSize:32}})
 const ids={}
 for(const [role,names] of Object.entries(manifest.materials)){
  ids[role]=[]
  for(const name of names){
   const archive=await readFile(join(input,name+'.sfasset.zip'))
   const p=await run(forestId,'editable_asset.preview',{data:archive.toString('base64')})
   assert.deepEqual(bytes(p.result.data),await readFile(join(input,name+'.png')))
   const a=await call(forestId,'editable_asset.restore',{data:archive.toString('base64'),fingerprint:p.result.fingerprint,expectedVersion:p.version})
   assert.equal((await call(forestId,'render.preview',{assetId:a.assetId})).data,p.result.data)
   ids[role].push(a.assetId)
  }
 }
 // A separate unseen map with narrowing meanders, branching lane and a small
 // enclosed island. Geometry is still authored in integer tile cells.
 const grid=Array.from({length:22},(_,y)=>Array.from({length:30},(_,x)=>{
   const center=14+5*Math.sin(y*.27)
   const width=2.8+.55*Math.sin(y*.46)
   const main=Math.abs(x-center)<width
   const branch=x<center+1&&Math.abs(y-(8+x*.16))<2.1
   const clearing=(x-23)**2+(y-15)**2<12 && (x-23)**2+(y-15)**2>1.2
   return main||branch||clearing?'1':'0'
 }).join(''))
 const fs={foregroundAssetId:ids.foreground[0],backgroundAssetId:ids.background[0],foregroundVariantAssetIds:ids.foreground.slice(1),backgroundVariantAssetIds:ids.background.slice(1),variants:true}
 const forest=await compareMaps(forestId,fs,grid,selected.forest,'forest')
 const forestFile=await call(forestId,'project.export_file')
 await write('forest-organic.spriteforge',bytes(forestFile.data))
 const reForest=(await app.call('project.import_file',{data:forestFile.data})).result.id
 assert.deepEqual((await call(reForest,'tileset.preview',{assetId:forest.assetId})).map,forest.after)
 await write('proof.json',JSON.stringify({desert,forest,sceneId,sceneBeforeSha:desertProof.sceneSha,sceneAfterSha:sha(bytes(fullAfter.data)),sceneChangedPixels:sceneDiff.changed,forestSources:ids,settings:selected,originalSceneUnchanged:true,projectReopen:true,zipRoundtrip:true},null,2)+'\n')
 console.log(JSON.stringify({desertChanged:desert.changed,forestChanged:forest.changed,sceneChanged:sceneDiff.changed,desertSeams:desert.validation.seams,forestSeams:forest.validation.seams,exact:true}))
}finally{app.close()}
