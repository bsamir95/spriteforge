import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,blit,bounds,decode,get,png,region,resize,set} from '../../core/raster.js'
import {reviewMajority,prepareDetailCopy} from './detail-recovery.js'
const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const hash=b=>createHash('sha256').update(b).digest('hex')
const hex=b=>'#'+Buffer.from(b).toString('hex')
const configs={
 oak:{file:'sample/native-quality/tree/old-oak.png',targets:[[46,23,'#28483dff','#58804dff'],[20,29,'#28483dff','#58804dff']]},
 rock:{file:'sample/native-quality/rock/rock.png',targets:[[19,9,'#6b6870ff','#ada49aff'],[12,15,'#ada49aff','#6b6870ff']]},
 copper:{file:'sample/asset-production-pro/pilot16-drawing/copper-watering-can.png',targets:[[8,10,'#c77950ff','#37363aff'],[34,5,'#c77950ff','#573a35ff']]}
}
const px=s=>[...Buffer.from(s.slice(1),'hex')]
export function fixture(kind,k=5){
 const conf=configs[kind],originalBytes=readFileSync(join(root,conf.file)),native=decode(originalBytes)
 const up=resize(native,native.w*k,native.h*k),marks=[]
 assert.equal(k,5,'controlled fixture uses 5x')
 for(const [x,y,orig,wrong] of conf.targets){
  assert.equal(hex(get(native,x,y)),orig)
  for(let j=0;j<14;j++)set(up,x*k+j%k,y*k+Math.floor(j/k),px(wrong))
  marks.push([x*k+4,y*k+4,orig])
 }
 const box=bounds(native),truth=region(native,box.x,box.y,box.w,box.h)
 const copyconf=conf.targets[0],alt=copyconf[3]
 // Independent noise control: one stray exact palette color at a native-center sample.
 let noise
 outer:for(let y=2;y<native.h-2;y++)for(let x=2;x<native.w-2;x++)if(get(native,x,y)[3]===255&&hex(get(native,x,y))!==alt&&conf.targets.every(p=>Math.abs(p[0]-x)+Math.abs(p[1]-y)>8)){
  noise={x,y,original:hex(get(native,x,y)),noise:alt};break outer
 }
 assert.ok(noise);set(up,noise.x*k+2,noise.y*k+2,px(alt))
 const palette=[...new Set(Array.from({length:native.w*native.h},(_,i)=>native.data[i*4+3]?hex(native.data.subarray(i*4,i*4+3)):null).filter(Boolean))].sort()
 const sourcePng=png(up)
 const nearest=resize(region(up,box.x*k,box.y*k,box.w*k,box.h*k),box.w,box.h)
 return {kind,native,originalBytes,sourcePng,up,truth,box,nearest,marks,palette,noise,sourceFile:conf.file}
}
const difference=(a,b)=>{
 assert.equal(a.w,b.w);assert.equal(a.h,b.h)
 let rgba=0,alpha=0
 for(let i=0;i<a.data.length;i+=4){rgba+=+!a.data.subarray(i,i+4).equals(b.data.subarray(i,i+4));alpha+=+(a.data[i+3]!==b.data[i+3])}
 return {rgba,alpha,total:a.w*a.h}
}
export async function runDetailPilot(out,python=process.env.SPRITEFORGE_TEST_PYTHON??'python3'){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'}),reports=[]
 try{
  for(const kind of Object.keys(configs)){
   const f=fixture(kind),originalSha=hash(f.originalBytes),sourceSha=hash(f.sourcePng)
   await app.call('style.update',{patch:{locked:true,palette:f.palette}})
   const r=await reviewMajority(app,{sourcePng:f.sourcePng,scale:5})
   assert.deepEqual(r.candidate.crop,{x:f.box.x*5,y:f.box.y*5,width:f.box.w*5,height:f.box.h*5})
   const majorityAssetId=await r.createMajority()
   assert.deepEqual(difference(r.majority,f.truth),{rgba:2,alpha:0,total:f.truth.w*f.truth.h})
   const reviewed=await prepareDetailCopy(app,{sourcePng:f.sourcePng,scale:5,baselineAssetId:majorityAssetId,marks:f.marks,python})
   const candidate=await reviewed.commit(),restored=await app.call('editable_asset.export',{assetId:candidate.assetId})
   const p=await app.call('editable_asset.preview',{data:restored.result.data})
   const reopen=(await app.call('editable_asset.restore',{data:restored.result.data,expectedVersion:p.version,fingerprint:p.result.fingerprint})).result.assetId
   const reopened=decode(Buffer.from((await app.call('render.preview',{assetId:reopen})).result.data,'base64'))
   assert.equal(difference(reopened,f.truth).rgba,0)
   assert.equal(hash(readFileSync(join(root,f.sourceFile))),originalSha);assert.equal(hash(f.sourcePng),sourceSha)
   const majorityAgain=decode(Buffer.from((await app.call('render.preview',{assetId:majorityAssetId})).result.data,'base64'))
   assert.equal(difference(majorityAgain,r.majority).rgba,0)
   const noiseX=f.noise.x-f.box.x,noiseY=f.noise.y-f.box.y
   assert.equal(hex(get(candidate.after,noiseX,noiseY)),f.noise.original)
   const board=bitmap(f.truth.w*4+18,f.truth.h)
   for(const [i,im] of [f.truth,f.nearest,r.majority,candidate.after].entries())blit(board,im,(f.truth.w+6)*i,0)
   const dir=join(out,kind);mkdirSync(dir,{recursive:true})
   writeFileSync(join(dir,'compare-native.png'),png(board));writeFileSync(join(dir,'compare-6x.png'),png(resize(board,board.w*6,board.h*6)))
   writeFileSync(join(dir,'candidate.sfasset.zip'),Buffer.from(restored.result.data,'base64'))
   writeFileSync(join(dir,'controlled-source.png'),f.sourcePng)
   const sourceCrop=region(f.up,r.candidate.crop.x,r.candidate.crop.y,r.candidate.crop.width,r.candidate.crop.height)
   const sourceDelta={majority:difference(resize(r.majority,sourceCrop.w,sourceCrop.h),sourceCrop),reviewed:difference(resize(candidate.after,sourceCrop.w,sourceCrop.h),sourceCrop)}
   assert.equal(sourceDelta.majority.rgba,23);assert.equal(sourceDelta.reviewed.rgba,29)
   reports.push({kind,sourceFile:f.sourceFile,originalSha,sourceSha,sourceDimensions:[f.up.w,f.up.h],targetCrop:r.candidate.crop,groundTruthDimensions:[f.truth.w,f.truth.h],groundTruthRgbaSha256:hash(f.truth.data),nearest:difference(f.nearest,f.truth),majority:difference(r.majority,f.truth),reviewed:difference(candidate.after,f.truth),reviewedEdits:reviewed.edits,noiseControl:{...f.noise,recovered:true},sourceReconstructionDelta:sourceDelta,loss:r.loss,portableExact:true,sourceImmutable:true,majorityImmutable:true})
  }
  const report={scope:'controlled corruption on existing original native assets, exact ground truth from visible cropped native canvas',orderedComparison:['exact native ground truth','center nearest-neighbor','existing majority recovery','explicitly reviewer-marked minority rescue'],corruption:'2 opaque original-detail blocks per asset: 14 wrong of 25 samples, 11 retained; one center-point accidental noise control',artisticScore:null,reward:null,autoIntentRecognition:false,results:reports}
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');return report
 }finally{app.close()}
}
if(import.meta.url===pathToFileURL(resolve(process.argv[1]??'')).href)console.log(JSON.stringify(await runDetailPilot(resolve(process.argv[2]??'output/python-detail-preservation')),null,2))
