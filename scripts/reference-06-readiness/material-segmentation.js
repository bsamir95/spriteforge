// Real authored holdouts: freeze markers and exact authored ramp declarations
// before evaluating the flattened image. Independent truth uses native layer
// ownership + explicit original role swatches; shared outlines remain unknown.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,hex,png,region,resize} from '../../core/raster.js'
const root=resolve('sample/blank-asset-benchmark'),out=resolve(process.argv[2]??'sample/reference-06-readiness/material-segmentation')
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=s=>Buffer.from(s,'base64'),im=s=>decode(bytes(s))
const wood=['#694936','#896047','#b47b52','#d9a36a','#eac58a'],glass=['#31535a','#47777c','#70a2a0','#a4c7b8'],moss=['#28483d','#3e6548','#58804d']
const label=(name,colors,layerIndices,seeds,shared=[])=>({name,colors,layerIndices,seeds:seeds.map(([x,y])=>({x,y})),allowedColors:[...colors,...shared]})
// Marker coordinates explicitly hand-picked on original artwork; no adaptive
// per-pixel oracle from ground truth feeds the segmentation call.
export const cases=[
 {folder:'architecture',slug:'greenhouse',parts:[
  label('Glass',glass,[1,2,4,5],[[30,15],[12,45],[40,42],[79,45],[42,55],[50,16]],['#342a32']),
  label('Timber',wood,[3,4,5],[[10,45],[28,12],[26,45],[43,43],[77,43],[38,54]],['#342a32'])]},
 {folder:'architecture',slug:'fence-gate',parts:[
  label('Cedar',wood,[0,1,2],[[8,10],[18,16],[25,15],[37,19]],['#342a32']),
  label('Hardware',['#503c42','#b18b52'],[1],[[11,16],[11,22],[31,19]],['#342a32'])]},
 {folder:'wetland',slug:'driftwood',parts:[
  label('Timber',wood,[1],[[8,11],[24,9],[5,3],[6,15]]),
  label('Moss',moss,[2],[[16,14],[19,13],[15,13]])]}
]
const pixels=b=>Array.from({length:b.w*b.h},(_,i)=>i).filter(i=>b.data[4*i+3])
function metric(guessed,truth,all,i){
 const positives=new Set(pixels(guessed)),gt=new Set(pixels(truth))
 let tp=0,fp=0,fn=0,sharedOrResidualFp=0,crossMaterialFp=0
 for(const q of positives){if(gt.has(q))tp++;else{fp++;if(all.some((m,j)=>j!==i&&m.data[4*q+3]))crossMaterialFp++;else sharedOrResidualFp++}}
 for(const q of gt)if(!positives.has(q))fn++
 return {tp,fp,fn,precision:tp/(tp+fp||1),recall:tp/(tp+fn||1),crossMaterialFp,sharedOrResidualFp}
}
function partImages(r,width,height){
 if(!r.contactSheet||!r.layout)return []
 const sheet=im(r.contactSheet)
 return r.parts.map(p=>{
  const cell=r.layout.cells.find(c=>c.kind==='part'&&c.name===p.name)
  assert.ok(cell);return region(sheet,cell.x,cell.y,width,height)
 })
}
function score(r,truth,source){
 const images=partImages(r,source.w,source.h)
 return {status:r.status,canApply:r.canApply,reason:r.reason??null,counts:r.counts,parts:truth.map((t,i)=>metric(images[i]??bitmap(source.w,source.h),t,truth,i)),images}
}
export async function run({baselineOnly=false}={}){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'}),rows=[]
 try{
 for(const c of cases){
  const src=readFileSync(join(root,c.folder,c.slug+'.png')),archive=readFileSync(join(root,c.folder,c.slug+'.sfasset.zip')),source=decode(src)
  const projectId=(await app.call('project.create',{name:'Flattened holdout '+c.slug})).result.id
  const call=async(tool,args={})=>{const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,tool+': '+r.error?.message);return r}
  // Separate preserved ground-truth layer archive. Only flattened source is
  // passed to the segmentation tool.
  const data=archive.toString('base64'),p=await call('editable_asset.preview',{data}),originalId=(await call('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})).result.assetId
  const originalAsset=(await call('asset.inspect',{assetId:originalId})).result.asset
  const original=(await call('render.preview',{assetId:originalId})).result.data
  assert.deepEqual(im(original),source)
  const layers=[]
  for(const l of originalAsset.layers)layers.push(im((await call('render.preview',{assetId:originalId,layerId:l.id})).result.data))
  const truth=c.parts.map(()=>bitmap(source.w,source.h))
  for(let i=0;i<source.w*source.h;i++){
   if(source.data[4*i+3]!==255)continue
   const owner=layers.findLastIndex(l=>l.data[4*i+3]!==0),color=hex(source.data.subarray(4*i,4*i+4))
   for(const [j,m] of c.parts.entries())if(m.layerIndices.includes(owner)&&m.colors.includes(color))truth[j].data.writeUInt32BE(0xffffffff,4*i)
  }
  for(const [j,m] of c.parts.entries())for(const {x,y} of m.seeds)
   assert.equal(truth[j].data[(y*source.w+x)*4+3],255,c.slug+' marker '+m.name+' '+x+','+y)
  const flat=(await call('image.import',{name:'Flattened reference never layered '+c.slug,png:src.toString('base64')})).result.asset
  assert.equal(flat.layers.length,1)
  assert.deepEqual(im((await call('render.preview',{assetId:flat.id})).result.data),source)
  const snapshot=await call('workspace.inspect'),base={assetId:flat.id,layerId:flat.layers[0].id,expectedVersion:snapshot.version,includeContactSheet:true}
  const markerParts=c.parts.map(({name,seeds})=>({name,seeds}))
  const constrained=c.parts.map(({name,seeds,allowedColors})=>({name,seeds,allowedColors}))
  const marker=await call('reference_segmentation.preview',{...base,parts:markerParts}),legacy=await call('reference_segmentation.preview',{...base,parts:constrained})
  const markerScore=score(marker.result,truth,source),oldScore=score(legacy.result,truth,source)
  const clean=s=>{const {images,...r}=s;return r}
  const row={slug:c.slug,sourceSha256:sha(src),authoredArchiveSha256:sha(archive),truthPixels:truth.map(t=>pixels(t).length),markers:c.parts.map(({name,seeds,allowedColors})=>({name,seeds,allowedColors})),markerOnly:clean(markerScore),reviewedSwatchesLegacy:clean(oldScore)}
  const variant=baselineOnly?null:await call('reference_segmentation.preview',{...base,parts:constrained,sharedColorPolicy:'residual'})
  const improved=variant?score(variant.result,truth,source):null
  const state=await call('workspace.inspect');assert.equal(state.version,snapshot.version);assert.deepEqual(state.result,snapshot.result)
  if(improved){
   row.sharedColorResidual=clean(improved)
   if(variant.result.canApply){
    const made=await call('reference_segmentation.apply',{...base,parts:constrained,sharedColorPolicy:'residual',fingerprint:variant.result.fingerprint,approved:true})
    const duplicate=made.result.assetId;assert.notEqual(duplicate,flat.id)
    assert.deepEqual(im((await call('render.preview',{assetId:duplicate})).result.data),source)
    for(const [j,q] of made.result.parts.entries())assert.deepEqual(im((await call('render.preview',{assetId:duplicate,layerId:q.layerId})).result.data),improved.images[j])
    await call('history.undo');assert.deepEqual((await call('workspace.inspect')).result.assets.map(a=>a.id),snapshot.result.assets.map(a=>a.id))
    row.exactSourceAndDuplicate=true;row.undoExact=true
   }
   const board=bitmap(source.w*4+18,source.h)
   blit(board,source,0,0);blit(board,im(marker.result.data),source.w+6,0);blit(board,im(legacy.result.data),2*(source.w+6),0);blit(board,im(variant.result.data),3*(source.w+6),0)
   writeFileSync(join(out,c.slug+'-comparison-1x.png'),png(board));writeFileSync(join(out,c.slug+'-comparison-3x.png'),png(resize(board,board.w*3,board.h*3)))
   for(const [i,m] of c.parts.entries()){
    writeFileSync(join(out,c.slug+'-truth-'+i+'.png'),png(truth[i]))
    for(const [name,evidence] of [['strict',improved],['legacy',oldScore],['marker',markerScore]])
     if(evidence.images[i])writeFileSync(join(out,c.slug+'-'+name+'-part-'+i+'.png'),png(evidence.images[i]))
   }
   writeFileSync(join(out,c.slug+'-source.png'),src)
   writeFileSync(join(out,c.slug+'-strict-contact-sheet.png'),bytes(variant.result.contactSheet))
  }
  assert.deepEqual(im((await call('render.preview',{assetId:flat.id})).result.data),source)
  assert.deepEqual(im((await call('render.preview',{assetId:originalId})).result.data),source)
  rows.push(row)
 }
 if(!baselineOnly)writeFileSync(join(out,'report.json'),JSON.stringify({scope:'Three original authored archive holdouts; independent role and layer truth before flatten. Not semantic recognition from arbitrary image.',sharedColorPolicy:'residual',results:rows,productionChanged:false,automaticArtScore:false},null,2)+'\n')
 console.log(JSON.stringify(rows.map(r=>({slug:r.slug,truthPixels:r.truthPixels,marker:r.markerOnly,legacy:r.reviewedSwatchesLegacy,strict:r.sharedColorResidual})),null,2))
 return rows
 }finally{app.close()}
}
await run({baselineOnly:process.env.SF_SEGMENT_BASELINE_ONLY==='1'})
