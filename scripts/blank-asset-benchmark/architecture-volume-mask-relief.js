// Reuse reviewed native material masks as local plane membership. No manual label layer.
import assert from 'node:assert/strict'
import {studio} from '../../sdk.js'
import {bitmap,decode,png,resize,blit} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const profile=JSON.parse(readFileSync(join(root,'scripts/blank-asset-benchmark/profile.json')))
const native=join(root,'sample/blank-asset-benchmark/architecture')
const prior=join(root,'sample/material-relief-plane-pilot')
const ramp=['#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0']
const bytes=s=>Buffer.from(s,'base64')
const ras=s=>decode(bytes(s))
export async function runMaskPlaneProof(out){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'})
 try{
  const projectId=(await app.call('project.create',{name:'Castle volume · existing region masks'})).result.id
  const full=(t,args={})=>app.call(t,{projectId,...args}),go=async(t,args={})=>(await full(t,args)).result
  await go('style.update',{patch:profile})
  const data=readFileSync(join(native,'castle.sfasset.zip')).toString('base64'),preview=await full('editable_asset.preview',{data})
  const sourceId=(await go('editable_asset.restore',{data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})).assetId
  const original=bytes((await go('render.preview',{assetId:sourceId})).data)
  assert.deepEqual(original,readFileSync(join(native,'castle.png')))
  const assetId=(await go('asset.duplicate',{assetId:sourceId,name:'Castle · named plane study'})).assetId
  const a=(await go('asset.inspect',{assetId})).asset,layerId=a.layers[1].id
  const before=decode(original),maskProofs=[],ids=[]
  const select=async(x,y,width,height)=>go('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
  // Broader manually reviewed front/side masks encompass the sparse height
  // patch. Exact topmost stone filters avoid windows/overlay and are separately reviewed.
  for(const [name,x,w] of [['Keep front stone plane',77,7],['Keep right stone plane',84,6]]){
   await select(x,29,w,20)
   const recipe={assetId,layerIds:[layerId],colors:ramp,ownership:'topmost',combine:'intersect'}
   const q=await full('material_masks.preview',recipe)
   assert.ok(q.result.selectedPixels>0)
   const m=await go('material_masks.save',{...recipe,name,fingerprint:q.result.fingerprint,expectedVersion:q.version})
   ids.push(m.maskId)
   maskProofs.push({name,mask:bytes(q.result.mask),pixels:q.result.selectedPixels})
  }
  const beforeMasks=(await go('material_masks.list',{assetId})).masks
  await select(0,0,before.w,before.h)
  const guide=await go('asset.create',{name:'Reviewed local-height field; no label raster',width:before.w,height:before.h})
  const guideLayerId=guide.asset.layers[0].id
  assert.equal(guide.asset.layers.length,1)
  const write=async file=>{
   const image=decode(readFileSync(join(prior,file)))
   await go('canvas.write_region',{assetId:guide.assetId,layerId:guideLayerId,x:0,y:0,width:before.w,height:before.h,rgba:image.data.toString('base64')})
   return image
  }
  const flat=await write('castle-height.png')
  const recipe={assetId,layerId,guideAssetId:guide.assetId,guideLayerId,guidePlaneMaskIds:ids,baseColors:ramp,ramp,light:'top-left',depth:6,radius:1,maxSteps:1,threshold:8}
  const legacy=await go('material_relief.preview',{...recipe,guidePlaneMaskIds:undefined})
  const mapped=await full('material_relief.preview',recipe)
  const reverse=await full('material_relief.preview',{...recipe,guidePlaneMaskIds:[...ids].reverse()})
  assert.equal(mapped.result.fingerprint,reverse.result.fingerprint)
  assert.equal(legacy.metrics.changedPixels,30);assert.equal(mapped.result.metrics.changedPixels,0)
  assert.deepEqual(decode(bytes(mapped.result.after)).data,before.data)
  assert.deepEqual(bytes(legacy.after),readFileSync(join(prior,'castle-legacy-false-relief.png')))
  assert.deepEqual(bytes(mapped.result.after),readFileSync(join(prior,'castle-segmented-flat.png')))
  const slope=await write('castle-segmented-slope-guide.png')
  const q=await full('material_relief.preview',recipe)
  assert.equal(q.result.metrics.changedPixels,75)
  assert.deepEqual(bytes(q.result.after),readFileSync(join(prior,'castle-segmented-slope.png')))
  await go('material_relief.apply',{...recipe,expectedVersion:q.version,fingerprint:q.result.fingerprint})
  const after=bytes((await go('render.preview',{assetId})).data)
  assert.deepEqual(after,bytes(q.result.after))
  assert.deepEqual((await go('material_masks.list',{assetId})).masks,beforeMasks)
  assert.deepEqual(ras((await go('render.preview',{assetId:guide.assetId,layerId:guideLayerId})).data).data,slope.data)
  const read=async id=>bytes((await go('render.preview',{assetId:id})).data)
  await go('history.undo');assert.deepEqual(await read(assetId),original)
  await go('history.redo');assert.deepEqual(await read(assetId),after)
  assert.deepEqual(await read(sourceId),original)
  const portable=(await go('project.export_file')).data,project=(await app.call('project.import_file',{data:portable})).result.id
  assert.equal((await app.call('render.preview',{projectId:project,assetId})).result.data,q.result.after)
  assert.deepEqual((await app.call('material_masks.list',{projectId:project,assetId})).result.masks,beforeMasks)
  const proof=bitmap(before.w*3+12,before.h);blit(proof,before,0,0);blit(proof,decode(bytes(legacy.after)),before.w+6,0);blit(proof,decode(bytes(mapped.result.after)),before.w*2+12,0)
  const files={'castle-source.png':original,'castle-legacy-false-relief.png':bytes(legacy.after),'castle-named-flat.png':bytes(mapped.result.after),'castle-named-slope.png':after,'height-flat.png':png(flat),'height-slope.png':png(slope),'front-mask.png':maskProofs[0].mask,'right-mask.png':maskProofs[1].mask,'comparison-1x.png':png(proof),'comparison-3x.png':png(resize(proof,proof.w*3,proof.h*3)),'named-plane-study.spriteforge':bytes(portable)}
  for(const [name,b] of Object.entries(files))writeFileSync(join(out,name),b)
  const report={scope:'Actual benchmark castle, native authored local heights and existing reviewed target material masks; not physical volume or normal inference.',maskPixels:maskProofs.map(m=>m.pixels),opaqueHeightPixels:mapped.result.metrics.guideOpaquePixels,planeCount:mapped.result.metrics.planeCount,planeBoundaryPixels:mapped.result.metrics.planeBoundaryPixels,manualGrayscaleLabelLayers:0,legacyFalseChanges:legacy.metrics.changedPixels,namedFalseChanges:mapped.result.metrics.changedPixels,validSlopeChanges:q.result.metrics.changedPixels,priorGrayscaleResultExact:true,canonicalOrderFingerprintExact:true,targetMasksUnchanged:true,guideUnchanged:true,sourceUnchanged:true,undoRedoExact:true,portableExact:true,artisticScore:null}
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');return report
 }finally{app.close()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)console.log(await runMaskPlaneProof(resolve(process.argv[2]??'sample/material-relief-mask-plane-pilot')))
