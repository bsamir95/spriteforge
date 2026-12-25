// KNOWN prior fixture, NOT held out and NOT a human review simulation.
// An oracle uses independent source-layer truth to find the highest
// precision possible from exact whole-island review, with and without cap.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,hex,png,region,resize} from '../../core/raster.js'
const srcDir=resolve('sample/reference-06-readiness/material-segmentation'),out=resolve(process.argv[2]??'sample/reference-06-workflow/greenhouse-upper-bound')
const record=JSON.parse(readFileSync(join(srcDir,'report.json'))).results.find(r=>r.slug==='greenhouse')
const raw=readFileSync(join(srcDir,'greenhouse-source.png')),sha=x=>createHash('sha256').update(x).digest('hex')
assert.equal(sha(raw),record.sourceSha256)
const source=decode(raw),{w,h}=source,truth=record.markers.map((_,i)=>decode(readFileSync(join(srcDir,'greenhouse-truth-'+i+'.png'))))
const toImage=s=>decode(Buffer.from(s,'base64')),partImages=r=>{const sheet=toImage(r.contactSheet);return r.parts.map(p=>{const c=r.layout.cells.find(c=>c.kind==='part'&&c.name===p.name);return region(sheet,c.x,c.y,w,h)})}
const calc=ims=>ims.map((im,k)=>{let tp=0,fp=0,fn=0;for(let i=3;i<im.data.length;i+=4){const p=!!im.data[i],t=!!truth[k].data[i];if(p&&t)tp++;else if(p)fp++;else if(t)fn++}return {tp,fp,fn,precision:tp/(tp+fp||1),coverage:tp/(tp+fn||1)}})
const sums=ms=>{const r={tp:0,fp:0,fn:0};for(const m of ms)for(const k in r)r[k]+=m[k];return {...r,precision:r.tp/(r.tp+r.fp||1),coverage:r.tp/(r.tp+r.fn||1)}}
mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.create',{name:'Known greenhouse oracle diagnostic'})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args}))
 const a=(await go('image.import',{name:'Known source',png:raw.toString('base64')})).result.asset
 const snapshot=await go('workspace.inspect')
 const args={assetId:a.id,layerId:a.layers[0].id,expectedVersion:snapshot.version,parts:record.markers,sharedColorPolicy:'residual',includeContactSheet:true}
 const strict=(await go('reference_segmentation.preview',args)).result,base=partImages(strict)
 const discovery=(await go('reference_segmentation.preview',{...args,disconnectedReview:{}})).result
 assert.deepEqual(partImages(discovery),base)
 const declared=record.markers.map(m=>new Set(m.allowedColors)),shared=new Set(record.markers.flatMap((p,i)=>p.allowedColors.filter(c=>declared.some((s,j)=>j!==i&&s.has(c)))))
 const seen=new Uint8Array(w*h),components=[]
 for(const [partIndex,palette] of declared.entries()){
  const eligible=i=>source.data[i*4+3]===255&&!base.some(m=>m.data[i*4+3])&&palette.has(hex(source.data.subarray(i*4,i*4+4)))&&!shared.has(hex(source.data.subarray(i*4,i*4+4)))
  for(let i=0;i<w*h;i++)if(!seen[i]&&eligible(i)){
   const q=[i];seen[i]=1
   const add=j=>{if(!seen[j]&&eligible(j)){seen[j]=1;q.push(j)}}
   for(let head=0;head<q.length;head++){
    const j=q[head],x=j%w
    if(x>0)add(j-1);if(x<w-1)add(j+1);if(j>=w)add(j-w);if(j+w<w*h)add(j+w)
   }
   const target=q.filter(j=>truth[partIndex].data[j*4+3]).length
   components.push({partIndex,anchor:{x:i%w,y:Math.floor(i/w)},pixels:q.length,target,pure:target===q.length,indices:q})
  }
 }
 components.sort((a,b)=>b.pixels-a.pixels||a.anchor.y*w+a.anchor.x-b.anchor.y*w-b.anchor.x)
 const status=discovery.disconnectedReview
 assert.equal(status.totalCandidates,components.length)
 const listed=components.slice(0,status.candidates.length)
 for(const [i,c] of status.candidates.entries()){
  assert.equal(c.partIndex,listed[i].partIndex);assert.deepEqual(c.anchor,listed[i].anchor);assert.equal(c.pixels,listed[i].pixels)
 }
 const selectedIds=status.candidates.filter((c,i)=>listed[i].pure).map(c=>c.id)
 const exact=(await go('reference_segmentation.preview',{...args,disconnectedReview:{selectedIds}})).result
 const review=partImages(exact),metrics={strict:calc(base),oracleReviewed:calc(review)}
 for(const [i,m] of metrics.strict.entries())for(const k of ['tp','fp','fn'])assert.equal(m[k],record.sharedColorResidual.parts[i][k])
 const uncapped=base.map(im=>({...im,data:Buffer.from(im.data)}))
 for(const p of components)if(p.pure)for(const i of p.indices)source.data.copy(uncapped[p.partIndex].data,i*4,i*4,i*4+4)
 metrics.oracleUncapped=calc(uncapped)
 // Actual previews at ranked review budgets. Oracle acceptance is only used
 // in this known-case diagnostic; users still need to inspect each candidate.
 const reviewedBudgets=[];let aggregate85=null,each85=null
 const top=[];const coverage=metrics.strict.map(m=>m.tp),targets=metrics.strict.map(m=>m.tp+m.fn)
 for(const [i,p] of listed.entries()){
  if(p.pure){top.push(status.candidates[i].id);coverage[p.partIndex]+=p.pixels}
  if(aggregate85===null&&coverage.reduce((a,b)=>a+b,0)/targets.reduce((a,b)=>a+b,0)>=.85)aggregate85={reviewedCandidates:i+1,approvedClicks:top.length,ids:[...top]}
  if(each85===null&&coverage.every((v,k)=>v/targets[k]>=.85))each85={reviewedCandidates:i+1,approvedClicks:top.length,ids:[...top]}
 }
 for(const [label,budget] of [['aggregate85',aggregate85],['eachMaterial85',each85]]){
  if(!budget)continue
  const p=(await go('reference_segmentation.preview',{...args,disconnectedReview:{selectedIds:budget.ids}})).result
  const m=calc(partImages(p))
  reviewedBudgets.push({criterion:label,...budget,metrics:m,total:sums(m)})
  writeFileSync(join(out,label+'-overlay.png'),png(toImage(p.data)))
 }
 const rerender=(await go('reference_segmentation.apply',{...args,disconnectedReview:{selectedIds},approved:true,fingerprint:exact.fingerprint})).result
 assert.deepEqual(toImage((await go('render.preview',{assetId:rerender.assetId})).result.data),source)
 assert.deepEqual(toImage((await go('render.preview',{assetId:a.id})).result.data),source)
 for(const [i,p] of rerender.parts.entries())assert.deepEqual(toImage((await go('render.preview',{assetId:rerender.assetId,layerId:p.layerId})).result.data),review[i])
 await go('history.undo')
 assert.deepEqual((await go('workspace.inspect')).result.assets.map(a=>a.id),snapshot.result.assets.map(a=>a.id))
 const board=bitmap(w*3+12,h);[source,toImage(strict.data),toImage(exact.data)].forEach((im,i)=>blit(board,im,i*(w+6),0))
 writeFileSync(join(out,'comparison-1x.png'),png(board));writeFileSync(join(out,'comparison-3x.png'),png(resize(board,board.w*3,board.h*3)))
 for(const [name,ims] of [['strict',base],['oracle-reviewed',review],['oracle-uncapped',uncapped]])for(const [i,im] of ims.entries())writeFileSync(join(out,name+'-part-'+i+'.png'),png(im))
 const total=Object.fromEntries(Object.entries(metrics).map(([k,ms])=>[k,sums(ms)]))
 const report={scope:'Known prior greenhouse only. Truth-assisted ORACLE upper bound, NOT blind or actual human-review performance. Candidate clicks counted but user evaluation unmeasured.',
  sourceSha256:record.sourceSha256,seedMarks:record.markers.reduce((s,p)=>s+p.seeds.length,0),candidateClicks:selectedIds.length,
  candidatesListed:status.candidates.length,totalCandidates:status.totalCandidates,omittedCandidates:status.omittedCandidates,
  omittedPurePixels:components.slice(status.candidates.length).filter(p=>p.pure).reduce((s,p)=>s+p.pixels,0),
  rejectedMixedComponents:listed.filter(p=>!p.pure).length,selectedIds,
  reviewedBudgets,candidates:status.candidates,componentTruth:components.map(({indices,...p})=>p),metrics,total,
  preservation:{sourceAndDuplicateExact:true,partImagesExact:true,undoExact:true}}
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({scope:report.scope,seedMarks:report.seedMarks,candidateClicks:report.candidateClicks,candidatesListed:report.candidatesListed,totalCandidates:report.totalCandidates,omittedCandidates:report.omittedCandidates,omittedPurePixels:report.omittedPurePixels,rejectedMixedComponents:report.rejectedMixedComponents,reviewedBudgets:reviewedBudgets.map(({ids,...b})=>b),total},null,2))
}finally{app.close()}
