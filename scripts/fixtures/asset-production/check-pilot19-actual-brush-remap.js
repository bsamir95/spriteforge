import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {decode,bitmap,blit,resize,png,color} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'/tmp/pilot19-brush-remap');await mkdir(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Cool weathered timber brush'})).result.id
const call=async(tool,args={})=>(await app.call(tool,{projectId,...args})),go=async(tool,args={})=>(await call(tool,args)).result
const W=(n,b)=>writeFile(join(out,n),b)
try{
 const filename='sample/asset-production-pro/pilot18-cart/Quiet-oak-grain.sfbrush.json',original=await readFile(filename),data=original.toString('base64')
 const palette=['#423e39','#6f6758','#8b8271','#b6ad94','#d2c9b3','#5c6261','#788b60']
 await go('style.update',{patch:{name:'Cool weathered wood',palette,locked:true,tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter',lighting:'Upper left light'}})
 const i=await go('material_brush_preset.inspect_file',{data});assert.equal(i.sourceColors.length,3)
 const mapping=[{from:'#79563f',to:'#6f6758'},{from:'#8d6849',to:'#8b8271'},{from:'#b58c5e',to:'#b6ad94'}]
 const v=(await call('workspace.inspect')).version
 await assert.rejects(()=>call('material_brush_preset.import',{data}))
 const p=await go('material_brush_preset.remap_preview',{data,mapping,name:'Weathered grain'})
 assert.equal((await call('workspace.inspect')).version,v)
 const row=await go('material_brush_preset.remap_import',{data,mapping,name:'Weathered grain',expectedVersion:v,fingerprint:p.fingerprint})
 const prefix=await go('render.preview',{assetId:row.assetId});assert.equal(prefix.data,p.after)
 await W('remapped-brush.sfbrush.json',Buffer.from((await go('material_brush_preset.export',{presetId:row.preset.id})).data,'base64'))
 await W('brush-before.png',Buffer.from(p.before,'base64'));await W('brush-after.png',Buffer.from(p.after,'base64'))
 const asset=(await go('asset.create',{name:'Weathered wooden panel',width:36,height:24,category:'Native brush tests'})).asset,assetId=asset.id,layerId=asset.layers[0].id
 const polygon=(c,points)=>({kind:'polygon',filled:true,color:c,points})
 const stroke=(c,points)=>({kind:'pencil',color:c,points})
 const ops=[polygon('#423e39',[[2,6],[6,3],[31,4],[34,7],[33,19],[29,21],[5,20],[2,17]]),
  polygon('#6f6758',[[3,7],[7,4],[30,5],[33,8],[32,18],[28,20],[6,19],[3,16]]),
  polygon('#8b8271',[[4,7],[7,5],[29,5],[31,8],[30,17],[28,18],[7,18],[4,16]]),
  stroke('#b6ad94',[[5,7],[7,6],[23,6]]),stroke('#6f6758',[[6,16],[28,17]])]
 await go('workflow.batch',{steps:ops.map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))})
 const before=Buffer.from((await go('render.preview',{assetId})).data,'base64')
 await go('selection.create_mask',{assetId,mode:'rectangle',x:5,y:7,width:25,height:10})
 const args={presetId:row.preset.id,assetId,layerId,points:[[9,10],[20,12],[27,11]]}
 const revision=(await call('workspace.inspect')).version,bReview=await go('material_brush_preset.preview',args)
 assert.ok(bReview.metrics.changedPixels>0);await go('material_brush_preset.apply',{...args,expectedVersion:revision,fingerprint:bReview.fingerprint})
 const after=Buffer.from((await go('render.preview',{assetId})).data,'base64');assert.equal(after.toString('base64'),bReview.after)
 assert.deepEqual(await readFile(filename),original)
 await W('panel-before.png',before);await W('panel-after.png',after)
 const images=[decode(Buffer.from(p.before,'base64')),decode(Buffer.from(p.after,'base64')),decode(before),decode(after)]
 const board=bitmap(90,32);board.data.fill(Buffer.from(color('#788b60')))
 blit(board,images[0],2,2);blit(board,images[1],2,12);blit(board,images[2],17,4);blit(board,images[3],54,4)
 await W('remap-comparison-4x.png',png(resize(board,360,128)))
 await W('remap-study.spriteforge',Buffer.from((await go('project.export_file')).data,'base64'))
 await W('remap-proof.json',JSON.stringify({mapping,changedBrushPixels:p.metrics.changedPixels,changedPanelPixels:bReview.metrics.changedPixels,sourceFileExact:true,previewExact:true,lockedPalette:true,oldImportRejected:true},null,2))
 console.log({brush:p.metrics,panel:bReview.metrics.changedPixels})
}finally{app.close()}
