// Frozen original holdout evaluator. No training or seed changes based on results.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {bitmap,blit,bounds,decode,png,region,set} from '../../../core/raster.js'
const repo=resolve(process.argv[2]??'.'),fixtureDir=resolve(process.argv[3]??'sample/pro-reference-intelligence-g/holdout'),out=resolve(process.argv[4]??fixtureDir)
mkdirSync(out,{recursive:true})
const manifest=JSON.parse(readFileSync(join(fixtureDir,'frozen-manifest.json')))
const {studio}=await import(pathToFileURL(join(repo,'sdk.js')))
const app=studio({database:':memory:'})
const hash=b=>createHash('sha256').update(b).digest('hex')
const img=s=>decode(Buffer.from(s,'base64')),data=b=>png(b).toString('base64')
const read=(p,expected)=>{const b=readFileSync(join(fixtureDir,p));assert.equal(hash(b),expected,p+' frozen hash');return decode(b)}
const save=(p,b)=>{const f=join(out,p);mkdirSync(resolve(f,'..'),{recursive:true});writeFileSync(f,png(b))}
const ratio=(a,b)=>b?Math.round(10000*a/b)/100:null
const report={schema:'independent-reference-holdout-eval-v1',fixtureCommit:'46986b4',fixturesSha256:hash(readFileSync(join(fixtureDir,'frozen-manifest.json'))),repositoryRevision:spawnSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).stdout.trim()||'unknown',training:[],fixtures:[],geometry:{}}
async function call(t,a={}){return app.call(t,a)}
const project=(await call('project.create',{name:'Frozen independent original holdout'})).result.id
const go=async(t,a={})=>(await call(t,{projectId:project,...a})).result
const full=async(t,a={})=>call(t,{projectId:project,...a})
const ver=async()=> (await full('workspace.inspect')).version
const seed=async (name,art)=>{
 const a=(await go('image.import',{name,png:data(art)})).asset
 return {assetId:a.id,layerId:a.layers[0].id}
}
const selection=(r,x,y,width=1,height=1)=>go('selection.create_mask',{assetId:r.assetId,mode:'rectangle',x,y,width,height})
const reject=async(t,a)=>{try{await full(t,a);return null}catch(e){return String(e.message??e)}}
const colors=im=>{
 const m=new Map()
 for(let i=0;i<im.data.length;i+=4)if(im.data[i+3]){const rgb='#'+im.data.subarray(i,i+3).toString('hex');m.set(rgb,(m.get(rgb)??0)+1)}
 return m
}
function score(f,source,shared,truthtable,prediction,known){
 const n=f.w*f.h,owner=new Array(n).fill(null),collisions=[]
 const summary={sourceOpaque:0,eligibleVisible:0,protectedOrOccluded:0,knownEligible:0,unknownEligible:0,sharedEligible:0,
  selected:0,truePositive:0,falsePositive:0,wrongKnown:0,unknownAccepted:0,sharedAccepted:0,protectedOrOccludedAccepted:0,backgroundAccepted:0,perClass:{}}
 for(const [label,im] of prediction){for(let i=0;i<n;i++)if(im.data[i*4+3]){
  assert.equal(im.data[i*4+3],255,'selected mask contains partial alpha')
  if(owner[i])collisions.push(i);owner[i]=label
 }}
 assert.equal(collisions.length,0,'overlapping extraction masks')
 for(let i=0;i<n;i++){
  const x=i%f.w,y=Math.floor(i/f.w),at=i*4,pred=owner[i],truth=truthtable[i]
  const sourceAlpha=source.data[at+3]
  if(!sourceAlpha){if(pred)summary.backgroundAccepted++;continue}
  summary.sourceOpaque++
  const blocked=(f.protectedPoint?.x===x&&f.protectedPoint?.y===y)||(f.occluder&&x>=f.occluder.x&&x<f.occluder.x+f.occluder.width&&y>=f.occluder.y&&y<f.occluder.y+f.occluder.height)
  if(blocked){
   summary.protectedOrOccluded++;if(pred)summary.protectedOrOccludedAccepted++;continue
  }
  summary.eligibleVisible++;const k=known.includes(truth);if(k)summary.knownEligible++;else summary.unknownEligible++
  if(shared.data[at+3])summary.sharedEligible++
  const row=summary.perClass[truth]??={eligible:0,selected:0,correct:0}
  row.eligible++
  if(!pred)continue
  summary.selected++;row.selected++;if(shared.data[at+3])summary.sharedAccepted++
  if(pred===truth&&k){summary.truePositive++;row.correct++}else{summary.falsePositive++;if(k)summary.wrongKnown++;else summary.unknownAccepted++}
 }
 for(const row of Object.values(summary.perClass))row.recallPct=ratio(row.correct,row.eligible)
 summary.precisionPct=ratio(summary.truePositive,summary.selected)
 summary.coveragePct=ratio(summary.selected,summary.eligibleVisible)
 summary.knownRecallPct=ratio(summary.truePositive,summary.knownEligible)
 summary.unknownFalseAcceptPct=ratio(summary.unknownAccepted,summary.unknownEligible)
 summary.sharedAcceptedPct=ratio(summary.sharedAccepted,summary.sharedEligible)
 summary.residualEligible=summary.eligibleVisible-summary.selected
 return summary
}
function scoresFromSheet(f,source,shared,truth,r,kind){
 const sheet=img(kind==='segmentation'?r.contactSheet:r.data),pred=[]
 const parts=kind==='segmentation'?r.parts:r.groups
 for(const p of parts){
  const cell=r.layout.cells.find(c=>c.kind==='part'&&c.name===p.name)
  if(!cell){if(!p.pixels)continue;throw Error('missing returned mask cell '+p.name)}
  const slice=region(sheet,cell.x,cell.y,cell.width,cell.height)
  assert.equal(slice.w,f.w);assert.equal(slice.h,f.h)
  const n=slice.data.reduce((count,v,i)=>count+(i%4===3&&v?1:0),0)
  assert.equal(n,p.pixels)
  // Isolated selected pixels must retain exact original RGB; no synthesis.
  for(let i=0;i<slice.data.length;i+=4)if(slice.data[i+3])assert.deepEqual(slice.data.subarray(i,i+4),source.data.subarray(i,i+4))
  pred.push([kind==='segmentation'?p.name:p.material,slice])
 }
 const known=kind==='segmentation'?f.parts.map(p=>p.name):['wood','glass','metal']
 return {sheet,score:score(f,source,shared,truth,pred,known)}
}
try {
 const prepared=[]
 const allColors=new Set()
 for(const f of manifest.fixtures){const source=read(f.slug+'/source.png',f.sourceHash);for(const c of colors(source).keys())allColors.add(c)}
 // Fixture-author palette for exact native preparation only; not used as semantic evidence.
 await go('style.update',{patch:{palette:[...allColors],locked:false}})
 for(const f of manifest.fixtures){
  const source=read(f.slug+'/source.png',f.sourceHash),shared=read(f.slug+'/shared-colors.png',f.sharedHash)
  const truth=new Array(f.w*f.h).fill(null)
  for(const [label,m] of Object.entries(f.classes)){
   const im=read(f.slug+'/truth-'+label+'.png',m.maskHash)
   let n=0;for(let i=0;i<truth.length;i++)if(im.data[i*4+3]){
    assert.equal(truth[i],null);truth[i]=label;n++
   }
   assert.equal(n,m.pixels)
  }
  for(let i=0;i<truth.length;i++)assert.equal(!!truth[i],!!source.data[i*4+3])
  const box=bounds(source)
  const nativeReq={data:data(source),width:box.w+4,height:box.h+4,padding:2,alphaThreshold:128,background:'transparent'}
  const p=await go('reference.prepare_preview',nativeReq)
  const native=img(p.data),truthCrop=blit(bitmap(box.w+4,box.h+4),region(source,box.x,box.y,box.w,box.h),2,2)
  const small=await go('reference.prepare_preview',{...nativeReq,width:32,height:32})
  const smallIm=img(small.data),sourceColors=colors(source),smallColors=colors(smallIm)
  const rare=[...sourceColors.entries()].filter(([c,n])=>n<=3)
  const row={slug:f.slug,preparation:{nativePixelExact:native.data.equals(truthCrop.data),nativeMetrics:p.metrics,resize32:{metrics:small.metrics,sourceColors:sourceColors.size,outputColors:smallColors.size,rareColors:rare.map(([c,n])=>({color:c,sourcePixels:n,outputPixels:smallColors.get(c)??0})),rareColorsLost:rare.filter(([c])=>!smallColors.has(c)).map(([c])=>c)}}}
  assert.ok(row.preparation.nativePixelExact,'same-native-scale prep changed source pixels')
  save(f.slug+'/prepare-native.png',native);save(f.slug+'/prepare-32.png',smallIm)
  const ref=await seed(f.name,source)
  if(f.protectedPoint){await selection(ref,f.protectedPoint.x,f.protectedPoint.y);await go('protected_regions.save',{assetId:ref.assetId,name:'Author critical accent'});await go('selection.create_mask',{assetId:ref.assetId,mode:'clear'})}
  if(f.occluder){
   const {layerId}=await go('layer.create',{assetId:ref.assetId,name:'Opaque occlusion control'})
   const {x,y,width,height,color}=f.occluder
   await go('draw.stroke',{assetId:ref.assetId,layerId,kind:'rectangle',filled:true,color,points:[[x,y],[x+width-1,y+height-1]]})
  }
  const before=await go('render.preview',{assetId:ref.assetId})
  if(f.occluder){const b=img(before.data),o=f.occluder;for(let y=o.y;y<o.y+o.height;y++)for(let x=o.x;x<o.x+o.width;x++)assert.equal('#'+b.data.subarray((y*b.w+x)*4,(y*b.w+x)*4+3).toString('hex'),o.color,'occluder setup must visibly cover source')}
  const beforeVersion=await ver()
  // Three predeclared arms: seed-only, explicit swatches local, strict shared RGB residual.
  row.segmentation=[]
  for(const policy of ['seed-only','swatches-local','swatches-residual']){
   const request={...ref,expectedVersion:beforeVersion,includeContactSheet:true,
    parts:policy==='seed-only'?f.parts.map(({name,seeds})=>({name,seeds})):f.parts,
    sharedColorPolicy:policy==='swatches-residual'?'residual':'local',
    ...(policy==='swatches-residual'?{disconnectedReview:{}}:{})}
   const p=await go('reference_segmentation.preview',request)
   const {sheet,score}=scoresFromSheet(f,source,shared,truth,p,'segmentation')
   save(f.slug+'/segmentation-'+policy+'.png',sheet)
   row.segmentation.push({policy,status:p.status,reason:p.reason,counts:p.counts,disconnectedCandidates:p.disconnectedReview?.totalCandidates??null,...score})
   assert.equal(await ver(),beforeVersion,'preview wrote project data')
   if(policy==='swatches-residual'){
    assert.equal(score.sharedAccepted,0,'strict shared color reassignment')
    assert.equal(score.protectedOrOccludedAccepted,0,'guard skipped')
    if(p.canApply){
     const a=await go('reference_segmentation.apply',{...request,fingerprint:p.fingerprint,approved:true})
     const copy=await go('render.preview',{assetId:a.assetId})
     assert.equal(copy.data,before.data,'reviewed copy changed visible original')
     assert.equal((await go('render.preview',{assetId:ref.assetId})).data,before.data)
     row.segmentation.at(-1).applyExact=true
     await go('history.undo')
     // Undo changes version, but original still exactly unchanged.
     assert.equal((await go('render.preview',{assetId:ref.assetId})).data,before.data)
    }else row.segmentation.at(-1).applyExact=null
   }
  }
  // Opt-in exact shared island discovery is a review workflow, not an
  // inferred label. The author masks witness when one whole-RGB candidate
  // contains two different materials; those islands MUST NOT be assigned.
  const islandReq={...ref,expectedVersion:await ver(),parts:f.parts,sharedColorPolicy:'residual',disconnectedReview:{sharedAssignments:[]},includeContactSheet:true}
  try{
   const islands=await go('reference_segmentation.preview',islandReq)
   const selected=[],mixed=[]
   for(const c of (islands.disconnectedReview?.candidates??[]).filter(c=>c.shared)){
    const i=c.anchor.y*f.w+c.anchor.x,queue=[i],seen=new Set(queue),owners=new Set()
    const blocked=(x,y)=>(f.protectedPoint?.x===x&&f.protectedPoint?.y===y)||(f.occluder&&x>=f.occluder.x&&x<f.occluder.x+f.occluder.width&&y>=f.occluder.y&&y<f.occluder.y+f.occluder.height)
    const visit=(x,y)=>{
     if(x<0||y<0||x>=f.w||y>=f.h||blocked(x,y))return
     const k=y*f.w+x,at=k*4
     if(seen.has(k)||!shared.data[at+3]||'#'+source.data.subarray(at,at+3).toString('hex')!==c.rgb)return
     seen.add(k);queue.push(k)
    }
    for(let j=0;j<queue.length;j++){const k=queue[j],x=k%f.w,y=Math.floor(k/f.w);owners.add(truth[k]);visit(x-1,y);visit(x+1,y);visit(x,y-1);visit(x,y+1)}
    assert.equal(queue.length,c.pixels,'candidate geometry differs from independent 4-neighbor shared RGB walk')
    const partIndex=owners.size===1?f.parts.findIndex(p=>p.name===[...owners][0]):-1
    if(partIndex>=0&&c.partIndices.includes(partIndex))selected.push({id:c.id,partIndex})
    else mixed.push({rgb:c.rgb,pixels:c.pixels,truthLabels:[...owners].sort(),decision:'abstain mixed material island'})
   }
   row.sharedIslandReview={status:'available',candidates:selected.length+mixed.length,confirmed:selected.length,abstained:mixed,policy:'Explicit author review only, never assign mixed-label complete island'}
   const reviewed=await go('reference_segmentation.preview',{...islandReq,disconnectedReview:{sharedAssignments:selected}})
   const {sheet,score}=scoresFromSheet(f,source,shared,truth,reviewed,'segmentation')
   save(f.slug+'/shared-reviewed.png',sheet);row.sharedIslandReview.metrics=score
   assert.equal(score.falsePositive,0,'explicit reviewed native islands mislabel source')
   if(mixed.length&&selected.length===0)assert.equal(score.sharedAccepted,0)
  }catch(e){row.sharedIslandReview={status:'unsupported-or-failed',error:String(e.message??e)}}
  // Baseline with no examples must abstain; training later uses disjoint sources.
  const request={...ref,materials:['wood','glass','metal'],expectedVersion:await ver()}
  const empty=await go('reference_material.preview',request)
  row.noExamples={status:empty.status,reason:empty.reason,counts:empty.counts}
  assert.equal(empty.status,'abstain');assert.equal(empty.counts.classifiedPixels,0)
  prepared.push({f,source,shared,truth,ref,row})
  report.fixtures.push(row)
 }
 // These six authored, independent examples were frozen before any holdout evaluation.
 for(const t of manifest.training){
  const art=read(t.slug,t.sourceHash),r=await seed(t.slug,art)
  const s=t.sample;await selection(r,s.x,s.y,s.width,s.height)
  const sample=await go('material_samples.add',{...r,material:t.material,descriptor:'appearance-v2',confirmed:true,expectedVersion:await ver()})
  report.training.push({slug:t.slug,material:t.material,confirmed:true})
 }
 for(const q of prepared){
  const {f,source,shared,truth,ref,row}=q
  row.material=[]
  for(const method of ['appearance-v2','local-prototypes']){
   const req={...ref,materials:['wood','glass','metal'],method,expectedVersion:await ver()}
   const p=await go('reference_material.preview',req)
   const {sheet,score}=scoresFromSheet(f,source,shared,truth,p,'material')
   save(f.slug+'/material-'+method+'.png',sheet)
   row.material.push({method,status:p.status,reason:p.reason,counts:p.counts,eligibleMaterials:p.eligibility.eligibleMaterials,...score})
   assert.equal(score.protectedOrOccludedAccepted,0)
  }
 }
 // Exact-width silhouette projection proof. Legacy test uses no new option; the
 // candidate's opt-in is evaluated solely against previously frozen oracle.
 const f=manifest.control,source=read(f.slug+'/source.png',f.sourceHash),oracle=read(f.slug+'/oracle.png',f.oracleHash),r=await seed('Independent ironwork lattice',source)
 const req={...r,expectedVersion:await ver(),planar:true,sourceRect:f.sourceRect,target:f.target}
 report.geometry.legacyError=await reject('reference_plane.preview',req)
 report.geometry.optInError=null
 try{
  const p=await go('reference_plane.preview',{...req,preserveSilhouette:true})
  const after=img(p.after);save(f.slug+'/projected.png',after)
  report.geometry.optIn={oracleExact:after.data.equals(oracle.data),metrics:p.metrics,silhouette:p.silhouette??p.metrics?.silhouette??null}
  assert.ok(report.geometry.optIn.oracleExact,'frozen forward projection differs from candidate')
  const negative=await reject('reference_plane.preview',{...req,target:f.negativeTarget,preserveSilhouette:true})
  assert.ok(negative,'compressing transparent lattice accepted');report.geometry.negativeCompressionError=negative
  const applied=await go('reference_plane.apply',{...req,preserveSilhouette:true,fingerprint:p.fingerprint,approved:true})
  assert.ok(img((await go('render.preview',{assetId:applied.assetId})).data).data.equals(oracle.data),'geometry apply differs from frozen oracle')
  report.geometry.optIn.applyOracleExact=true
  await go('history.undo')
  // Fixed derived negative controls from the frozen lattice. Deliberately
  // create partial alpha on an opaque corner and a nonempty target collision;
  // these are never used to tune or score the positive geometry oracle.
  const partial={...source,data:Buffer.from(source.data)}
  partial.data[(f.sourceRect.y*partial.w+f.sourceRect.x)*4+3]=128
  const pp=await seed('Partial alpha negative lattice',partial)
  const invalid=await reject('reference_plane.preview',{...req,...pp,expectedVersion:await ver(),preserveSilhouette:true})
  assert.ok(invalid,'partial alpha source accepted');report.geometry.negativePartialError=invalid
  const occupied={...source,data:Buffer.from(source.data)}
  const [tx,ty]=f.target[0]
  set(occupied,tx,ty,[102,99,91,255])
  const op=await seed('Occupied destination negative lattice',occupied)
  const collision=await reject('reference_plane.preview',{...req,...op,expectedVersion:await ver(),preserveSilhouette:true})
  assert.ok(collision,'occupied target accepted');report.geometry.negativeCollisionError=collision
 }catch(e){report.geometry.optInError=String(e.message??e)}
 assert.equal((await go('render.preview',{assetId:r.assetId})).data,data(source))
 writeFileSync(join(out,'evaluation.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({fixtures:report.fixtures.map(f=>({slug:f.slug,prepExact:f.preparation.nativePixelExact,resizeRareLost:f.preparation.resize32.rareColorsLost,seg:f.segmentation.map(s=>({policy:s.policy,status:s.status,precision:s.precisionPct,coverage:s.coveragePct,unknownFalseAccept:s.unknownFalseAcceptPct,sharedAccepted:s.sharedAcceptedPct})),material:f.material.map(s=>({method:s.method,status:s.status,precision:s.precisionPct,coverage:s.coveragePct,unknownFalseAccept:s.unknownFalseAcceptPct,sharedAccepted:s.sharedAcceptedPct}))})),geometry:report.geometry}))
}finally{await app.close()}
