// Read-only direct native pack QA. Existing render, prop bounds, style-fit
// measurements and asset raster contract stay authoritative. No PNG/ZIP encoding.
import {id,label,frameIndex,int,z,register} from './registry.js'
import {check,bounds} from './raster.js'
import {digest,findAsset} from './store.js'
import {measureReferencePalette,referenceStyleDeclarations,recordedStyleScale} from './reference-style-fit.js'
import {detectNativePixelGrid} from './pixel-grid-refinement.js'
import {measureOpaqueBounds} from './prop-kit-review.js'
import {describeAssetRasterContract} from './asset-contract.js'

const limits={frames:100,pixels:16777216,framePixels:4194304,side:2048}
const range=z.tuple([z.number().min(0).max(128),z.number().min(0).max(128)]).refine(([a,b])=>a<=b,'Bounds range must be ascending')
const item=z.strictObject({assetId:id,role:label,frame:frameIndex.optional(),frames:z.array(frameIndex).min(1).max(limits.frames).optional(),allFrames:z.literal(true).optional(),
 physicalBoundsCells:z.strictObject({width:range,height:range}).optional(),expectedGridStep:int(1,16).optional(),requireBinaryAlpha:z.boolean().optional(),
 sourcePerspective:label.optional(),sourceLighting:label.optional()})
 .refine(v=>[v.frame!==undefined,v.frames!==undefined,v.allFrames===true].filter(Boolean).length<=1,'Choose only one frame selector')
