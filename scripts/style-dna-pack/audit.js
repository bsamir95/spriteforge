// Source-only, read-only audit over the real SDK. No style inference or asset mutation.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {decode,bounds} from '../../core/raster.js'
import {measureReferencePalette} from '../../core/reference-style-fit.js'
import {detectNativePixelGrid} from '../../core/pixel-grid-refinement.js'

export const PACK_LIMITS=Object.freeze({entries:32,pixels:4194304,side:2048})
const entryKeys=new Set(['assetId','role','frame','sourcePerspective','sourceLighting','physicalBoundsCells','expectedGridStep','requireBinaryAlpha'])
const cleanLabel=x=>typeof x==='string'&&x.trim().length>0&&x.length<=128
const cmp=(a,b)=>a.normalize('NFC').trim().toLowerCase()===b.normalize('NFC').trim().toLowerCase()
const declaration=(source,target)=>({source:source??null,target,status:source===undefined?'unknown':cmp(source,target)?'match':'mismatch',evidence:source===undefined?'not-observed':'reviewer-declared'})
const round=n=>Math.round(n*10000)/10000
const hash=b=>createHash('sha256').update(b).digest('hex')
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype
const range=x=>Array.isArray(x)&&x.length===2&&x.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=128)&&x[0]<=x[1]
function validatedEntries(entries,limit=PACK_LIMITS.entries){
 assert.ok(Array.isArray(entries)&&entries.length>0&&entries.length<=limit,`Choose 1–${limit} asset/frame entries`)
 const seen=new Set()
 return entries.map(e=>{
  assert.ok(plain(e)&&Object.keys(e).every(k=>entryKeys.has(k))&&cleanLabel(e.assetId)&&cleanLabel(e.role),'Invalid audit entry')
  const frame=e.frame===undefined?0:e.frame
  assert.ok(Number.isInteger(frame)&&frame>=0&&frame<240,'Invalid frame')
  for(const k of ['sourcePerspective','sourceLighting'])assert.ok(e[k]===undefined||cleanLabel(e[k]),'Invalid reviewer declaration')
  if(e.physicalBoundsCells!==undefined){
   assert.ok(plain(e.physicalBoundsCells)&&Object.keys(e.physicalBoundsCells).sort().join()==='height,width'&&range(e.physicalBoundsCells.width)&&range(e.physicalBoundsCells.height),'Invalid explicit visible-bounds ranges')
  }
  if(e.requireBinaryAlpha!==undefined)assert.equal(typeof e.requireBinaryAlpha,'boolean','Invalid alpha policy')
  if(e.expectedGridStep!==undefined)assert.ok(Number.isInteger(e.expectedGridStep)&&e.expectedGridStep>=1&&e.expectedGridStep<=16,'Invalid expected grid step')
  const k=JSON.stringify([e.assetId,frame]);assert.ok(!seen.has(k),'Duplicate asset/frame entry');seen.add(k)
  return {...structuredClone(e),frame}
 })
}
function sampledFit(asset,image,style,entry){
 const {palette,...native}=measureReferencePalette(image,style.palette)
 return {native:{width:image.w,height:image.h,bounds:bounds(image),...native},palette:{locked:style.locked,...palette},
  recorded:Object.fromEntries(['pixelScale','tileSize','worldScale'].flatMap(k=>[[k,asset[k]],[k+'Status',asset[k]===style[k]?'match':'mismatch']]).concat([['evidence','metadata-only']])),
  declarations:{perspective:declaration(entry.sourcePerspective,style.perspective),lighting:declaration(entry.sourceLighting,style.lighting)},
  grid:detectNativePixelGrid(image)}
}
function metadataHash(profile){
 return hash(Buffer.from(JSON.stringify(profile)))
}
function opaqueBounds(image){
 let left=image.w,top=image.h,right=-1,bottom=-1
 for(let y=0;y<image.h;y++)for(let x=0;x<image.w;x++)if(image.data[(y*image.w+x)*4+3]===255){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
 return right<0?null:{x:left,y:top,w:right-left+1,h:bottom-top+1}
}
function dimensionEvidence(box,tileSize,limits){
 const actual=box?{width:round(box.w/tileSize),height:round(box.h/tileSize)}:null
 const status=!actual||!limits?'unknown':box.w/tileSize>=limits.width[0]&&box.w/tileSize<=limits.width[1]&&box.h/tileSize>=limits.height[0]&&box.h/tileSize<=limits.height[1]?'match':'mismatch'
 return {status,actual,limits:limits??null,evidence:'fully-opaque-visible-bounds-in-project-tile-units-only',physicalSize:'not-verified'}
}
function gridEvidence(grid,contract,expected){
 const c=contract?.pixelGrid??null
 const status=c?.aligned===false?'mismatch':expected!==undefined&&c&&c.aligned===true?(c.step===expected?'match':'mismatch'):'unknown'
 return {status,expectedStep:expected??null,declaredContract:c,diagnosis:{status:grid.status,reason:grid.reason,candidates:grid.candidates.map(x=>({scale:x.scale,phaseX:x.phaseX,phaseY:x.phaseY}))},
  evidence:c?'recorded-grid-contract':'exact-block-pattern-only',warning:grid.candidates.length?'possible-upscale-not-proof-of-intent':null}
}
const tally=(rows,key)=>Object.fromEntries(['match','mismatch','unknown','advisory'].map(s=>[s,rows.filter(r=>r[key]===s).length]))
function resultSummary(rows,coverage,totalPixels){
 const keys=Object.keys(rows[0].checks)
 return {assetCount:coverage.length,frameCount:rows.length,nativePixels:totalPixels,technicalStatus:Object.fromEntries(['match','mismatch','review-required'].map(s=>[s,rows.filter(r=>r.technicalStatus===s).length])),checks:Object.fromEntries(keys.map(k=>[k,tally(rows.map(r=>r.checks),k)]))}
}
export async function auditStylePack(app,options={}){
 assert.ok(plain(options)&&Object.keys(options).every(k=>['entries','requireLockedPalette'].includes(k)),'Invalid audit options')
 const {entries,requireLockedPalette=true}=options
 assert.ok(typeof requireLockedPalette==='boolean','Invalid palette audit preference')
 const requests=validatedEntries(entries)
 const first=await app.call('style.get');assert.ok(first.ok,'Style profile read failed');const version=first.version,style=first.result.style
 const read=async(tool,args={})=>{
  const r=await app.call(tool,args)
  if(!r.ok)throw Object.assign(new Error(r.error?.message??'Read failed'),{code:r.error?.code})
  assert.equal(r.version,version,'Project changed during audit; retry with a stable revision')
  return r.result
 }
 const assets=new Map()
 let totalPixels=0
 for(const e of requests){
  let a=assets.get(e.assetId)
  if(!a){a=(await read('asset.inspect',{assetId:e.assetId})).asset;assets.set(e.assetId,a)}
  assert.ok(a.width>0&&a.height>0&&a.width<=PACK_LIMITS.side&&a.height<=PACK_LIMITS.side&&e.frame<a.frames.length,'Invalid native canvas or frame')
  totalPixels+=a.width*a.height
  assert.ok(totalPixels<=PACK_LIMITS.pixels,'Pack exceeds 4 megapixel native frame budget')
 }
 // Existing prop-kit tool is the canonical opaque bounds measurement for eligible
 // static assets, including non-prop static categories. Animated or larger sources
 // use the actual frame's opaque bounds; no rescaling or shape-comparison copy.
 const staticOpaque=new Map()
 const eligible=requests.filter(e=>{const a=assets.get(e.assetId);return a.frames.length===1&&a.width<=256&&a.height<=256})
 for(let i=0;i<eligible.length;i+=12){
  const result=await read('quality.review_prop_kit',{items:eligible.slice(i,i+12).map(e=>({assetId:e.assetId}))})
  for(const row of result.items){const b=row.opaqueBounds;staticOpaque.set(row.assetId,b?{x:b.x,y:b.y,w:b.width,h:b.height}:null)}
 }
 const rows=[]
 for(const e of requests){
  const a=assets.get(e.assetId),args={assetId:e.assetId,frame:e.frame}
  let fit,contract=null,contractError=null,opaqueBox=staticOpaque.get(e.assetId)
  const data=Buffer.from((await read('render.preview',args)).data,'base64'),image=decode(data)
  assert.equal(image.w,a.width);assert.equal(image.h,a.height)
  // Actual rendered frame for animations: static fit intentionally rejects multi-frame sources.
  if(a.frames.length===1){
   fit=await read('reference_style.fit',{assetId:e.assetId,...(e.sourcePerspective===undefined?{}:{sourcePerspective:e.sourcePerspective}),...(e.sourceLighting===undefined?{}:{sourceLighting:e.sourceLighting})})
   assert.equal(fit.reviewedVersion,version)
  }else{
   fit=sampledFit(a,image,style,e);opaqueBox=opaqueBounds(image)
  }
  if(opaqueBox===undefined)opaqueBox=opaqueBounds(image)
  // Export contract checks the actual palette, RGBA, bounds, grid, pivot, collision.
  // Metadata is used; the ZIP payload is deliberately discarded and not returned.
  if(fit.native.visiblePixels){
   let exported
   try{exported=await read('export.reusable_asset',args)}catch(error){
    // The canonical export contract rejects invalid pivot/collision metadata.
    // Other failures (stale/version/transport) fail the entire audit.
    if(error.code!=='INVALID_ARGUMENT'||!/(Pivot is outside the canvas|Collision box is outside the canvas)/.test(error.message))throw error
    contractError=error.message
   }
   if(exported){contract=exported.metadata
    assert.deepEqual(contract.bounds,fit.native.bounds)
    assert.equal(contract.alpha.partial,fit.native.partialAlphaPixels)
    if(style.locked)assert.equal(contract.palette.outsidePalettePixels,fit.palette.outsidePixels)
    assert.equal(contract.frame,e.frame)
    assert.equal(contract.sha256.rgba,hash(image.data),'Rendered frame differs from exported contract')
    assert.equal(contract.sha256.png,hash(data),'Rendered PNG differs from exported contract')
   }
  }else contractError='empty-artwork-cannot-export'
  const rgbStatus=!fit.native.visiblePixels?'unknown':style.locked?(fit.palette.outsidePixels?'mismatch':'match'):(fit.palette.outsidePixels||requireLockedPalette?'advisory':'match')
  const alphaStatus=!fit.native.visiblePixels?'unknown':fit.native.partialAlphaPixels?(e.requireBinaryAlpha?'mismatch':'advisory'):'match'
  const scale={pixelScale:{recorded:a.pixelScale,target:style.pixelScale,status:fit.recorded.pixelScaleStatus,evidence:'metadata-only'},
    tileSize:{recorded:a.tileSize,target:style.tileSize,status:fit.recorded.tileSizeStatus,evidence:'metadata-only'},
    worldScale:{recorded:a.worldScale,target:style.worldScale,status:fit.recorded.worldScaleStatus,evidence:'metadata-only'}}
  const visibleBounds=dimensionEvidence(opaqueBox,style.tileSize,e.physicalBoundsCells)
  const grid=gridEvidence(fit.grid,contract,e.expectedGridStep)
  const checks={palette:rgbStatus,alpha:alphaStatus,grid:grid.status,physicalBounds:visibleBounds.status,pixelScale:scale.pixelScale.status,tileSize:scale.tileSize.status,worldScale:scale.worldScale.status,
    perspective:fit.declarations.perspective.status,lighting:fit.declarations.lighting.status,assetContract:contract?'match':'mismatch'}
  const hard=['palette','alpha','grid','physicalBounds','assetContract']
  const technicalStatus=hard.some(k=>checks[k]==='mismatch')?'mismatch':Object.values(checks).every(s=>s==='match')?'match':'review-required'
  rows.push({assetId:e.assetId,name:a.name,role:e.role,frame:e.frame,frameCount:a.frames.length,technicalStatus,checks,
   native:{...fit.native,opaqueBounds:opaqueBox,scope:'visible-composite-frame-only'},palette:{...fit.palette,status:rgbStatus},alpha:{status:alphaStatus,partialPixels:fit.native.partialAlphaPixels,requireBinaryAlpha:e.requireBinaryAlpha??false},
   declaredScale:scale,visibleBounds,grid,declarations:fit.declarations,contract:contract?{status:'exported',sha256:contract.sha256,bounds:contract.bounds,pivot:contract.pivot,collision:contract.collision??null,paletteTruncated:contract.palette.truncated}: {status:'unavailable',reason:contractError},
   artReview:'required',artisticScore:null,reward:null})
 }
 const final=await read('style.get')
 assert.equal(metadataHash(final.style),metadataHash(style),'Style profile changed during audit')
 const coverage=[...assets.values()].map(a=>{const frames=requests.filter(e=>e.assetId===a.id).map(e=>e.frame).sort((x,y)=>x-y);return {assetId:a.id,frames,totalFrames:a.frames.length,coverage:frames.length===a.frames.length?'all':'sampled'}})
 return {schemaVersion:1,status:'human-visual-review-required',reviewedVersion:version,profile:{id:style.id,version:style.version,sha256:metadataHash(style),palette:style.palette,locked:style.locked,tileSize:style.tileSize,pixelScale:style.pixelScale,worldScale:style.worldScale,perspective:style.perspective,lighting:style.lighting},
  policy:{requireLockedPalette,unlockedPalette:'advisory-only',physicalBounds:'explicit role-specific fully opaque visible bounds, not world dimensions',grid:'candidate is not proof of resolution intent',context:'declared only',hiddenLayers:'not-audited',artisticScore:null,reward:null},
  entries:rows,coverage,summary:resultSummary(rows,coverage,totalPixels)}
}

// 100-entry research batch runner. It never bypasses the single-pack budget;
// explicit preflight and after-each-chunk version/profile checks forbid mixed revisions.
export const BATCH_LIMITS=Object.freeze({entries:100,pixels:16777216})
export async function auditStylePackBatches(app,options={}){
 assert.ok(plain(options)&&Object.keys(options).every(k=>['entries','requireLockedPalette'].includes(k)),'Invalid audit options')
 const {entries,requireLockedPalette=true}=options
 assert.equal(typeof requireLockedPalette,'boolean')
 const requests=validatedEntries(entries,BATCH_LIMITS.entries)
 const baseline=await app.call('style.get')
 assert.ok(baseline.ok,'Style profile read failed')
 const version=baseline.version,profileHash=metadataHash(baseline.result.style)
 const assets=new Map(),chunks=[]
 let total=0,chunk=[],chunkPixels=0
 for(const entry of requests){
  let a=assets.get(entry.assetId)
  if(!a){const r=await app.call('asset.inspect',{assetId:entry.assetId});assert.ok(r.ok,r.error?.message);assert.equal(r.version,version,'Project changed during preflight');a=r.result.asset;assets.set(entry.assetId,a)}
  const n=a.width*a.height
  assert.ok(a.width>0&&a.height>0&&a.width<=PACK_LIMITS.side&&a.height<=PACK_LIMITS.side&&n<=PACK_LIMITS.pixels&&entry.frame<a.frames.length,'Invalid native canvas or frame')
  total+=n;assert.ok(total<=BATCH_LIMITS.pixels,'Batch exceeds 16 megapixel budget')
  if(chunk.length&&(chunk.length===PACK_LIMITS.entries||chunkPixels+n>PACK_LIMITS.pixels)){chunks.push(chunk);chunk=[];chunkPixels=0}
  chunk.push(entry);chunkPixels+=n
 }
 if(chunk.length)chunks.push(chunk)
 const reports=[]
 for(const selected of chunks){
  const r=await auditStylePack(app,{entries:selected,requireLockedPalette})
  assert.equal(r.reviewedVersion,version,'Project changed between audit chunks')
  assert.equal(r.profile.sha256,profileHash,'Style changed between audit chunks')
  reports.push(r)
 }
 const final=await app.call('style.get');assert.ok(final.ok);assert.equal(final.version,version,'Project changed during batch audit');assert.equal(metadataHash(final.result.style),profileHash)
 const rows=reports.flatMap(r=>r.entries)
 assert.equal(rows.length,requests.length)
 const coverage=[...assets.values()].map(a=>{const frames=requests.filter(e=>e.assetId===a.id).map(e=>e.frame).sort((x,y)=>x-y);return {assetId:a.id,frames,totalFrames:a.frames.length,coverage:frames.length===a.frames.length?'all':'sampled'}})
 return {...reports[0],entries:rows,coverage,summary:resultSummary(rows,coverage,total),batch:{chunks:reports.map(r=>({entries:r.entries.length,nativePixels:r.summary.nativePixels,reviewedVersion:r.reviewedVersion})),maxEntries:BATCH_LIMITS.entries}}
}
