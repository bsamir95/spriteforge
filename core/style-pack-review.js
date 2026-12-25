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
function review(c,o){
 const {p,row}=c,requests=[],coverageMap=new Map(),seen=new Set()
 let total=0
 for(const request of o.items){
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
 return {schemaVersion:1,status:'human-visual-review-required',detail:o.detail,reviewedVersion:row.version,profile:{id:style.id,version:style.version,sha256:digest(JSON.stringify(style)),locked:style.locked,paletteColors:style.palette.length,tileSize:style.tileSize,pixelScale:style.pixelScale,worldScale:style.worldScale,perspective:style.perspective,lighting:style.lighting},
  policy:{requireLockedPalette:o.requireLockedPalette,unlockedPalette:'advisory-only',physicalBounds:'explicit role-specific fully opaque visible bounds, not world dimensions',grid:'candidate is not proof of resolution intent',context:'declared only',hiddenLayers:'not-audited',contract:'raster/metadata only; no PNG or ZIP encoded; export compatibility not verified',artisticScore:null,reward:null},
  summary,coverage,examples,flaggedExampleCount:examples.length,flaggedFrameCount:flagged.length,
  ...(o.detail==='rows'?{entries:rows}:{entriesOmitted:rows.length,detailHint:'Repeat with detail: rows and expectedVersion for exact per-frame evidence.'})}
}
register('quality.review_style_pack',
 'Read-only Style DNA audit of up to 100 explicit native asset frames (16 megapixels): visible RGBA palette, fully opaque size vs optional caller ranges, known grid contract, alpha, declared scale and reviewer-declared perspective/lighting. Summary by default; detail rows includes exact RGBA hashes and sampled/all coverage. No PNG/ZIP encoding, mutation, inferred intent or art score.',
 {items:z.array(item).min(1).max(limits.frames),requireLockedPalette:z.boolean().default(true),detail:z.enum(['summary','rows']).default('summary')},
 {items:[{assetId:'oak',role:'tree',physicalBoundsCells:{width:[1,3],height:[2,4]}},{assetId:'traveler',role:'character',frames:[0,1,2]}]},review,'read')
