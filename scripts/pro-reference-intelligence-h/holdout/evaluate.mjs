// Frozen independent H held-out benchmark. User-provided geometry and labels
// are separate from evidence-free recognition. No tuning from these scores.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {bitmap,blit,bounds,decode,png,region} from '../../../core/raster.js'
const repo=resolve(process.argv[2]??'.'),fixtureDir=resolve(process.argv[3]??'sample/pro-reference-intelligence-h/holdout'),out=resolve(process.argv[4]??fixtureDir)
mkdirSync(out,{recursive:true})
const manifest=JSON.parse(readFileSync(join(fixtureDir,'frozen-manifest.json')))
const {studio}=await import(pathToFileURL(join(repo,'sdk.js')))
const app=studio({database:':memory:'})
const hash=b=>createHash('sha256').update(b).digest('hex')
const img=s=>decode(Buffer.from(s,'base64')),data=b=>png(b).toString('base64')
const read=(p,expected)=>{const b=readFileSync(join(fixtureDir,p));assert.equal(hash(b),expected,p+' frozen hash');return decode(b)}
const save=(p,b)=>{const f=join(out,p);mkdirSync(resolve(f,'..'),{recursive:true});writeFileSync(f,png(b))}
const ratio=(a,b)=>b?Math.round(a/b*10000)/100:null
const report={schema:'h-independent-holdout-evaluation-v1',fixtureCommit:'76a4834',manifestHash:hash(readFileSync(join(fixtureDir,'frozen-manifest.json'))),revision:spawnSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).stdout.trim(),fixtures:[]}
const project=(await app.call('project.create',{name:'H native held-out part ownership'})).result.id
const full=async(t,a={})=>app.call(t,{projectId:project,...a}),go=async(t,a={})=>(await full(t,a)).result
const ver=async()=> (await full('workspace.inspect')).version
const err=async(t,a)=>{try{return {result:await go(t,a)}}catch(e){return {error:String(e.message??e)}}}
const rgbColors=im=>new Set(Array.from({length:im.w*im.h},(_,i)=>im.data[i*4+3]?'#'+im.data.subarray(i*4,i*4+3).toString('hex'):null).filter(Boolean))
function topology(im){
 const {w,h}=im,n=w*h,v=Uint8Array.from({length:n},(_,i)=>im.data[i*4+3]>0?1:0)
 function comps(val,dirs){const seen=new Uint8Array(n);let count=0,holes=0
  for(let i=0;i<n;i++)if(v[i]===val&&!seen[i]){
   count++;const q=[i];seen[i]=1;let border=false
   for(let k=0;k<q.length;k++){const j=q[k],x=j%w,y=Math.floor(j/w);if(!x||!y||x===w-1||y===h-1)border=true
    for(const [dx,dy] of dirs){const u=x+dx,t=y+dy;if(u<0||t<0||u>=w||t>=h)continue;const z=t*w+u;if(!seen[z]&&v[z]===val){seen[z]=1;q.push(z)}}}
   if(!border)holes++
  }return {count,holes}}
 return {fg:comps(1,[[-1,0],[0,-1],[1,0],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]).count,bgHoles:comps(0,[[-1,0],[0,-1],[1,0],[0,1]]).holes,opaque:v.reduce((a,b)=>a+b,0)}
}
const isProtected=(f,i)=>i===f.protectedPoint.y*f.w+f.protectedPoint.x
function scoreMask(f,source,truth,label,mask){
 let target=0,accept=0,tp=0,other=0,transparent=0,protectedAccepted=0
 for(let i=0;i<truth.length;i++){
  if(truth[i]===label&&!isProtected(f,i))target++
  if(!mask?.data[i*4+3])continue
  accept++
  if(isProtected(f,i))protectedAccepted++
  else if(!source.data[i*4+3])transparent++
  else if(truth[i]===label)tp++
  else other++
 }
 return {target,selected:accept,truePositive:tp,wrongPart:other,transparentAccepted:transparent,protectedAccepted,precisionPct:ratio(tp,accept),coveragePct:ratio(tp,target),residual:target-tp}
}
function scoreSheet(f,r,source,truth){
 const board=img(r.contactSheet),counts=[],seen=new Uint8Array(truth.length)
 for(const p of r.parts){
  const cell=r.layout.cells.find(c=>c.kind==='part'&&c.name===p.name)
  if(!cell){assert.equal(p.pixels,0);continue}
  const m=region(board,cell.x,cell.y,cell.width,cell.height)
  const s=scoreMask(f,source,truth,p.name,m);assert.equal(s.selected,p.pixels)
  for(let i=0;i<truth.length;i++)if(m.data[i*4+3]){assert.equal(seen[i],0);seen[i]=1;assert.deepEqual(m.data.subarray(i*4,i*4+4),source.data.subarray(i*4,i*4+4))}
  counts.push({label:p.name,...s})
 }
 const eligible=truth.filter((k,i)=>k&&!isProtected(f,i)).length
 const sum=k=>counts.reduce((n,r)=>n+r[k],0)
 return {counts,eligible,selected:sum('selected'),correct:sum('truePositive'),wrong:sum('wrongPart'),protectedAccepted:sum('protectedAccepted'),precisionPct:ratio(sum('truePositive'),sum('selected')),coveragePct:ratio(sum('selected'),eligible),correctCoveragePct:ratio(sum('truePositive'),eligible),residual:eligible-sum('selected')}
}
try {
 const sourcePixels=manifest.fixtures.map(f=>read(f.slug+'/source.png',f.sourceHash))
 await go('style.update',{patch:{palette:[...new Set(sourcePixels.flatMap(b=>[...rgbColors(b)]))],locked:false}})
 for(let k=0;k<manifest.fixtures.length;k++){
  const f=manifest.fixtures[k],source=sourcePixels[k],shared=read(f.slug+'/shared.png',f.sharedHash),truth=new Array(f.w*f.h).fill(null),masks=[]
  for(const part of f.parts){
   const m=read(f.slug+'/truth-'+part.name+'.png',part.maskHash);let n=0
   for(let i=0;i<truth.length;i++)if(m.data[i*4+3]){assert.equal(truth[i],null);truth[i]=part.name;n++}
   assert.equal(n,part.pixels)
   // Independently known exact author mask is the upper bound, NOT automatic inference.
   const safe={...m,data:Buffer.from(m.data)}
   safe.data.fill(0,(f.protectedPoint.y*f.w+f.protectedPoint.x)*4,(f.protectedPoint.y*f.w+f.protectedPoint.x)*4+4)
   masks.push({name:part.name,mask:data(safe)})
  }
  for(let i=0;i<truth.length;i++)assert.equal(!!truth[i],!!source.data[i*4+3])
  const box=bounds(source),req={data:data(source),width:box.w+4,height:box.h+4,padding:2,alphaThreshold:128,background:'transparent'}
  const native=img((await go('reference.prepare_preview',req)).data),expected=blit(bitmap(box.w+4,box.h+4),region(source,box.x,box.y,box.w,box.h),2,2)
  // Fixed task sizes: mechanical 48x48, building 64x64, plant 32x48.
  const reducedSize=[[48,48],[64,64],[32,48]][k]
  const small=img((await go('reference.prepare_preview',{...req,width:reducedSize[0],height:reducedSize[1]})).data)
  const srcRGB=rgbColors(source),dstRGB=rgbColors(small)
  const row={slug:f.slug,sharedPixels:f.sharedPixels,preparation:{nativeExact:native.data.equals(expected.data),originalTopology:topology(source),reducedSize,reducedTopology:topology(small),lostColors:[...srcRGB].filter(c=>!dstRGB.has(c))}}
  assert.ok(row.preparation.nativeExact)
  save(f.slug+'/reduced.png',small)
  const a=(await go('image.import',{name:f.name,png:data(source)})).asset,ref={assetId:a.id,layerId:a.layers[0].id}
  await go('selection.create_mask',{assetId:a.id,mode:'rectangle',...f.protectedPoint,width:1,height:1})
  await go('protected_regions.save',{assetId:a.id,name:'Author preserved accent'})
  await go('selection.create_mask',{assetId:a.id,mode:'clear'})
  const version=await ver(),before=await go('render.preview',{assetId:a.id})
  row.singlePart=[]
  // Anchors are fixed in frozen author fixture before results are seen.
  for(const p of f.parts){
   const r=await go('reference_part.preview',{...ref,...p.anchor,expectedVersion:version})
   const m=r.mask?img(r.mask):null
   row.singlePart.push({part:p.name,status:r.status,reason:r.reason,...scoreMask(f,source,truth,p.name,m)})
   if(r.mask)save(f.slug+'/single-'+p.name+'.png',m)
  }
  row.segment=[]
  for(const policy of ['seed-only','swatches-local','swatches-residual']){
   const request={...ref,expectedVersion:version,includeContactSheet:true,sharedColorPolicy:policy==='swatches-residual'?'residual':'local',
    parts:f.parts.map(({name,anchor,allowedColors})=>({name,seeds:[anchor],...(policy==='seed-only'?{}:{allowedColors})}))}
   const {result:r,error}=await err('reference_segmentation.preview',request)
   if(error){row.segment.push({policy,status:'reject',reason:error});continue}
   const s=scoreSheet(f,r,source,truth)
   save(f.slug+'/segment-'+policy+'.png',img(r.contactSheet))
   row.segment.push({policy,status:r.status,reason:r.reason,...s,metrics:r.counts})
  }
  assert.equal(await ver(),version,'read previews mutated state')
  // A coarse rectangle around the author's target part demonstrates how real
  // selection masks may admit other components. The rectangle is not adjusted
  // to boost its score, and proof is explicitly author-known not inferred.
  const primary=f.parts.find(p=>p.name===f.primary),mask=read(f.slug+'/truth-'+f.primary+'.png',primary.maskHash),b=bounds(mask)
  await go('selection.create_mask',{assetId:a.id,mode:'rectangle',x:b.x,y:b.y,width:b.w,height:b.h})
  const captured=await err('reference_component.capture_selection',{...ref,expectedVersion:await ver()})
  row.rectangleCapture=captured.error?{status:'reject',reason:captured.error}:{status:'ready',omittedTransparentPixels:captured.result.omittedTransparentPixels,...scoreMask(f,source,truth,f.primary,img(captured.result.data))}
  if(captured.result)save(f.slug+'/rectangle-capture.png',img(captured.result.data))
  await go('selection.create_mask',{assetId:a.id,mode:'clear'})
  // Exact authored masks, never discovered by the app, prove whether user-
  // reviewed masks can be saved without altering the original composite.
  const exactReq={...ref,expectedVersion:await ver(),parts:masks}
  const preview=await go('reference_component.multi_preview',exactReq)
  const applied=await go('reference_component.multi_apply',{...exactReq,fingerprint:preview.fingerprint})
  const actual=await go('render.preview',{assetId:applied.assetId})
  assert.equal(actual.data,before.data);assert.equal((await go('render.preview',{assetId:a.id})).data,before.data)
  let exact=0
  for(const p of applied.parts){
   const expected=img(masks.find(m=>m.name===p.name).mask)
   const rendered=img((await go('render.preview',{assetId:applied.assetId,layerId:p.layerId})).data)
   let n=0
   for(let i=0;i<truth.length;i++){
    assert.equal(!!rendered.data[i*4+3],!!expected.data[i*4+3])
    if(expected.data[i*4+3]){assert.deepEqual(rendered.data.subarray(i*4,i*4+4),source.data.subarray(i*4,i*4+4));n++}
   }exact+=n
  }
  await go('history.undo')
  assert.equal((await go('render.preview',{assetId:a.id})).data,before.data)
  row.authorMaskApply={exactComposite:true,layers:applied.parts.length,exactPixels:exact,residualPixels:preview.residualPixels,undoSourceExact:true,premiumOrRecognitionClaim:false}
  report.fixtures.push(row)
 }
 writeFileSync(join(out,'evaluation.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report.fixtures.map(f=>({slug:f.slug,preparation:f.preparation,single:f.singlePart.map(p=>[p.part,p.status,p.precisionPct,p.coveragePct]),seg:f.segment.map(p=>[p.policy,p.status,p.precisionPct,p.coveragePct,p.correctCoveragePct]),rect:f.rectangleCapture,exact:f.authorMaskApply}))))
}finally{await app.close()}
