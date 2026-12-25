// Read-only reference-to-project visual evidence. RGB and alpha statistics
// are measured from the rendered native composite; perspective/light can
// only be compared from explicit human declarations, never inferred.
import {asset,id,label,register,frameIndex} from './registry.js'
import {check,bounds} from './raster.js'
import {findAsset} from './store.js'
import {oklab,rgbNumber} from './adaptive-palette.js'
import {detectNativePixelGrid} from './pixel-grid-refinement.js'

const cap=8192
const round=n=>Math.round(n*10000)/10000
const distance=(a,b)=>Math.sqrt((a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2)*100
function nearestMetrics(histogram,palette,visiblePixels){
 const method='OKLab×100'
 if(!visiblePixels)return {status:'abstain',method,reason:'no-visible-pixels'}
 if(!palette.length)return {status:'abstain',method,reason:'empty-project-palette'}
 if(!histogram)return {status:'abstain',method,reason:'distinct-color-budget',limit:cap}
 const colors=palette.map(oklab),allowed=new Set(palette),errors=[]
 let total=0,max=0
 for(const [rgb,count] of histogram){
  let d=0
  if(!allowed.has(rgb)){const point=oklab(rgb);d=Math.min(...colors.map(c=>distance(point,c)))}
  errors.push({d,count});total+=d*count;max=Math.max(max,d)
 }
 errors.sort((a,b)=>a.d-b.d)
 let accumulated=0,p95=0
 for(const row of errors){accumulated+=row.count;p95=row.d;if(accumulated>=Math.ceil(visiblePixels*.95))break}
 return {status:'measured',method,weight:'visible-pixels',mean:round(total/visiblePixels),p95:round(p95),max:round(max)}
}
export function measureReferencePalette(image,swatches){
 const palette=[...new Set(swatches.map(rgbNumber))]
 check(palette.length<=256&&palette.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffff),'Invalid project RGB palette')
 const allowed=new Set(palette),seen=new Uint8Array(1<<21)
 let histogram=new Map(),visiblePixels=0,partialAlphaPixels=0,insidePixels=0,insideColors=0,visibleColors=0
 for(let at=0;at<image.data.length;at+=4){
  const alpha=image.data[at+3];if(!alpha)continue
  visiblePixels++;if(alpha!==255)partialAlphaPixels++
  const rgb=image.data[at]*65536+image.data[at+1]*256+image.data[at+2],inside=allowed.has(rgb)
  if(inside)insidePixels++
  const byte=rgb>>>3,bit=1<<(rgb&7)
  if(!(seen[byte]&bit)){seen[byte]|=bit;visibleColors++;if(inside)insideColors++}
  if(histogram){
   if(visibleColors>cap)histogram=null
   else histogram.set(rgb,(histogram.get(rgb)??0)+1)
  }
 }
 return {visiblePixels,partialAlphaPixels,visibleColors,transparentPixels:image.w*image.h-visiblePixels,
  palette:{paletteColors:palette.length,insidePixels,outsidePixels:visiblePixels-insidePixels,insideColors,
   outsideColors:visibleColors-insideColors,membershipRatio:visiblePixels?round(insidePixels/visiblePixels):null,
   distance:nearestMetrics(histogram,palette,visiblePixels)}}
}
const equalLabel=(a,b)=>a.normalize('NFC').trim().toLowerCase()===b.normalize('NFC').trim().toLowerCase()
function declaration(source,target){
 return {source:source??null,target,status:source===undefined?'unknown':equalLabel(source,target)?'match':'mismatch',
  evidence:source===undefined?'not-observed':'user-declared'}
}
export function referenceStyleDeclarations(sourcePerspective,sourceLighting,style){
 return {perspective:declaration(sourcePerspective,style.perspective),lighting:declaration(sourceLighting,style.lighting)}
}
export function recordedStyleScale(a,style){
 return {pixelScale:a.pixelScale,tileSize:a.tileSize,worldScale:a.worldScale,perspective:a.perspective,evidence:'metadata-only',
  pixelScaleStatus:a.pixelScale===style.pixelScale?'match':'mismatch',tileSizeStatus:a.tileSize===style.tileSize?'match':'mismatch',
  worldScaleStatus:a.worldScale===style.worldScale?'match':'mismatch'}
}
function nativeImage(store,a,frame=0){
 check(a.width<=2048&&a.height<=2048&&a.width*a.height<=4194304,
  'Choose a native asset at most 2048×2048 (4 megapixels)')
 check(a.frames[frame],'Choose an existing comparison frame')
 return store.render(a,frame)
}
function ratios(a,b){return a&&b?{width:round(a.w/b.w),height:round(a.h/b.h)}:null}
function fit(c,o){
 const {p,store}=c,a=findAsset(p,o.assetId),style=p.style
 check(a.frames.length===1,'Choose a static source asset')
 const image=nativeImage(store,a),b=bounds(image)
 const {palette:membership,...native}=measureReferencePalette(image,style.palette)
 const project={tileSize:style.tileSize,pixelScale:style.pixelScale,worldScale:style.worldScale,perspective:style.perspective,lighting:style.lighting}
 const recorded=recordedStyleScale(a,style)
 const declarations=referenceStyleDeclarations(o.sourcePerspective,o.sourceLighting,style)
 const scale={boundsInTileCells:b?{width:round(b.w/project.tileSize),height:round(b.h/project.tileSize)}:null}
 check(o.referenceFrame===undefined||o.referenceAssetId,'Choose a comparison asset before specifying its frame')
 if(o.referenceAssetId){
  check(o.referenceAssetId!==a.id,'Choose a different asset as a scale comparison')
  const other=findAsset(p,o.referenceAssetId),referenceFrame=o.referenceFrame??0,box=bounds(nativeImage(store,other,referenceFrame))
  scale.reference={assetId:other.id,name:other.name,frame:referenceFrame,bounds:box,ratio:ratios(b,box),evidence:'visible-bounds-only'}
 }
 const grid=detectNativePixelGrid(image),warnings=[]
 if(!b)warnings.push('empty-visible-artwork')
 if(native.partialAlphaPixels)warnings.push('partial-alpha-present')
 if(membership.outsidePixels)warnings.push(style.locked?'colors-outside-locked-palette':'colors-outside-project-palette')
 if(membership.distance.status==='abstain')warnings.push('palette-distance-not-measured')
 for(const field of ['pixelScale','tileSize','worldScale'])if(recorded[field+'Status']==='mismatch')warnings.push('recorded-'+field+'-mismatch')
 for(const field of ['perspective','lighting'])if(declarations[field].status!=='match')warnings.push(field+'-'+declarations[field].status)
 if(grid.candidates.length)warnings.push(grid.status==='ambiguous'?'ambiguous-exact-grid':'possible-integer-upscale')
 if(scale.reference&&!scale.reference.ratio)warnings.push('reference-bounds-unavailable')
 return {status:'human-visual-review-required',assetId:a.id,native:{width:image.w,height:image.h,bounds:b,...native},
  palette:{locked:style.locked,...membership},project,recorded,declarations,scale,grid,warnings,
  reviewedVersion:c.row.version}
}
register('reference_style.fit','Read-only measured native canvas/bounds, visible alpha and exact project-palette membership, bounded perceptual palette distance, possible exact repeated grid and relative bounds compared with an explicit chosen frame of another asset. Perspective and lighting are user-declared only, copied asset style metadata is not evidence. No resize, aesthetic score or inference.',
 {...asset,referenceAssetId:id.optional(),referenceFrame:frameIndex.optional(),sourcePerspective:label.optional(),sourceLighting:label.optional()},
 {assetId:'reference',referenceAssetId:'oak',sourcePerspective:'Three-quarter',sourceLighting:'Upper left'},fit,'read')
