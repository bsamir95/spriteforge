import {createHash} from 'node:crypto'
import {int,label,register,result,z} from './registry.js'
import {decodeReference} from './reference-decode.js'
import {check,png} from './raster.js'
import {digest} from './store.js'
import {detectApproximatePixelGrid,unzoomApproximatePixelGrid} from './pixel-grid-approx.js'

const data=z.string().min(4).max(12000000).regex(/^[A-Za-z0-9+/]+={0,2}$/)
const hash=z.string().regex(/^[a-f0-9]{64}$/)
const pixels=int(0,4194304),edges=int(0,8388608),fraction=z.number().min(0).max(1)
const crop=z.strictObject({x:int(0,2047),y:int(0,2047),width:int(1,2048),height:int(1,2048)})
const padding=z.strictObject({left:int(0,2048),top:int(0,2048),right:int(0,2048),bottom:int(0,2048),discardedPixels:pixels})
const axis=z.strictObject({phase:int(0,15),weightedAlignment:fraction,runnerUpAlignment:fraction,
 strongAlignedTransitions:edges,strongTransitions:edges,distinctSupportedCoordinates:int(0,2048),
 regionalMinAlignment:fraction,regionsChecked:int(0,4)})
const loss=z.strictObject({changedPixels:pixels,alphaChangedPixels:pixels,visibilityChangedPixels:pixels,visibleUnionPixels:pixels,
 changedVisibleFraction:fraction,alphaChangedVisibleFraction:fraction,rgbaAbsoluteDelta:int(0,4278190080),
 alphaAbsoluteDelta:int(0,1069547520),maxChannelDelta:int(0,255),nonUniformBlocks:pixels,totalBlocks:pixels,
 canonicalReconstructionExact:z.boolean()})
const candidate=z.strictObject({scale:int(2,16),phaseX:int(0,15),phaseY:int(0,15),crop,
 nativeWidth:int(1,1024).optional(),nativeHeight:int(1,1024).optional(),transparentPadding:padding.optional(),
 alignment:z.strictObject({x:axis,y:axis}).optional(),loss:loss.optional(),
 confidence:z.strictObject({score:fraction,kind:z.literal('heuristic-not-probability')}).optional(),
 harmonicScales:z.array(int(2,16)).max(14).optional(),exactAlternativeScales:z.array(int(2,16)).max(14).optional()})
