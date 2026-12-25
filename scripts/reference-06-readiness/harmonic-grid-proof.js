import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {studio} from '../../sdk.js'
import {bitmap,decode,png,get,set} from '../../core/raster.js'
import {digest} from '../../core/store.js'
import {fixtures,harmonicFixture} from './harmonic-grid-fixtures.js'
import {detectNativePixelGrid,unzoomExactPixelGrid} from '../../core/pixel-grid-refinement.js'
const path='sample/reference-06-readiness/harmonic-grid',app=studio({database:':memory:'})
const rows=[]
mkdirSync(path,{recursive:true})
try{
 for(const spec of fixtures){
  const {native,input,data,a,sourceData,point,from,to,crop}=await harmonicFixture(app,spec)
  const before=(await app.call('pixel_refinement.approx_grid_inspect',{data})).result
  const after=await app.call('pixel_refinement.approx_grid_inspect',{data,includeExactAlternatives:true})
  const exact=unzoomExactPixelGrid(input,detectNativePixelGrid(input).candidates[0]).image
  const candidate=after.result.candidates[0],args={data,candidate,expectedVersion:after.version,includeExactAlternatives:true}
  const pv=await app.call('pixel_refinement.approx_grid_preview',args)
  assert.deepEqual(decode(Buffer.from(pv.result.data,'base64')),native)
  const saved=await app.call('pixel_refinement.approx_grid_create_copy',{...args,fingerprint:pv.result.fingerprint,acknowledgeLoss:true,name:spec.name+' reviewed 4x'})
  assert.equal((await app.call('render.preview',{assetId:saved.result.assetId})).result.data,pv.result.data)
  assert.equal((await app.call('render.preview',{assetId:a})).result.data,sourceData)
  const archive=(await app.call('editable_asset.export',{assetId:saved.result.assetId})).result
  const folder=path+'/'+spec.name;mkdirSync(folder,{recursive:true})
  writeFileSync(folder+'/native-ground-truth.png',png(native))
  writeFileSync(folder+'/controlled-input-4x.png',png(input))
  writeFileSync(folder+'/loss-free-grid-2x.png',png(exact))
  writeFileSync(folder+'/reviewed-recovered-4x.png',Buffer.from(pv.result.data,'base64'))
  writeFileSync(folder+'/reviewed-editable.sfasset.zip',Buffer.from(archive.data,'base64'))
  // Left: exact 2× alternative enlarged to source resolution, retaining
  // the injected corruption. Right: reviewed 4× majority result, same display scale.
  const w=native.w*4,h=native.h*4,board=bitmap(w*2+12,h)
  for(let y=0;y<h;y++)for(let x=0;x<board.w;x++){
   const im=x<w?exact:x>=w+12?native:null,k=x<w?2:4,u=x<w?x:x-w-12
   const c=im?get(im,Math.floor(u/k),Math.floor(y/k)):[0,0,0,0]
   set(board,x,y,c[3]===255?c:((x+y)%2?[32,38,44,255]:[35,41,47,255]))
  }
  writeFileSync(folder+'/exact-vs-reviewed-matched.png',png(board))
  rows.push({asset:spec.name,source:'sample/blank-asset-benchmark/'+spec.file+'.sfasset.zip',native:[native.w,native.h],crop,controlledCorruption:{point,from,to,sourcePixelsChanged:4},defaultReason:before.reason,reviewReason:after.result.reason,exactScales:after.result.exactGridScales,reviewScale:candidate.scale,loss:candidate.loss,groundTruthRgbaSha256:digest(native.data),recoveredRgbaSha256:pv.result.outputSha256,exactGroundTruthRecovery:true})
 }
 writeFileSync(path+'/report.json',JSON.stringify({scope:'Four original assets not previously used for this grid pilot; controlled nearest-neighbor 4× with one injected 2×2 opaque color block per asset, not natural AI raster or learned reconstruction.',rows},null,2)+'\n')
}finally{app.close()}
