// Native, reversible research proof. Proposed swatches are locked in a distinct
// ephemeral preview project; this never updates the production style.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,png,resize,hex} from '../../core/raster.js'
import {planMaterialHue,previewMaterialHue} from './material-hue.js'
const root=resolve(fileURLToPath(new URL('../../sample/native-quality/',import.meta.url)))
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=s=>Buffer.from(s,'base64')
const color=(im,i)=>hex(im.data.subarray(i*4,i*4+4))
export const foliageRamp=[
 {role:'occlusion',color:'#28483d',hueDelta:0},
 {role:'shadow',color:'#3e6548',hueDelta:0},
 {role:'middle-cool',color:'#58804d',hueDelta:12},
 {role:'lit-warm',color:'#79a15a',hueDelta:-12},
 {role:'highlight',color:'#a9bc72',hueDelta:0}
]
export const stoneRamp=[
 {role:'occlusion',color:'#51505b',hueDelta:0},
 {role:'shadow',color:'#6b6870',hueDelta:12},
 {role:'middle',color:'#8a8580',hueDelta:0},
 {role:'lit',color:'#ada49a',hueDelta:0},
 {role:'highlight',color:'#d1c5b0',hueDelta:0}
]
export const proposedFoliageColors=['#4e8159','#8a9e57']
function proof(before,after){
 const b=bitmap(before.w*2+4,before.h)
 blit(b,before,0,0);blit(b,after,before.w+4,0);return b
}
function visibleRegion(im,dir){
 const own=decode(readFileSync(join(dir,'layer-3.png'))),above=decode(readFileSync(join(dir,'layer-4.png')))
 const reviewed=new Uint8Array(im.w*im.h),protectedMask=new Uint8Array(im.w*im.h)
 for(let i=0;i<reviewed.length;i++){
  const ok=own.data[i*4+3]===255&&above.data[i*4+3]===0&&im.data[i*4+3]===255&&['#58804d','#79a15a'].includes(color(im,i))
  reviewed[i]=+ok;protectedMask[i]=+!ok
 }
 return {reviewedMask:reviewed,protectedMask}
}
const native=async(go,assetId)=>bytes((await go('render.preview',{assetId})).data)
async function restore(app,name,palette,archive){
 const projectId=(await app.call('project.create',{name})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1}})
 const pre=await run('editable_asset.preview',{data:archive}),restored=await go('editable_asset.restore',{data:archive,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})
 return {projectId,go,assetId:restored.assetId}
}
function runs(preview){
 const im=preview.after,result=[]
 for(let y=0;y<im.h;y++){
  for(let x=0;x<im.w;){
   const i=y*im.w+x
   if(!preview.changeMask.data[i*4+3]){x++;continue}
   const c=color(im,i),start=x++
   while(x<im.w&&preview.changeMask.data[(y*im.w+x)*4+3]&&color(im,y*im.w+x)===c)x++
   result.push({kind:'pencil',points:start===x-1?[[start,y]]:[[start,y],[x-1,y]],color:c})
  }
 }
 return result
}
export async function runMaterialHuePilot(out){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'})
 try{
  const dir=join(root,'tree'),original=readFileSync(join(dir,'old-oak.png')),im=decode(original)
  const palette=JSON.parse(readFileSync(join(dir,'recipe.json'))).palette.map(c=>c.toLowerCase())
  const archive=readFileSync(join(dir,'old-oak.sfasset.zip')).toString('base64')
  const base=await restore(app,'Original locked style',palette,archive)
  assert.deepEqual(await native(base.go,base.assetId),original)
  const originalStyle=await base.go('style.get')
  const strictPolicy={ramp:foliageRamp,approvedPalette:palette,materialPalette:foliageRamp.map(r=>r.color)}
  const locked=previewMaterialHue(im,strictPolicy,visibleRegion(im,dir))
  assert.equal(locked.status,'abstain');assert.deepEqual(locked.after.data,im.data)
  const expanded=[...palette,...proposedFoliageColors]
  const expandedPolicy={ramp:foliageRamp,approvedPalette:expanded,materialPalette:[...strictPolicy.materialPalette,...proposedFoliageColors]}
  const alternative=previewMaterialHue(im,expandedPolicy,visibleRegion(im,dir))
  assert.equal(alternative.status,'preview',alternative.reason)
  const draft=await restore(app,'Explicit palette extension research',expanded,archive)
  assert.deepEqual(await native(draft.go,draft.assetId),original)
  const fork=(await draft.go('asset.duplicate',{assetId:draft.assetId,name:'Oak · authored hue alternatives'})).assetId
  const layerId=(await draft.go('layer.create',{assetId:fork,name:'Material hue · experimental overlay'})).layerId
  const strokes=runs(alternative)
  for(let s=0;s<strokes.length;s+=16){
   await draft.go('workflow.batch',{steps:strokes.slice(s,s+16).map(stroke=>({tool:'draw.stroke',args:{assetId:fork,layerId,...stroke}}))})
  }
  const actual=await native(draft.go,fork)
  assert.deepEqual(decode(actual).data,alternative.after.data)
  assert.deepEqual(await native(draft.go,draft.assetId),original)
  await draft.go('layer.update',{assetId:fork,layerId,patch:{visible:false}})
  assert.deepEqual(await native(draft.go,fork),original)
  await draft.go('history.undo');assert.deepEqual(await native(draft.go,fork),actual)
  const a=(await draft.go('asset.inspect',{assetId:draft.assetId})).asset,b=(await draft.go('asset.inspect',{assetId:fork})).asset
  for(const key of ['anchor','pivot','collision','tileSize','pixelScale','worldScale']) assert.deepEqual(b[key],a[key])
  const exported=(await draft.go('project.export_file')).data
  const reopened=(await app.call('project.import_file',{data:exported})).result.id
  assert.deepEqual(bytes((await app.call('render.preview',{projectId:reopened,assetId:fork})).result.data),actual)
  assert.deepEqual(await base.go('style.get'),originalStyle)
  assert.deepEqual(await native(base.go,base.assetId),original)
  const mask=visibleRegion(im,dir)
  let protectedChanges=0,alphaChanges=0
  for(let i=0;i<im.w*im.h;i++){
    if(im.data[i*4+3]!==alternative.after.data[i*4+3])alphaChanges++
    if(mask.protectedMask[i]&&color(im,i)!==color(alternative.after,i))protectedChanges++
  }
  assert.equal(alphaChanges,0);assert.equal(protectedChanges,0)
  const nativeRock=join(root,'rock'),rock=readFileSync(join(nativeRock,'rock.png'))
  const rp=JSON.parse(readFileSync(join(nativeRock,'recipe.json'))).palette.map(c=>c.toLowerCase())
  const rockProof=await restore(app,'Stone existing locked style',rp,readFileSync(join(nativeRock,'candidate.sfasset.zip')).toString('base64'))
  assert.deepEqual(await native(rockProof.go,rockProof.assetId),rock)
  const rockPlan=planMaterialHue({ramp:stoneRamp,approvedPalette:rp,materialPalette:stoneRamp.map(r=>r.color)})
  assert.equal(rockPlan.status,'abstain');assert.equal(rockPlan.reason,'neutral-hue-undefined:shadow')
  const cmp=proof(im,alternative.after)
  writeFileSync(join(out,'tree-before.png'),original)
  writeFileSync(join(out,'tree-expanded-preview.png'),actual)
  writeFileSync(join(out,'tree-comparison-1x.png'),png(cmp))
  writeFileSync(join(out,'tree-comparison-4x.png'),png(resize(cmp,cmp.w*4,cmp.h*4)))
  writeFileSync(join(out,'tree-change-mask.png'),png(alternative.changeMask))
  writeFileSync(join(out,'tree-preview.spriteforge'),bytes(exported))
  writeFileSync(join(out,'rock-unchanged.png'),rock)
  const report={scope:'Native source-only material-hue preview; alternative swatches authored explicitly, not a production update or autonomous quality score.',
   originalPaletteCompatible:false,proposedPaletteAdditions:proposedFoliageColors,
   tree:{lockedDecision:locked.reason,expandedPlan:alternative.plan,metrics:alternative.metrics,alphaChanges,protectedChanges,sourcePngSha256:sha(original),previewPngSha256:sha(actual),exactSdkOverlay:true,hideRestoresOriginal:true,undoRestoresAlternative:true,portableReopenExact:true,sourceAndStyleUnchanged:true,metadataUnchanged:true},
   rock:{decision:rockPlan.reason,sourcePngSha256:sha(rock),sourceUnchanged:true},
   automaticArtScore:false,rewardUnits:0,productionChanged:false}
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');return report
 }finally{app.close()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await runMaterialHuePilot(resolve(process.argv[2]??'sample/critic-refinement/material-hue'))