const input={data,includeExactAlternatives:z.boolean().optional()},reviewed={...input,candidate}
const example={data:'<base64 PNG or JPEG>'}
const previewExample={...example,candidate:{scale:4,phaseX:1,phaseY:2,crop:{x:1,y:2,width:40,height:32}},expectedVersion:1}
function read(o){
 const bytes=Buffer.from(o.data,'base64')
 check(bytes.toString('base64')===o.data,'Use canonical base64 PNG or JPEG data')
 const {image,format,orientation}=decodeReference(bytes)
 return {image,inputFormat:format,inputOrientation:orientation,sourceSha256:digest(bytes)}
}
// Optional diagnostic fields echoed from inspection are not trusted.
// They must agree with fresh inspection if a caller includes them.
function same(actual,requested){
 if(requested===null||typeof requested!=='object')return actual===requested
 if(Array.isArray(requested))return Array.isArray(actual)&&actual.length===requested.length&&requested.every((v,i)=>same(actual[i],v))
 return !!actual&&Object.entries(requested).every(([k,v])=>same(actual[k],v))
}
function review(c,o){
 check(o.expectedVersion!==undefined,'Pin the current project version before reviewing approximate grid recovery')
 const src=read(o),recovered=unzoomApproximatePixelGrid(src.image,o.candidate,{includeExactAlternatives:o.includeExactAlternatives}),actual=recovered.candidate
 check(same(actual,o.candidate),'Reviewed lattice or diagnostic metrics no longer match the approximate pixel grid','CONFLICT')
 const image=recovered.image
 const allowed=new Set(c.p.style.palette.map(s=>s.toLowerCase()))
 let outsideProjectPalettePixels=0
 for(let i=0;i<image.data.length;i+=4)if(image.data[i+3]&&!allowed.has('#'+image.data.subarray(i,i+3).toString('hex')))outsideProjectPalettePixels++
 const metrics={inputFormat:src.inputFormat,inputOrientation:src.inputOrientation,sourceSha256:src.sourceSha256,
  sourceWidth:recovered.sourceWidth,sourceHeight:recovered.sourceHeight,width:image.w,height:image.h,
  candidate:actual,evidence:recovered.evidence,loss:recovered.loss,outputSha256:digest(image.data),
  canonicalReconstructionExact:recovered.canonicalReconstructionExact,lossy:true,
  paletteLocked:!!c.p.style.locked,outsideProjectPalettePixels}
 const fingerprint=createHash('sha256').update(JSON.stringify(['pixel-grid-approx-v1',c.p.id,c.row.version,metrics])).digest('hex')
 return {image,metrics,fingerprint}
}
register('pixel_refinement.approx_grid_inspect',
 'Read-only approximate decoded RGBA grid diagnosis. Reports high-support candidate lattices, harmonic ambiguity, heuristic confidence and predicted canonical RGBA/alpha loss. Abstains on insufficient, conflicting or excessive-loss evidence; exact grids use grid_inspect by default. Explicit includeExactAlternatives can reveal coarser lossy harmonic candidates alongside loss-free scales. Not semantic recognition.',
 input,example,(_c,o)=>{
 const {image,inputFormat,inputOrientation,sourceSha256}=read(o)
 return {...detectApproximatePixelGrid(image,{includeExactAlternatives:o.includeExactAlternatives}),inputFormat,inputOrientation,sourceSha256}
},'read')
register('pixel_refinement.approx_grid_preview',
 'Preview lossy majority-block recovery for an explicitly chosen lattice and version. Reports canonical RGBA and alpha/visibility changes. Does not mutate the project, interpolate, or snap to the project palette.',
 reviewed,previewExample,(c,o)=>{
 const r=review(c,o)
 return {...r.metrics,fingerprint:r.fingerprint,mimeType:'image/png',fileName:'approx-native-grid-preview.png',data:png(r.image).toString('base64')}
},'read')
register('pixel_refinement.approx_grid_create_copy',
 'Save reviewed lossy recovery as a fresh editable raster Draft (one Undo). Requires explicit acknowledgeLoss:true and matching preview fingerprint/current version. Never overwrites source assets or applies the project palette.',
 {...reviewed,name:label.default('Approximate native pixels'),fingerprint:hash,acknowledgeLoss:z.literal(true)},
 {...previewExample,fingerprint:'0'.repeat(64),acknowledgeLoss:true},(c,o)=>{
 const r=review(c,o)
 check(o.fingerprint===r.fingerprint,'Approximate grid review changed; preview again','CONFLICT')
 const a=c.store.add(c.p,o.name,'Imports',[{name:'Recovered native raster',image:r.image}],{
  source:'Reviewed approximate pixel grid recovery',pixelScale:1,
  description:'Lossy majority-block recovery; original image not modified. RGBA and alpha deltas reviewed.',
  provenance:JSON.stringify({format:'spriteforge.approx-pixel-grid.v1',sourceSha256:r.metrics.sourceSha256,
  inputFormat:r.metrics.inputFormat,inputOrientation:r.metrics.inputOrientation,sourceWidth:r.metrics.sourceWidth,
  sourceHeight:r.metrics.sourceHeight,candidate:r.metrics.candidate,loss:r.metrics.loss,outputSha256:r.metrics.outputSha256})
 })
 check(digest(c.store.render(a).data)===r.metrics.outputSha256,'Saved approximate native grid differs from reviewed RGBA')
 return {...result(a),...r.metrics,fingerprint:r.fingerprint}
})