const round=n=>Math.round(n*10000)/10000
const statuses=['match','mismatch','unknown','advisory']
const checksKeys=['palette','alpha','grid','physicalBounds','pixelScale','tileSize','worldScale','perspective','lighting','assetContract']
function dimensions(box,style,expected){
 const actual=box?{width:round(box.w/style.tileSize),height:round(box.h/style.tileSize)}:null
 const w=box?.w/style.tileSize,h=box?.h/style.tileSize
 const status=!box||!expected?'unknown':w>=expected.width[0]&&w<=expected.width[1]&&h>=expected.height[0]&&h<=expected.height[1]?'match':'mismatch'
 return {status,actual,limits:expected??null,evidence:'fully-opaque-visible-bounds-in-project-tile-units-only',physicalSize:'not-verified'}
}
function gridEvidence(grid,contract,expected){
 const c=contract?.pixelGrid??null
 const status=c?.aligned===false?'mismatch':expected!==undefined&&c?.aligned===true?(c.step===expected?'match':'mismatch'):'unknown'
 return {status,expectedStep:expected??null,declaredContract:c,diagnosis:{status:grid.status,reason:grid.reason,candidates:grid.candidates.map(x=>({scale:x.scale,phaseX:x.phaseX,phaseY:x.phaseY}))},
  evidence:c?'recorded-grid-contract':'exact-block-pattern-only',warning:grid.candidates.length?'possible-upscale-not-proof-of-intent':null}
}
function measure(c,request,a,frame,requireLockedPalette){
 const style=c.p.style,image=c.store.render(a,frame)
 const box=bounds(image),opaqueBox=measureOpaqueBounds(image),{palette,...native}=measureReferencePalette(image,style.palette)
 const recorded=recordedStyleScale(a,style),declarations=referenceStyleDeclarations(request.sourcePerspective,request.sourceLighting,style)
 let contract=null,contractError=null
 if(native.visiblePixels){
  try{contract=describeAssetRasterContract(a,image,style,frame)}
  catch(e){if(e.code!=='INVALID_ARGUMENT'||!/(Pivot is outside the canvas|Collision box is outside the canvas)/.test(e.message))throw e;contractError=e.message}
 }else contractError='empty-artwork-cannot-export'
 const rgbaSha256=contract?.sha256.rgba??digest(image.data)
 const rgbStatus=!native.visiblePixels?'unknown':style.locked?(palette.outsidePixels?'mismatch':'match'):(palette.outsidePixels||requireLockedPalette?'advisory':'match')
 const alphaStatus=!native.visiblePixels?'unknown':native.partialAlphaPixels?(request.requireBinaryAlpha?'mismatch':'advisory'):'match'
 const scale=Object.fromEntries(['pixelScale','tileSize','worldScale'].map(k=>[k,{recorded:recorded[k],target:style[k],status:recorded[k+'Status'],evidence:'metadata-only'}]))
 const visibleBounds=dimensions(opaqueBox,style,request.physicalBoundsCells),grid=gridEvidence(detectNativePixelGrid(image),contract,request.expectedGridStep)
 const checks={palette:rgbStatus,alpha:alphaStatus,grid:grid.status,physicalBounds:visibleBounds.status,pixelScale:scale.pixelScale.status,tileSize:scale.tileSize.status,worldScale:scale.worldScale.status,
  perspective:declarations.perspective.status,lighting:declarations.lighting.status,assetContract:contract?'match':'mismatch'}
 const hard=['palette','alpha','grid','physicalBounds','assetContract']
 const technicalStatus=hard.some(k=>checks[k]==='mismatch')?'mismatch':Object.values(checks).every(s=>s==='match')?'match':'review-required'
 return {assetId:a.id,name:a.name,role:request.role,frame,frameCount:a.frames.length,technicalStatus,checks,rgbaSha256,
  native:{width:image.w,height:image.h,bounds:box,...native,opaqueBounds:opaqueBox,scope:'visible-composite-frame-only'},
  palette:{locked:style.locked,...palette,status:rgbStatus},alpha:{status:alphaStatus,partialPixels:native.partialAlphaPixels,requireBinaryAlpha:request.requireBinaryAlpha??false},
  declaredScale:scale,visibleBounds,grid,declarations,
  contract:contract?{status:'raster-metadata-validated',sha256:{rgba:rgbaSha256},bounds:contract.bounds,pivot:contract.pivot,collision:contract.collision??null,paletteTruncated:contract.palette.truncated}:
   {status:'unavailable',reason:contractError},artReview:'required',artisticScore:null,reward:null}
}
// A continuation binds the exact ordered selection, policy and project
// version. It is a consistency token, not an authorization mechanism.
const cursorSchema=z.strictObject({offset:int(1,2147483647),token:z.string().regex(/^[a-f0-9]{64}$/)})
const scopeSchema=z.strictObject({
 assetIds:z.array(id).min(1).max(1024).optional(),
 frames:z.enum(['all','first']).default('all'),
 pageFrames:int(1,limits.frames).default(50),
 includeAssetSummary:z.boolean().default(false),
 requireBinaryAlpha:z.boolean().optional(),
 expectedGridStep:int(1,16).optional(),
 cursor:cursorSchema.optional(),
})
function scopedPage(c,o){
 const {cursor,...scope}=o.scope
 const ids=scope.assetIds??Object.keys(c.p.assets).sort()
 check(new Set(ids).size===ids.length,'Choose distinct asset IDs for scoped review')
 const assets=ids.map(assetId=>findAsset(c.p,assetId))
 const totalFrames=assets.reduce((n,a)=>n+(scope.frames==='all'?a.frames.length:1),0)
 const hash=offset=>digest(JSON.stringify({projectId:c.p.id,version:c.row.version,ids,frames:scope.frames,pageFrames:scope.pageFrames,
  requireBinaryAlpha:scope.requireBinaryAlpha,expectedGridStep:scope.expectedGridStep,requireLockedPalette:o.requireLockedPalette,offset}))
 const offset=cursor?.offset??0
 if(cursor){
  check(o.expectedVersion!==undefined,'Continuation requires expectedVersion')
  check(cursor.token===hash(offset)&&offset<totalFrames,'Continuation does not match this project, scope or policy')
 }
 let skip=offset,pixels=0,count=0
 const items=[]
 for(const a of assets){
  const frames=scope.frames==='all'?a.frames.length:1
  if(skip>=frames){skip-=frames;continue}
  const selected=[],start=skip
  for(let f=skip;f<frames;f++){
   if(count>=scope.pageFrames||pixels+a.width*a.height>limits.pixels)break
   selected.push(f);count++;pixels+=a.width*a.height
  }
  skip=0
  if(selected.length)items.push({assetId:a.id,role:a.category||'asset',frames:selected,requireBinaryAlpha:scope.requireBinaryAlpha,expectedGridStep:scope.expectedGridStep})
  if(selected.length<frames-start||count>=scope.pageFrames||pixels>=limits.pixels)break
 }
 // No frame may silently disappear because of a budget. Individual
 // unsupported assets are rejected by the same native frame bounds guard.
 check(offset===totalFrames||count>0,'Native frame exceeds page pixel budget')
 const end=offset+count
 return {items,page:{assetCount:assets.length,totalFrames,framesMode:scope.frames,offset,reviewedFrames:count,remainingFrames:totalFrames-end,
  nextCursor:end<totalFrames?{offset:end,token:hash(end)}:null}}
}
function anchorEvidence(a){
 const value=a.anchor
 if(value===undefined)return {status:'unknown',normalized:null,pixels:null}
 const valid=Array.isArray(value)&&value.length===2&&value.every(n=>Number.isFinite(n)&&n>=0&&n<=1)
 return {status:valid?'match':'mismatch',normalized:valid?value:null,pixels:valid?[value[0]*a.width,value[1]*a.height]:null}
}
function pageAssets(c,coverage,rows){
 const groups=new Map()
 for(const r of rows){if(!groups.has(r.assetId))groups.set(r.assetId,[]);groups.get(r.assetId).push(r)}
 return coverage.map(v=>{
  const a=findAsset(c.p,v.assetId),group=groups.get(v.assetId),anchor=anchorEvidence(a)
  const issues=Object.fromEntries(checksKeys.flatMap(k=>{
   const mismatch=group.filter(r=>r.checks[k]==='mismatch').length,advisory=group.filter(r=>r.checks[k]==='advisory').length
   return mismatch||advisory?[[k,{mismatch,advisory}]]:[]
  }))
  return {assetId:a.id,name:a.name,frameCount:v.totalFrames,firstFrame:v.frames[0],lastFrame:v.frames.at(-1),reviewedFrames:v.frames.length,anchor,
   mismatchFrames:group.filter(r=>r.technicalStatus==='mismatch').length,
   reviewRequiredFrames:group.filter(r=>r.technicalStatus==='review-required').length,
   issues,paletteOutsidePixels:group.reduce((n,r)=>n+r.palette.outsidePixels,0),
   partialAlphaPixels:group.reduce((n,r)=>n+r.alpha.partialPixels,0),
   contractWarningFrames:group.filter(r=>r.contract.status==='unavailable').map(r=>({frame:r.frame,reason:r.contract.reason}))}
 })
}
function review(c,o){
 check((o.items!==undefined)!==(o.scope!==undefined),'Choose either explicit items or scoped review')
 const scoped=o.scope?scopedPage(c,o):null
 const {p,row}=c,requests=[],coverageMap=new Map(),seen=new Set()
 let total=0
 for(const request of scoped?.items??o.items){
  const a=findAsset(p,request.assetId),frames=request.allFrames?a.frames.map((_,i)=>i):request.frames??[request.frame??0]
  check(a.width<=limits.side&&a.height<=limits.side&&a.width*a.height<=limits.framePixels,'Native frame exceeds 4 megapixel budget')
  let coverage=coverageMap.get(a.id)
  if(!coverage){coverage={assetId:a.id,frames:[],totalFrames:a.frames.length};coverageMap.set(a.id,coverage)}
  for(const frame of frames){
   check(a.frames[frame],'Choose an existing frame')
   const key=JSON.stringify([a.id,frame]);check(!seen.has(key),'Duplicate asset/frame entry');seen.add(key)
   total+=a.width*a.height
   check(requests.length<limits.frames&&total<=limits.pixels,'Style pack exceeds 100 frames or 16 megapixels')
   requests.push({request,a,frame});coverage.frames.push(frame)
  }
 }
 const rows=requests.map(({request,a,frame})=>measure(c,request,a,frame,o.requireLockedPalette))
 const coverage=[...coverageMap.values()].map(v=>({...v,frames:v.frames.sort((a,b)=>a-b),coverage:v.frames.length===v.totalFrames?'all':'sampled'}))
 const summary={assetCount:coverage.length,frameCount:rows.length,nativePixels:total,
  technicalStatus:Object.fromEntries(['match','mismatch','review-required'].map(s=>[s,rows.filter(r=>r.technicalStatus===s).length])),
  checks:Object.fromEntries(checksKeys.map(k=>[k,Object.fromEntries(statuses.map(s=>[s,rows.filter(r=>r.checks[k]===s).length]))])),
  paletteOutsideFrames:rows.filter(r=>r.palette.outsidePixels>0).length,paletteOutsidePixels:rows.reduce((n,r)=>n+r.palette.outsidePixels,0),
  partialAlphaFrames:rows.filter(r=>r.alpha.partialPixels>0).length,partialAlphaPixels:rows.reduce((n,r)=>n+r.alpha.partialPixels,0)}
 const flagged=rows.filter(r=>r.technicalStatus!=='match'),ordered=[...flagged.filter(r=>r.technicalStatus==='mismatch'),...flagged.filter(r=>r.technicalStatus!=='mismatch')]
 const examples=ordered.slice(0,6).map(r=>({assetId:r.assetId,frame:r.frame,technicalStatus:r.technicalStatus,rgbaSha256:r.rgbaSha256,
  issues:Object.entries(r.checks).filter(([,v])=>v==='mismatch'||v==='advisory').map(([check,status])=>({check,status})),
  unknownChecks:Object.entries(r.checks).filter(([,v])=>v==='unknown').map(([check])=>check),
  ...(r.palette.outsidePixels?{paletteOutsidePixels:r.palette.outsidePixels}:{}),...(r.alpha.partialPixels?{partialAlphaPixels:r.alpha.partialPixels}:{})}))
 const style=p.style
 const scopedAssets=scoped?pageAssets(c,coverage,rows):null
 const page=scoped?{...scoped.page,anchorWarningAssets:scopedAssets.filter(a=>a.anchor.status!=='match').length,
  contractWarningFrames:scopedAssets.reduce((n,a)=>n+a.contractWarningFrames.length,0)}:null
 return {schemaVersion:1,status:'human-visual-review-required',detail:o.detail,reviewedVersion:row.version,profile:{id:style.id,version:style.version,sha256:digest(JSON.stringify(style)),locked:style.locked,paletteColors:style.palette.length,tileSize:style.tileSize,pixelScale:style.pixelScale,worldScale:style.worldScale,perspective:style.perspective,lighting:style.lighting},
  policy:{requireLockedPalette:o.requireLockedPalette,unlockedPalette:'advisory-only',physicalBounds:'explicit role-specific fully opaque visible bounds, not world dimensions',grid:'candidate is not proof of resolution intent',context:'declared only',hiddenLayers:'not-audited',contract:'raster/metadata only; no PNG or ZIP encoded; export compatibility not verified',artisticScore:null,reward:null},
  summary,coverage,examples,flaggedExampleCount:examples.length,flaggedFrameCount:flagged.length,
  ...(scoped?{page,...(o.scope.includeAssetSummary?{assetSummary:scopedAssets}:{}),anchorPolicy:'Declared normalized anchor only; visual grounding and engine export not verified. Per-asset results are page-local.'}:{}),
  ...(o.detail==='rows'?{entries:rows}:{entriesOmitted:rows.length,detailHint:'Repeat with detail: rows and expectedVersion for exact per-frame evidence.'})}
}
register('quality.review_style_pack',
 'Read-only Style DNA audit of native asset frames (100 frames/16 MP per call). Explicit items or optional scope for paged whole-project/selected-asset QA with version-pinned continuation, palette, alpha, grid, scale, anchor and raster-contract warnings. Summary by default; detail rows includes exact RGBA hashes. No PNG/ZIP encoding, mutation, inferred intent or art score.',
 {items:z.array(item).min(1).max(limits.frames).optional(),scope:scopeSchema.optional(),requireLockedPalette:z.boolean().default(true),detail:z.enum(['summary','rows']).default('summary')},
 {items:[{assetId:'oak',role:'tree',physicalBoundsCells:{width:[1,3],height:[2,4]}},{assetId:'traveler',role:'character',frames:[0,1,2]}]},review,'read')
