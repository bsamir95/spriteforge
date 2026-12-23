import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize,color} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'/tmp/pilot18-market-cart')
const app=studio({database:':memory:'}),W=(n,b)=>writeFile(join(out,n),b)
try{
 const ids=JSON.parse(await readFile(join(out,'base-ids.json'),'utf8')),projectId=(await app.call('project.import_file',{data:(await readFile(join(out,'base.spriteforge'))).toString('base64')})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result,rev=async()=>(await app.call('workspace.inspect',{projectId})).version
 const {assetId,base,sourceAssetId,sourceLayerId,colors:C}=ids
 const render=async(layerId)=>Buffer.from((await go('render.preview',{assetId,...(layerId?{layerId}:{})})).data,'base64')
 const baseLayers=(await go('asset.inspect',{assetId})).asset.layers.map(l=>l.id)
 const original=Object.fromEntries(await Promise.all(baseLayers.map(async l=>[l,(await render(l)).toString('base64')])))
 const canopy=(rounded)=>({contours:[{start:[7,17],closed:true,segments:[
  {kind:'cubic',control1:rounded?[13,6]:[12,3],control2:rounded?[25,5]:[23,1],to:[35,7]},
  {kind:'cubic',control1:[47,7],control2:[57,11],to:[64,19]},
  {kind:'line',to:[59,23]},{kind:'line',to:[54,24]},{kind:'line',to:[50,22]},
  {kind:'line',to:[45,24]},{kind:'line',to:[40,22]},{kind:'line',to:[35,24]},
  {kind:'line',to:[30,22]},{kind:'line',to:[25,23]},{kind:'line',to:[20,21]},
  {kind:'line',to:[15,22]},{kind:'line',to:[10,21]},{kind:'line',to:[7,17]}
 ]}],fill:C.cloth,stroke:{color:C.ink,startWidth:1,endWidth:1}})
 const make=async(extra,recipe)=>{
  const expectedVersion=await rev(),args={assetId,...extra,...recipe,expectedVersion},p=await go('native_contour.preview',args)
  assert.equal(await rev(),expectedVersion)
  const r=await go('native_contour.apply',{...args,fingerprint:p.fingerprint})
  assert.equal((await render()).toString('base64'),p.data)
  assert.equal((await render(r.layerId)).toString('base64'),p.layerData)
  return {r,p}
 }
 const first=await make({name:'Editable canvas roof silhouette'},canopy(false)),lid=first.r.layerId,old=await render()
 await W('canopy-initial.png',old)
 const inspect=await go('native_contour.inspect',{assetId,layerId:lid});assert.equal(inspect.editable,true)
 const second=await make({layerId:lid},canopy(true)),edited=await render()
 assert.equal(second.r.layerId,lid)
 for(const l of baseLayers)assert.equal((await render(l)).toString('base64'),original[l])
 await W('canopy-reedited.png',edited)
 await go('history.undo');assert.deepEqual(await render(),old);await go('history.redo');assert.deepEqual(await render(),edited)
 // Material planes on a separate editable layer; modifying roof afterward will
 // deliberately not auto-transform these artist-authored highlights.
 const details=(await go('layer.create',{assetId,name:'Canvas roof folds and rim'})).layerId
 const p=(c,points)=>({kind:'polygon',filled:true,color:C[c],points}),l=(c,...points)=>({kind:'pencil',color:C[c],points})
 const strokes=[
  p('clothL',[[9,17],[14,12],[22,9],[30,8],[36,9],[29,11],[24,15],[20,20],[14,20]]),
  p('clothL',[[30,10],[36,8],[43,9],[49,12],[52,18],[49,21],[45,22],[42,20],[40,16],[36,12]]),
  p('clothD',[[49,12],[55,15],[61,19],[57,22],[53,22],[51,18]]),
  p('linenD',[[22,11],[26,10],[23,14],[22,18],[25,21],[21,21],[19,19],[20,15]]),
  p('linen',[[28,10],[31,10],[35,12],[38,16],[39,22],[36,21],[34,15],[31,12]]),
  l('clothH',[11,16],[16,12],[22,10],[27,9]),l('clothH',[35,9],[41,10],[45,12]),
  l('clothD',[10,20],[15,21],[20,20],[25,22],[30,21],[35,23],[40,21],[45,23],[50,21],[54,23],[59,22]),
  l('clothH',[14,21],[18,21]),l('linenD',[34,22],[36,22]),l('clothL',[44,22],[46,22])
 ]
 await go('workflow.batch',{steps:strokes.map(o=>({tool:'draw.stroke',args:{assetId,layerId:details,...o}}))})
 const beforePreset=await render()
 const maskArgs={assetId,layerIds:[base],colors:[C.wood,C.woodD,C.woodL,C.woodH,C.grain]}
 const mp=await go('material_masks.preview',maskArgs),mrev=await rev()
 const savedMask=await go('material_masks.save',{...maskArgs,name:'Cart oak body',fingerprint:mp.fingerprint,expectedVersion:mrev})
 await go('material_masks.activate',{assetId,maskId:savedMask.maskId})
 const prePresetFile=(await go('project.export_file')).data
 const settings={baseColors:[C.wood,C.woodL,C.grain],spacing:10,rotation:0,variation:'mirror-x',seed:9,margin:0}
 const sr={x:0,y:0,width:9,height:5}
 const saved=await go('material_brush_preset.save',{name:'Quiet oak grain',sourceAssetId,sourceLayerId,sourceRect:sr,settings})
 const presetId=saved.preset.id
 const target={assetId,layerId:base,points:[[18,32],[30,33],[45,35]]}
 const expectedVersion=await rev(),pReview=await go('material_brush_preset.preview',{presetId,...target,expectedVersion})
 const direct=await go('material_brush.preview',{...target,sourceAssetId,sourceLayerId,sourceRect:sr,...settings,expectedVersion});assert.equal(pReview.after,direct.after)
 assert.ok(pReview.metrics.changedPixels>0);await go('material_brush_preset.apply',{presetId,...target,expectedVersion,fingerprint:pReview.fingerprint})
 const final=await render();assert.equal(final.toString('base64'),pReview.after)
 const selected=decode(Buffer.from(mp.mask,'base64')),a=decode(beforePreset),b=decode(final)
 for(let i=0;i<a.data.length;i+=4){assert.equal(a.data[i+3],b.data[i+3]);if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i))assert.equal(selected.data[i+3],255)}
 const exported=await go('material_brush_preset.export',{presetId});await W('Quiet-oak-grain.sfbrush.json',Buffer.from(exported.data,'base64'))
 // The portable recipe must carry exact source pixels into a different
 // project that has no original texture source asset.
 const portableId=(await app.call('project.import_file',{data:prePresetFile})).result.id
 const pg=async(tool,args={})=>(await app.call(tool,{projectId:portableId,...args})).result
 await pg('asset.delete',{assetId:sourceAssetId})
 const imported=await pg('material_brush_preset.import',{data:exported.data})
 assert.notEqual(imported.assetId,sourceAssetId)
 const iv=(await app.call('workspace.inspect',{projectId:portableId})).version
 const savedPreview=await pg('material_brush_preset.preview',{presetId:imported.preset.id,...target,expectedVersion:iv})
 assert.equal(savedPreview.after,pReview.after)
 await pg('material_brush_preset.apply',{presetId:imported.preset.id,...target,expectedVersion:iv,fingerprint:savedPreview.fingerprint})
 assert.equal((await pg('render.preview',{assetId})).data,final.toString('base64'))
 await W('cart-portable-brush-replay.spriteforge',Buffer.from((await pg('project.export_file')).data,'base64'))
 await W('cart-final.png',final)
 const board=bitmap(76*3,60);board.data.fill(Buffer.from(color(C.ground)));for(const [i,v] of [old,edited,final].entries())blit(board,decode(v),i*76,0)
 await W('cart-shape-and-finish-3x.png',png(resize(board,board.w*3,board.h*3)))
 const arc=await go('editable_asset.export',{assetId}),file=await go('project.export_file')
 await W('cart.sfasset.zip',Buffer.from(arc.data,'base64'));await W('cart-editable.spriteforge',Buffer.from(file.data,'base64'))
 const pid=(await app.call('project.import_file',{data:file.data})).result.id,rest=(await app.call('native_contour.inspect',{projectId:pid,assetId,layerId:lid})).result
 assert.equal(rest.editable,true);assert.deepEqual(rest.recipe,canopy(true));assert.equal((await app.call('material_brush_preset.get',{projectId:pid,presetId})).result.preset.status,'ready')
 assert.equal((await app.call('render.preview',{projectId:pid,assetId})).result.data,final.toString('base64'))
 await W('cart-proof.json',JSON.stringify({assetId,contourLayerId:lid,otherLayersExact:true,contourChangedPixels:second.p.metrics.changedPixels,woodPresetChangedPixels:pReview.metrics.changedPixels,initialNativePreviewExact:true,updatedNativePreviewExact:true,maskPixels:savedMask.selectedPixels,undoRedoExact:true,portableReopen:true,crossProjectPresetExact:true,presetRecipe:settings},null,2))
 console.log({contourChangedPixels:second.p.metrics.changedPixels,woodPresetChangedPixels:pReview.metrics.changedPixels,maskPixels:savedMask.selectedPixels})
}finally{app.close()}
