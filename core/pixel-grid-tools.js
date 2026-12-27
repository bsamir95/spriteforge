import {createHash} from 'node:crypto'
import {int,label,register,result,z} from './registry.js'
import {decodeReference} from './reference-decode.js'
import {check,png} from './raster.js'
import {digest} from './store.js'
import {detectNativePixelGrid,unzoomExactPixelGrid} from './pixel-grid-refinement.js'

const data=z.string().min(4).max(12000000).regex(/^[A-Za-z0-9+/]+={0,2}$/)
const hash=z.string().regex(/^[a-f0-9]{64}$/)
const crop=z.strictObject({x:int(0,2047),y:int(0,2047),width:int(1,2048),height:int(1,2048)})
const padding=z.strictObject({left:int(0,2048),top:int(0,2048),right:int(0,2048),bottom:int(0,2048),discardedPixels:int(0,4194304)})
const candidate=z.strictObject({scale:int(2,16),scaleY:int(2,16).optional(),phaseX:int(0,15),phaseY:int(0,15),crop,
 nativeWidth:int(1,1024).optional(),nativeHeight:int(1,1024).optional(),transparentPadding:padding.optional()})
const input={data},reviewed={...input,candidate}
const example={data:'<base64 PNG or JPEG>'}
const previewExample={...example,candidate:{scale:3,phaseX:1,phaseY:2,crop:{x:1,y:2,width:24,height:24}}}
function read(o){
 const bytes=Buffer.from(o.data,'base64')
 check(bytes.toString('base64')===o.data,'Use canonical base64 PNG or JPEG data')
 const {image,format,orientation}=decodeReference(bytes)
 return {image,inputFormat:format,inputOrientation:orientation,sourceSha256:digest(bytes)}
}
function review(c,o){
 check(o.expectedVersion!==undefined,'Pin the current project version before reviewing exact grid recovery')
 const src=read(o), recovered=unzoomExactPixelGrid(src.image,o.candidate), actual=recovered.candidate
 check(['x','y','width','height'].every(k=>actual.crop[k]===o.candidate.crop[k])&&
   (o.candidate.nativeWidth===undefined||o.candidate.nativeWidth===actual.nativeWidth)&&
   (o.candidate.nativeHeight===undefined||o.candidate.nativeHeight===actual.nativeHeight)&&
   (!o.candidate.transparentPadding||Object.keys(actual.transparentPadding).every(k=>actual.transparentPadding[k]===o.candidate.transparentPadding[k])),
  'Reviewed crop no longer matches the exact pixel grid','CONFLICT')
 const image=recovered.image
 const allowed=new Set(c.p.style.palette.map(s=>s.toLowerCase()))
 let outsideProjectPalettePixels=0
 for(let i=0;i<image.data.length;i+=4)if(image.data[i+3]&&!allowed.has('#'+image.data.subarray(i,i+3).toString('hex')))outsideProjectPalettePixels++
 const outputSha256=digest(image.data)
 const metrics={inputFormat:src.inputFormat,inputOrientation:src.inputOrientation,sourceSha256:src.sourceSha256,
  sourceWidth:recovered.sourceWidth,sourceHeight:recovered.sourceHeight,width:image.w,height:image.h,
  candidate:actual,evidence:recovered.evidence,outputSha256,canonicalReconstructionExact:true,
  paletteLocked:!!c.p.style.locked,outsideProjectPalettePixels}
 const fingerprint=createHash('sha256').update(JSON.stringify(['pixel-grid-v1',c.p.id,c.row.version,metrics])).digest('hex')
 return {image,metrics,fingerprint}
}
register('pixel_refinement.grid_inspect',
 'Read-only exact decoded RGBA grid diagnosis for a PNG or JPEG. Tests integer scale 2–16 with X/Y phase. One-axis/low-evidence, noisy or clipped data abstain; exact divisors are reported as ambiguous, not automatically chosen. Not semantic pixel-art recognition.',
 {...input,includeRectangular:z.boolean().optional()},example,(_c,o)=>{
 const {image,inputFormat,inputOrientation,sourceSha256}=read(o)
 return {...detectNativePixelGrid(image,{includeRectangular:o.includeRectangular}),inputFormat,inputOrientation,sourceSha256}
},'read')
register('pixel_refinement.grid_preview',
 'Preview exact recovery for one explicitly chosen grid candidate. Rechecks crop and phase against source, retains uniform alpha and colors, removes only fully transparent padding, verifies canonical RGBA round-trip. No interpolation, palette snapping or changes to the project.',
 reviewed,previewExample,(c,o)=>{
 const r=review(c,o)
 return {...r.metrics,fingerprint:r.fingerprint,mimeType:'image/png',fileName:'native-grid-preview.png',data:png(r.image).toString('base64')}
},'read')
register('pixel_refinement.grid_create_copy',
 'Save a reviewed exact pixel-grid PNG as a fresh editable native raster draft, one Undo. Source image and existing assets remain unchanged. Requires reviewed crop, current version and exact fingerprint; project palette is reported, never applied destructively.',
 {...reviewed,name:label.default('Recovered native pixels'),fingerprint:hash},{...previewExample,fingerprint:'0'.repeat(64)},(c,o)=>{
 const r=review(c,o)
 check(o.fingerprint===r.fingerprint,'Exact grid review changed; preview again','CONFLICT')
 const a=c.store.add(c.p,o.name,'Imports',[{name:'Recovered native raster',image:r.image}],{
  source:'Exact pixel grid recovery',pixelScale:1,
  description:'Reviewed exact decoded RGBA recovery; original image not modified.',
  provenance:JSON.stringify({format:'spriteforge.exact-pixel-grid.v1',sourceSha256:r.metrics.sourceSha256,inputFormat:r.metrics.inputFormat,
   inputOrientation:r.metrics.inputOrientation,sourceWidth:r.metrics.sourceWidth,sourceHeight:r.metrics.sourceHeight,
   candidate:r.metrics.candidate,outputSha256:r.metrics.outputSha256})
 })
 check(digest(c.store.render(a).data)===r.metrics.outputSha256,'Saved native grid differs from reviewed RGBA')
 return {...result(a),...r.metrics,fingerprint:r.fingerprint}
})

