import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
const repo=resolve(process.argv[2]??fileURLToPath(new URL('..',import.meta.url))),out=resolve(process.argv[3]??join(repo,'output/refinement-engine-proof'))
mkdirSync(out,{recursive:true})
const {studio}=await import(pathToFileURL(join(repo,'sdk.js')))
const {bitmap,bounds,decode,png}=await import(pathToFileURL(join(repo,'core/raster.js')))
const {digest}=await import(pathToFileURL(join(repo,'core/store.js')))
const {unzipSync}=createRequire(join(repo,'package.json'))('fflate')
const app=studio({database:':memory:'})
const go=(tool,o={})=>app.call(tool,o)
const version=async()=>(await go('workspace.inspect')).version
const render=async assetId=>decode(Buffer.from((await go('render.preview',{assetId})).result.data,'base64'))
const sourcePath=join(repo,'sample/asset-production-pro/pilot2/herbalist.png')
const archivePath=join(repo,'sample/asset-production-pro/pilot2/herbalist.sfasset.zip')
const source=readFileSync(sourcePath),archive=readFileSync(archivePath),native=decode(source),box=bounds(native)
const authored=JSON.parse(Buffer.from(unzipSync(archive)['asset.json']).toString('utf8'))
const enc=i=>png(i).toString('base64')
function crop(){
 const target=bitmap(box.w,box.h)
 for(let y=0;y<box.h;y++)for(let x=0;x<box.w;x++){
  const i=((y+box.y)*native.w+x+box.x)*4
  if(native.data[i+3])target.data.set(native.data.subarray(i,i+4),(y*box.w+x)*4)
 }
 return target
}
function zoom(){
 const target=bitmap(native.w*4+5,native.h*4+7)
 for(let y=0;y<native.h*4;y++)for(let x=0;x<native.w*4;x++){
  const i=(Math.floor(y/4)*native.w+Math.floor(x/4))*4
  if(native.data[i+3])target.data.set(native.data.subarray(i,i+4),((y+3)*target.w+x+2)*4)
 }
 return target
}
try{
 // Native source is restored, not re-authored. Original archive & PNG untouched.
 const sourcePreview=await go('editable_asset.preview',{data:archive.toString('base64')})
 const restored=await go('editable_asset.restore',{data:archive.toString('base64'),fingerprint:sourcePreview.result.fingerprint,expectedVersion:sourcePreview.version})
 const originalId=restored.result.assetId
 assert.deepEqual(await render(originalId),native)
 const expected=crop(),k=4
 let approxId,exactId
 for(const stage of ['grid','approx_grid']){
  const target=zoom()
  if(stage==='approx_grid'){
   const i=native.data.findIndex((v,j)=>j%4===3&&v===255)>>2,x=i%native.w,y=Math.floor(i/native.w)
   target.data[((y*k+4)*target.w+x*k+3)*4]^=1
  }
  const data=enc(target),prefix='pixel_refinement.'+stage+'_'
  const inspect=await go(prefix+'inspect',{data}),candidate=inspect.result.candidates.find(c=>c.scale===4)
  assert.ok(candidate)
  const req={data,candidate,expectedVersion:inspect.version},preview=await go(prefix+'preview',req)
  assert.equal(preview.result.outputSha256,digest(expected.data))
  const made=await go(prefix+'create_copy',{...req,fingerprint:preview.result.fingerprint,name:'Herbalist '+stage,...(stage==='approx_grid'?{acknowledgeLoss:true}:{})})
  if(stage==='grid')exactId=made.result.assetId;else approxId=made.result.assetId
 }
 const damaged=await render(approxId),protectedIndices=[]
 let badIndex=-1
 for(let i=0;i<damaged.w*damaged.h;i++){
  const a=damaged.data[i*4+3];if(a>0&&a<255)protectedIndices.push(i);if(a===0&&badIndex<0)badIndex=i
 }
 assert.equal(protectedIndices.length,165);damaged.data.set([229,17,77,79],badIndex*4)
 const data=enc(damaged),req={data,protectedIndices,action:'remove-partial',indices:[badIndex],expectedVersion:await version()}
 const clean=await go('pixel_refinement.diagnostic_preview',req)
 const made=await go('pixel_refinement.diagnostic_create_copy',{...req,fingerprint:clean.result.fingerprint,name:'Herbalist reviewed native cleanup'})
 const cleanId=made.result.assetId
 const q={assetId:cleanId,maxColors:20,pinnedColors:['#de9b70','#a4c7b8','#503c42'],expectedVersion:await version()}
 const palette=await go('pixel_refinement.palette_preview',q)
 assert.equal(palette.result.metrics.sourceColors,27);assert.equal(palette.result.metrics.outputColors,20)
 const final=await go('pixel_refinement.palette_create_copy',{...q,fingerprint:palette.result.fingerprint,name:'Herbalist reviewed palette'})
 const finalId=final.result.assetId,refined=await render(finalId),finalHash=digest(refined.data)
 // PNG input does not carry gameplay metadata. Reattach original authored
 // gameplay geometry explicitly, translated by recorded native crop origin.
 const pivot=authored.pivot.map((v,i)=>v*[native.w,native.h][i]-[box.x,box.y][i])
 const anchor=authored.anchor.map((v,i)=>v*[native.w,native.h][i]-[box.x,box.y][i])
 const collision={...authored.collision,x:authored.collision.x-box.x,y:authored.collision.y-box.y}
 await go('asset.update',{assetId:finalId,patch:{pivot:pivot.map((v,i)=>v/[box.w,box.h][i]),anchor:anchor.map((v,i)=>v/[box.w,box.h][i]),collision,pixelScale:1}})
 assert.equal(digest((await render(finalId)).data),finalHash);assert.deepEqual(await render(originalId),native)
 assert.deepEqual(readFileSync(sourcePath),source);assert.deepEqual(readFileSync(archivePath),archive)
 const single=await go('export.reusable_asset',{assetId:finalId}),pack=await go('export.reusable_pack',{assetIds:[originalId,finalId]})
 const exported=Buffer.from(single.result.data,'base64'),packed=Buffer.from(pack.result.data,'base64')
 writeFileSync(join(out,'herbalist-refined-asset.zip'),exported);writeFileSync(join(out,'herbalist-comparison-pack.zip'),packed)
 for(const [name,bytes] of Object.entries(unzipSync(packed))){
  const target=join(out,'pack',name);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,bytes)
 }
 const meta=single.result.metadata,src=JSON.parse(readFileSync(join(out,'pack/01/asset.json')))
 assert.deepEqual(meta.pivot,pivot);assert.deepEqual(meta.collision,collision)
 assert.equal(meta.sha256.rgba,finalHash);assert.equal(meta.width,58);assert.equal(meta.height,57)
 assert.equal(meta.alpha.partial,165);assert.equal(meta.palette.colors.length,20)
 assert.deepEqual(src.pivot,authored.pivot.map((v,i)=>v*[native.w,native.h][i]));assert.deepEqual(src.collision,authored.collision)
 const asset=await go('editable_asset.export',{assetId:finalId}),project=await go('project.export_file')
 writeFileSync(join(out,'herbalist-refined.sfasset.zip'),Buffer.from(asset.result.data,'base64'))
 writeFileSync(join(out,'herbalist-refinement.spriteforge'),Buffer.from(project.result.data,'base64'))
 const opened=await go('project.import_file',{data:project.result.data})
 assert.equal(digest(decode(Buffer.from((await go('render.preview',{assetId:finalId,projectId:opened.result.id})).result.data,'base64')).data),finalHash)
 writeFileSync(join(out,'proof.json'),JSON.stringify({sourcePngSha256:digest(source),sourceArchiveSha256:digest(archive),sourceNative:[native.w,native.h],sourcePivot:src.pivot,sourceCollision:src.collision,crop:box,finalNative:[meta.width,meta.height],finalPivot:meta.pivot,finalCollision:meta.collision,sourceUnmodified:true,metadataExplicitlyReattached:true,finalSha256:finalHash,paletteMetrics:palette.result.metrics,partialAlpha:meta.alpha.partial,portableReopen:true},null,2))
 console.log('PASS: authored source and refined native game-ready reusable pack',finalHash,pivot,collision)
}finally{app.close()}
