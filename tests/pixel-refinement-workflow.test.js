import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {performance} from 'node:perf_hooks'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {bitmap,bounds,decode,png} from '../core/raster.js'
import {digest} from '../core/store.js'
import {detectNativePixelGrid,unzoomExactPixelGrid} from '../core/pixel-grid-refinement.js'
// Original authored SpriteForge asset, not a generated/AI reference. Only
// deliberately introduced fixture corruption is synthetic; ground truth fixed.
const sourcePath=new URL('../sample/asset-production-pro/pilot2/herbalist.png',import.meta.url)
const source=readFileSync(sourcePath),nativeOriginal=decode(source)
const encode=b=>png(b).toString('base64')
function cropped(image){
 const b=bounds(image),out=bitmap(b.w,b.h)
 for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++){
   const i=((b.y+y)*image.w+b.x+x)*4
   if(image.data[i+3])out.data.set(image.data.subarray(i,i+4),(y*b.w+x)*4)
 }
 return out
}
function zoom(image,k,{w=image.w*k+5,h=image.h*k+7,x=2,y=3}={}){
 const out=bitmap(w,h)
 assert.ok(x+image.w*k<=w&&y+image.h*k<=h)
 for(let yy=0;yy<image.h*k;yy++)for(let xx=0;xx<image.w*k;xx++){
   const i=(Math.floor(yy/k)*image.w+Math.floor(xx/k))*4
   if(image.data[i+3])out.data.set(image.data.subarray(i,i+4),((yy+y)*w+xx+x)*4)
 }
 return out
}
const rgbAt=(image,i)=>'#'+image.data.subarray(i*4,i*4+3).toString('hex')
const alphas=image=>Array.from({length:image.w*image.h},(_,i)=>image.data[i*4+3])
test('real authored herbalist: reviewed exact/approx native recovery, selective alpha cleanup, shared palette, game-ready export and editable reopen',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const go=(tool,o={})=>app.call(tool,o)
 const version=async()=>(await go('workspace.inspect')).version
 const render=async(assetId,projectId)=>decode(Buffer.from((await go('render.preview',{assetId,...(projectId?{projectId}:{})})).result.data,'base64'))
 const expected=cropped(nativeOriginal),originalHash=digest(expected.data)
 assert.deepEqual([expected.w,expected.h],[58,57])
 const exactInput=zoom(nativeOriginal,4),exactData=encode(exactInput)
 const phases=['grid','approx_grid']
 let exactId,approxId
 for(const phase of phases){
   const input=bitmap(exactInput.w,exactInput.h);input.data.set(exactInput.data)
   if(phase==='approx_grid'){
     const i=nativeOriginal.data.findIndex((v,j)=>j%4===3&&v===255)>>2
     const x=i%nativeOriginal.w,y=Math.floor(i/nativeOriginal.w)
     // One deliberately damaged pixel inside a 4×4 opaque block, still majority exact.
     input.data[((y*4+4)*input.w+x*4+3)*4]^=1
     assert.equal((await go('pixel_refinement.grid_inspect',{data:encode(input)})).result.status,'abstain')
   }
   const data=encode(input),v=await version(),prefix='pixel_refinement.'+phase+'_'
   const inspect=await go(prefix+'inspect',{data})
   assert.equal(inspect.version,v);assert.equal(inspect.result.status,'ambiguous')
   const candidate=inspect.result.candidates.find(c=>c.scale===4);assert.ok(candidate)
   const request={data,candidate,expectedVersion:v}
   const preview=await go(prefix+'preview',request)
   assert.equal(preview.version,v);assert.equal(await version(),v)
   assert.equal(preview.result.outputSha256,originalHash)
   assert.deepEqual(decode(Buffer.from(preview.result.data,'base64')),expected)
   if(phase==='approx_grid'){
     assert.equal(preview.result.lossy,true);assert.equal(preview.result.canonicalReconstructionExact,false)
     assert.equal(preview.result.loss.changedPixels,1)
     await assert.rejects(go(prefix+'create_copy',{...request,fingerprint:preview.result.fingerprint}),/acknowledgeLoss/)
   }else assert.equal(preview.result.canonicalReconstructionExact,true)
   const saved=await go(prefix+'create_copy',{...request,fingerprint:preview.result.fingerprint,name:'Herbalist '+phase,
     ...(phase==='approx_grid'?{acknowledgeLoss:true}:{})})
   assert.equal(saved.version,v+1)
   const id=saved.result.assetId
   assert.equal(digest((await render(id)).data),originalHash)
   const undone=await go('history.undo');assert.equal(undone.version,saved.version+1)
   await assert.rejects(render(id),/not found/i)
   const redone=await go('history.redo');assert.equal(redone.version,undone.version+1)
   assert.equal(digest((await render(id)).data),originalHash)
   if(phase==='grid')exactId=id;else approxId=id
 }
 assert.notEqual(exactId,approxId)
 // Inject one spurious partial pixel into an otherwise transparent native
 // coordinate, protect every real authored translucent shadow pixel.
 const damaged=await render(approxId),protectedIndices=alphas(damaged).flatMap((a,i)=>a>0&&a<255?[i]:[])
 assert.equal(protectedIndices.length,165)
 const badIndex=alphas(damaged).findIndex(a=>a===0);assert.ok(badIndex>=0)
 damaged.data.set([229,17,77,79],badIndex*4)
 const data=encode(damaged),v=await version()
 const d=await go('pixel_refinement.diagnostic_inspect',{data,protectedIndices})
 assert.equal(d.version,v);assert.equal(d.result.counts.partialAlpha.total,166)
 assert.deepEqual(d.result.candidateIndices.partialAlpha,[badIndex])
 const request={data,protectedIndices,action:'remove-partial',indices:[badIndex],expectedVersion:v}
 await assert.rejects(go('pixel_refinement.diagnostic_preview',{...request,indices:[protectedIndices[0]]}),/protect/i)
 const clean=await go('pixel_refinement.diagnostic_preview',request)
 assert.equal(clean.version,v);assert.equal(clean.result.changedPixels,1)
 assert.equal(clean.result.outputSha256,originalHash)
 assert.deepEqual(decode(Buffer.from(clean.result.data,'base64')),expected)
 const savedClean=await go('pixel_refinement.diagnostic_create_copy',{...request,fingerprint:clean.result.fingerprint,name:'Herbalist reviewed native cleanup'})
 const cleanId=savedClean.result.assetId;assert.equal(savedClean.version,v+1)
 const undone=await go('history.undo');assert.equal(undone.version,savedClean.version+1)
 await assert.rejects(render(cleanId),/not found/i)
 await go('history.redo')
 assert.equal(digest((await render(cleanId)).data),originalHash)
 // Deliberately pin rare detail, mineral accent and legitimate translucent
 // shadow's source RGB; no palette snapping on prior exact/approx recovery.
 const pinnedColors=['#de9b70','#a4c7b8','#503c42']
 const pReq={assetId:cleanId,maxColors:20,pinnedColors,expectedVersion:await version()}
 const p=await go('pixel_refinement.palette_preview',pReq)
 assert.equal(p.version,pReq.expectedVersion);assert.equal(p.result.metrics.sourceColors,27)
 assert.equal(p.result.metrics.outputColors,20);assert.ok(p.result.metrics.changedPixels>0)
 const reviewed=decode(Buffer.from(p.result.data,'base64'))
 for(const c of pinnedColors)assert.ok(p.result.palette.includes(c))
 assert.deepEqual(alphas(reviewed),alphas(expected))
 for(let i=0;i<expected.w*expected.h;i++)if(expected.data[i*4+3]&&pinnedColors.includes(rgbAt(expected,i)))
   assert.equal(rgbAt(reviewed,i),rgbAt(expected,i))
 const saved=await go('pixel_refinement.palette_create_copy',{...pReq,fingerprint:p.result.fingerprint,name:'Herbalist reviewed palette'})
 const finalId=saved.result.assetId,finalHash=digest(reviewed.data)
 assert.equal(saved.version,pReq.expectedVersion+1)
 assert.equal(digest((await render(finalId)).data),finalHash)
 assert.equal(digest((await render(cleanId)).data),originalHash)
 const u=await go('history.undo');assert.equal(u.version,saved.version+1)
 await assert.rejects(render(finalId),/not found/i);await go('history.redo')
 assert.equal(digest((await render(finalId)).data),finalHash)
 const exported=await go('export.reusable_asset',{assetId:finalId})
 const files=unzipSync(Buffer.from(exported.result.data,'base64'))
 const meta=JSON.parse(Buffer.from(files['asset.json']).toString('utf8'))
 assert.equal(meta.sha256.rgba,finalHash);assert.equal(meta.width,expected.w);assert.equal(meta.height,expected.h)
 assert.deepEqual(decode(Buffer.from(files['asset.png'])),reviewed)
 assert.equal(meta.alpha.partial,protectedIndices.length)
 assert.equal(meta.palette.colors.length,20)
 assert.equal(exported.version,await version())
 const archive=await go('editable_asset.export',{assetId:finalId})
 const ap=await go('editable_asset.preview',{data:archive.result.data})
 assert.deepEqual(decode(Buffer.from(ap.result.data,'base64')),reviewed)
 const restored=await go('editable_asset.restore',{data:archive.result.data,fingerprint:ap.result.fingerprint,expectedVersion:ap.version})
 assert.equal(restored.version,ap.version+1);assert.equal(digest((await render(restored.result.assetId)).data),finalHash)
 const portable=await go('project.export_file')
 const opened=await go('project.import_file',{data:portable.result.data})
 assert.equal(digest((await render(finalId,opened.result.id)).data),finalHash)
 for(const id of [exactId,approxId,cleanId])assert.equal(digest((await render(id,opened.result.id)).data),originalHash)
 assert.deepEqual(readFileSync(sourcePath),source)
 t.diagnostic(JSON.stringify({source:'pilot2/herbalist.png',native:[expected.w,expected.h],sourceHash:originalHash,finalHash,
   legitimatePartialAlpha:protectedIndices.length,maxColors:20,changedPixels:p.result.metrics.changedPixels,p95DeltaE:p.result.metrics.p95DeltaE}))
})
test('bounded 512/1024 native grid diagnosis and recovery, recorded elapsed time not a universal SLA',t=>{
 const expected=cropped(nativeOriginal)
 for(const size of [512,1024]){
   const scale=size===512?8:16,image=zoom(expected,scale,{w:size,h:size,x:3,y:5})
   const start=performance.now(),r=detectNativePixelGrid(image),mid=performance.now()
   const candidate=r.candidates.find(c=>c.scale===scale);assert.ok(candidate)
   const output=unzoomExactPixelGrid(image,candidate),end=performance.now()
   assert.deepEqual(output.image,expected)
   t.diagnostic(JSON.stringify({size,scale,inspectMs:Math.round((mid-start)*10)/10,recoverMs:Math.round((end-mid)*10)/10}))
 }
})
