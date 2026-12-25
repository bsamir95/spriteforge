// Evaluate frozen fixture material truth. Manual reviews are replayed from
// coordinates in frozen-fixtures.json, never from truth masks, IDs or metrics.
// A counterfactual blindly approving all candidates documents why review matters.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,hex,png,region,resize} from '../../core/raster.js'

const input=resolve(process.argv[2]??'sample/reference-06-workflow/heldout-materials')
const out=resolve(process.argv[3]??input)
const frozen=readFileSync(join(input,'frozen-fixtures.json')),fixtures=JSON.parse(frozen).rows
mkdirSync(out,{recursive:true})
// CI may select a fresh output directory; preserve the authoritative frozen
// manifest and source inputs byte-for-byte, never regenerate them on replay.
if(out!==input){
 const files=['frozen-fixtures.json',...fixtures.flatMap(f=>['source.png','source.sfasset.zip','protected-and-excluded.png',...f.parts.map((_,i)=>'truth-'+i+'.png')].map(n=>f.slug+'-'+n))]
 for(const name of files)writeFileSync(join(out,name),readFileSync(join(input,name)))
}
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=s=>Buffer.from(s,'base64'),image=s=>decode(bytes(s))
const file=(slug,suffix)=>join(out,slug+'-'+suffix)
const read=(slug,suffix)=>decode(readFileSync(file(slug,suffix)))
const write=(slug,suffix,im)=>writeFileSync(file(slug,suffix),png(im))
const pos=(q,w)=>q.y*w+q.x,at=(q,w)=>4*pos(q,w)
const metric=(p,t)=>{
 let tp=0,fp=0,fn=0
 for(let i=3;i<t.data.length;i+=4){const truth=!!t.data[i],guess=!!p.data[i];if(truth&&guess)tp++;else if(guess)fp++;else if(truth)fn++}
 return {tp,fp,fn,precision:tp/(tp+fp||1),coverage:tp/(tp+fn||1)}
}
const extraction=(r,w,h)=>{
 assert.ok(r.contactSheet&&r.layout)
 const sheet=image(r.contactSheet)
 return r.parts.map(p=>{
  const cell=r.layout.cells.find(c=>c.kind==='part'&&c.name===p.name);assert.ok(cell)
  return region(sheet,cell.x,cell.y,w,h)
 })
}
const sum=ms=>{const r={tp:0,fp:0,fn:0};for(const m of ms)for(const k in r)r[k]+=m[k];return {...r,precision:r.tp/(r.tp+r.fp||1),coverage:r.tp/(r.tp+r.fn||1)}}
function score(im,truth){const parts=im.map((p,i)=>metric(p,truth[i]));return {parts,...sum(parts)}}
function board(rows,name){
 const dims=rows.map(r=>[r.source.w,r.source.h]),maxW=Math.max(...dims.map(d=>d[0])),totalH=dims.reduce((s,d)=>s+d[1]+8,0)
 const result=bitmap(maxW*4+24,totalH);let y=0
 for(const r of rows){
  for(const [i,im] of [r.source,r.strict,r.reviewed,r.blind].entries())blit(result,im,i*(maxW+8),y)
  y+=r.source.h+8
 }
 write('comparison',name+'-1x.png',result);write('comparison',name+'-3x.png',resize(result,result.w*3,result.h*3))
}
// Convert a user click on native source into an actual disjoint candidate ID,
// using only source RGB, observed strict unassigned pixels and excluded points.
// No truth image or authored role membership is permitted by this function.
function resolveReview(source,strictParts,guard,partIndex,colors,point,candidates){
 const {w,h}=source,start=pos(point,w)
 if(strictParts[partIndex].data[start*4+3])return {status:'already-assigned'}
 const eligible=i=>source.data[i*4+3]===255&&!guard.data[i*4+3]&&!strictParts.some(p=>p.data[i*4+3])&&colors.has(hex(source.data.subarray(i*4,i*4+4)))
 if(!eligible(start))return {status:'unavailable'}
 const queue=[start],seen=new Set(queue)
 const visit=i=>{if(!seen.has(i)&&eligible(i)){seen.add(i);queue.push(i)}}
 for(let k=0;k<queue.length;k++){
  const i=queue[k],x=i%w
  if(x>0)visit(i-1);if(x<w-1)visit(i+1);if(i>=w)visit(i-w);if(i+w<w*h)visit(i+w)
 }
 const matched=candidates.filter(c=>c.partIndex===partIndex&&seen.has(pos(c.anchor,w)))
 assert.ok(matched.length<=1,'Ambiguous candidate anchor')
 if(!matched.length)return {status:'not-listed'}
 assert.equal(matched[0].pixels,queue.length,'candidate pixels do not match manual click component')
 return {status:'candidate',id:matched[0].id}
}
const app=studio({database:':memory:'}),results=[],boards=[]
try{
 for(const f of fixtures){
  const src=readFileSync(file(f.slug,'source.png'));assert.equal(sha(src),f.sourceSha256)
  const source=decode(src),w=source.w,h=source.h
  const guard=read(f.slug,'protected-and-excluded.png')
  const projectId=(await app.call('project.create',{name:'Flattened review '+f.slug})).result.id
  const go=async(tool,args={})=>{const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,tool+': '+r.error?.message);return r}
  const a=(await go('image.import',{name:f.slug,png:src.toString('base64')})).result.asset
  assert.equal(a.layers.length,1)
  for(const [i,p] of f.protected.entries()){
   await go('selection.create_mask',{assetId:a.id,mode:'rectangle',...p})
   await go('protected_regions.save',{assetId:a.id,name:'Protect original '+i})
  }
  const snapshot=await go('workspace.inspect')
  const parts=f.parts.map(({name,seeds,allowedColors})=>({name,seeds,allowedColors}))
  const args={assetId:a.id,layerId:a.layers[0].id,expectedVersion:snapshot.version,parts,excluded:f.excluded,sharedColorPolicy:'residual',includeContactSheet:true}
  const baseline=(await go('reference_segmentation.preview',args)).result
  const baseImages=extraction(baseline,w,h)
  const discovery=(await go('reference_segmentation.preview',{...args,disconnectedReview:{}})).result
  assert.ok(discovery.disconnectedReview)
  const reviewInfo=discovery.disconnectedReview,candidates=reviewInfo.candidates
  assert.ok(candidates.length>0)
  assert.deepEqual(extraction(discovery,w,h),baseImages,'Discovery must not silently assign pixels')
  const shared=new Set(parts.flatMap((p,i)=>p.allowedColors.filter(c=>parts.some((q,j)=>j!==i&&q.allowedColors.includes(c)))))
  const selectedIds=new Set(),reviewLog=[]
  for(const [i,p] of f.parts.entries()){
   const exclusive=new Set(p.allowedColors.filter(c=>!shared.has(c)))
   for(const point of p.reviewPoints){
    const q=resolveReview(source,baseImages,guard,i,exclusive,point,candidates);if(q.id)selectedIds.add(q.id)
    reviewLog.push({partIndex:i,point,...q})
   }
  }
  assert.ok(selectedIds.size>0)
  assert.ok(candidates.some(c=>!selectedIds.has(c.id)),'Unknown same-color candidates must be withheld, not approved blindly')
  const reviewedArgs={...args,disconnectedReview:{selectedIds:[...selectedIds]}}
  const reviewed=(await go('reference_segmentation.preview',reviewedArgs)).result
  const reviewImages=extraction(reviewed,w,h)
  assert.equal(reviewed.canApply,true,reviewed.reason)
  assert.deepEqual(reviewed.disconnectedReview.candidates.filter(c=>c.selected).map(c=>c.id).sort(),[...selectedIds].sort())
  // Equal positive marker comparison with historical strict mode. Every fixture
  // uses <=6 markers per material so this baseline is legal and transparent.
  const expanded=parts.map((p,i)=>({...p,seeds:[...p.seeds,...f.parts[i].reviewPoints.slice(0,6-p.seeds.length)]}))
  const markerCapApplied=f.parts.some((p,i)=>p.reviewPoints.length+parts[i].seeds.length>6)
  const cappedIds=new Set();for(const [i,p] of parts.entries())for(const q of reviewLog.filter(q=>q.partIndex===i).slice(0,6-p.seeds.length))if(q.id)cappedIds.add(q.id)
  if(markerCapApplied){
   await assert.rejects(()=>app.call('reference_segmentation.preview',{projectId,...args,parts:parts.map((p,i)=>({...p,seeds:[...p.seeds,...f.parts[i].reviewPoints]}))}),e=>e.code==='VALIDATION'&&/expected array to have <=6 items/.test(e.message))
  }
  const cappedReview=(await go('reference_segmentation.preview',{...args,disconnectedReview:{selectedIds:[...cappedIds]}})).result
  const cappedImages=extraction(cappedReview,w,h)
  const manual=(await go('reference_segmentation.preview',{...args,parts:expanded})).result
  const manualImages=extraction(manual,w,h)
  // Deliberately unsafe counterfactual; never save/apply this preview.
  const blind=(await go('reference_segmentation.preview',{...args,disconnectedReview:{selectedIds:candidates.map(c=>c.id)}})).result
  const blindImages=extraction(blind,w,h)
  const unchanged=await go('workspace.inspect');assert.equal(unchanged.version,snapshot.version);assert.deepEqual(unchanged.result,snapshot.result)
  const applied=await go('reference_segmentation.apply',{...reviewedArgs,fingerprint:reviewed.fingerprint,approved:true})
  const copy=applied.result.assetId
  assert.notEqual(copy,a.id)
  assert.deepEqual(image((await go('render.preview',{assetId:copy})).result.data),source)
  assert.deepEqual(image((await go('render.preview',{assetId:a.id})).result.data),source)
  for(const [i,p] of applied.result.parts.entries())assert.deepEqual(image((await go('render.preview',{assetId:copy,layerId:p.layerId})).result.data),reviewImages[i])
  writeFileSync(file(f.slug,'reviewed.sfasset.zip'),bytes((await go('editable_asset.export',{assetId:copy})).result.data))
  writeFileSync(file(f.slug,'reviewed-asset.png'),bytes((await go('export.asset',{assetId:copy,format:'png',scale:1})).result.data))
  writeFileSync(file(f.slug,'reviewed-asset.json'),bytes((await go('export.asset',{assetId:copy,format:'json'})).result.data))
  await go('history.undo');assert.deepEqual((await go('workspace.inspect')).result.assets.map(a=>a.id),snapshot.result.assets.map(a=>a.id))
  assert.deepEqual(image((await go('render.preview',{assetId:a.id})).result.data),source)
  // Truth is loaded ONLY after all algorithm decisions and the saved copy.
  const truth=f.parts.map((_,i)=>read(f.slug,'truth-'+i+'.png'))
  const methods={strict:baseImages,discovery:extraction(discovery,w,h),reviewed:reviewImages,manualAdditionalMarkers:manualImages,reviewedAtOldMarkerCap:cappedImages,blindAll:blindImages}
  const metrics={}
  for(const [name,ims] of Object.entries(methods)){
   metrics[name]=score(ims,truth)
   for(const [i,im] of ims.entries())write(f.slug,name+'-part-'+i+'.png',im)
  }
  assert.deepEqual(metrics.discovery,metrics.strict)
  assert.ok(metrics.reviewed.tp>metrics.strict.tp,'Reviewed selection must recover target pixels')
  const row={slug:f.slug,sourceSha256:f.sourceSha256,truthPixels:f.truthPixels,materialBlocked:f.materialBlocked,unknownSwatchPixels:f.unknownSwatchPixels,
   candidates,omittedCandidates:reviewInfo.omittedCandidates,selectedIds:[...selectedIds],reviewLog,seedMarks:parts.reduce((s,p)=>s+p.seeds.length,0),
   candidateClicks:selectedIds.size,reviewedAtOldMarkerCapClicks:cappedIds.size,manualMarkerCapApplied:markerCapApplied,manualAdditionalMarkerClicks:expanded.reduce((s,p)=>s+p.seeds.length,0)-parts.reduce((s,p)=>s+p.seeds.length,0),
   metrics,sourceAndDuplicateExact:true,undoExact:true,protectionCounts:reviewed.counts.protectedPixels,excludedCount:reviewed.counts.excludedPixels,
   metGate:metrics.reviewed.precision>=.95&&metrics.reviewed.coverage>=.85}
  results.push(row)
  boards.push({source,strict:image(baseline.data),reviewed:image(reviewed.data),blind:image(blind.data)})
  console.log(f.slug,JSON.stringify({strict:metrics.strict,reviewed:metrics.reviewed,manual:metrics.manualAdditionalMarkers,blind:metrics.blindAll,candidates:candidates.length,selected:selectedIds.size,metGate:row.metGate}))
 }
 board(boards,'source-strict-reviewed-blind')
 const totals=Object.fromEntries(Object.keys(results[0].metrics).map(k=>[k,sum(results.map(r=>r.metrics[k]))]))
 writeFileSync(join(out,'comparison-report.json'),JSON.stringify({scope:'Six original authored diagnostic families, predeclared positive seeds and manual review points; explicit component review, not automated material recognition. No training. Truth excludes shared outline and protected/excluded target pixels.',frozenFixtureSha256:sha(frozen),totals,results,artisticScore:null},null,2)+'\n')
 console.log(JSON.stringify(totals,null,2))
}finally{app.close()}
