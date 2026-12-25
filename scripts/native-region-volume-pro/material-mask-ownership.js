// Read-only proof on original authored layers in real native benchmark
// archives. Ground truth: topmost opaque pixel in reviewed layer, with no
// upper coverage. This tests ownership, not automatic semantic labels.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,hex,png,resize} from '../../core/raster.js'
const root=resolve('sample/blank-asset-benchmark'),out=resolve(process.argv[2]??'sample/native-region-volume-pro/material-masks')
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=b=>Buffer.from(b,'base64'),image=b=>decode(bytes(b))
mkdirSync(out,{recursive:true});const save=(n,b)=>writeFileSync(join(out,n),b),app=studio({database:':memory:'})
const list=[
 {folder:'architecture',slug:'greenhouse',layer:4,old:1994,expected:2088},
 {folder:'architecture',slug:'anvil-tongs',layer:2,old:148,expected:150},
 {folder:'botany',slug:'willow',layer:3,old:1338,expected:2007}
]
const report=[]
try{
 for(const c of list){
  const archive=readFileSync(join(root,c.folder,c.slug+'.sfasset.zip')),sourcePng=readFileSync(join(root,c.folder,c.slug+'.png'))
  const projectId=(await app.call('project.create',{name:'Ownership audit '+c.slug})).result.id
  const run=async(tool,args={})=>{const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,tool+': '+r.error?.message);return r}
  const arch=archive.toString('base64'),p=await run('editable_asset.preview',{data:arch}),assetId=(await run('editable_asset.restore',{data:arch,fingerprint:p.result.fingerprint,expectedVersion:p.version})).result.assetId
  const a=(await run('asset.inspect',{assetId})).result.asset,state=await run('workspace.inspect')
  const original=bytes((await run('render.preview',{assetId})).result.data),im=decode(original)
  assert.deepEqual(decode(sourcePng),im)
  const ls=[]
  for(const layer of a.layers)ls.push(image((await run('render.preview',{assetId,layerId:layer.id})).result.data))
  const expected=bitmap(im.w,im.h),colors=new Set()
  for(let i=0;i<im.w*im.h;i++)if(ls[c.layer].data[i*4+3]===255&&!ls.slice(c.layer+1).some(l=>l.data[i*4+3])){
    expected.data.writeUInt32BE(0xffffffff,i*4)
    colors.add(hex(ls[c.layer].data.subarray(i*4,i*4+4)))
  }
  const args={assetId,layerIds:[a.layers[c.layer].id],colors:[...colors]}
  const old=(await run('material_masks.preview',args)).result,candidate=(await run('material_masks.preview',{...args,ownership:'topmost'})).result
  assert.equal(old.selectedPixels,c.old);assert.equal(candidate.selectedPixels,c.expected);assert.deepEqual(image(candidate.mask),expected)
  const oldMask=image(old.mask),newMask=image(candidate.mask),extra=bitmap(im.w,im.h)
  let missing=0,falsePositive=0
  for(let i=0;i<im.w*im.h;i++){
   if(expected.data[i*4+3]&&!oldMask.data[i*4+3]){
    missing++;extra.data.set([255,165,82,255],i*4)
   }
   if(!expected.data[i*4+3]&&oldMask.data[i*4+3])falsePositive++
  }
  assert.equal(missing,c.expected-c.old);assert.equal(falsePositive,0)
  const board=bitmap(im.w*4+18,im.h)
  for(const [i,pixels] of [im,image(old.data),image(candidate.data),extra].entries())blit(board,pixels,i*(im.w+6),0)
  const after=await run('workspace.inspect')
  assert.equal(state.version,after.version);assert.deepEqual(state.result,after.result)
  assert.deepEqual(bytes((await run('render.preview',{assetId})).result.data),original)
  const images={
    source:c.slug+'-source.png',contributionOverlay:c.slug+'-contribution-overlay.png',ownershipOverlay:c.slug+'-topmost-overlay.png',contributionMask:c.slug+'-contribution-mask.png',ownershipMask:c.slug+'-topmost-mask.png',additionalOwnerPixels:c.slug+'-additional-owner-pixels.png',nativeBoard:c.slug+'-comparison-1x.png',enlargedBoard:c.slug+'-comparison-3x.png'
  }
  for(const [n,data] of [[images.source,original],[images.contributionOverlay,bytes(old.data)],[images.ownershipOverlay,bytes(candidate.data)],[images.contributionMask,bytes(old.mask)],[images.ownershipMask,bytes(candidate.mask)],[images.additionalOwnerPixels,png(extra)],[images.nativeBoard,png(board)],[images.enlargedBoard,png(resize(board,board.w*3,board.h*3))]])save(n,data)
  report.push({asset:c.slug,source:join(c.folder,c.slug+'.sfasset.zip'),sourceArchiveSha256:sha(archive),sourcePngSha256:sha(original),layerName:a.layers[c.layer].name,reviewedColors:[...colors],actualOpaqueTopmostPixels:c.expected,legacy:{pixels:c.old,falseNegative:missing,falsePositive,recall:c.old/c.expected,maskSha256:sha(bytes(old.mask))},topmost:{pixels:c.expected,falseNegative:0,falsePositive:0,recall:1,maskSha256:sha(bytes(candidate.mask)),matchesIndependentTopmostLayerMask:true},workspaceVersionUnchanged:true,sourceUnchanged:true,images})
 }
 save('report.json',JSON.stringify({scope:'Known authored layer ownership in 3 opaque native assets; not material inference or automatic masks from a flattened image.',results:report,productionArtChanged:false,automaticArtScore:false},null,2)+'\n')
}finally{app.close()}
