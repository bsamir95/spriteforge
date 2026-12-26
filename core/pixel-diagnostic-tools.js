import {createHash} from 'node:crypto'
import {id,int,label,register,result,z} from './registry.js'
import {decodeReference} from './reference-decode.js'
import {check,png} from './raster.js'
import {digest,findAsset} from './store.js'
import {frameGameMetadata,gameFrameSchema} from './game-metadata.js'
import {protectedRasterMask} from './protected-regions.js'
import {DIAGNOSTIC_FLAGS as F,diagnosePixelRefinement,cleanupPixelSelection} from './pixel-refinement-diagnostics.js'
const data=z.string().min(4).max(12000000).regex(/^[A-Za-z0-9+/]+={0,2}$/)
const sha=z.string().regex(/^[a-f0-9]{64}$/)
const indices=z.array(int(0,4194303)).min(1).max(4096)
const input={data,sourceAssetId:id.optional(),smallComponentMax:int(1,16).default(4),protectedIndices:z.array(int(0,4194303)).max(4096).optional()}
const reviewed={...input,action:z.enum(['remove-partial','make-opaque','remove-isolated']),indices}
const example={data:'<base64 PNG or JPEG>'}
const reviewExample={...example,action:'remove-partial',indices:[17]}
const legend={
 partialAlpha:'#e2b544',isolated4:'#9d62c9',isolated8:'#ed6481',
 opaqueBlend:'#e67d4b',mixel:'#64c8d8',protected:'#53b174',protectedComponent:'#5d927d'
}
const simpleAssetKeys = new Set([
 'id','name','category','width','height','description','tags','favorite','projectId','styleId','styleVersion',
 'pixelScale','tileSize','worldScale','perspective','created','modified','version','source','license','provenance',
 'references','anchor','pivot','frames','layers','status','approved','validation','collision','nineSlice','gameSockets',
 'protectedRegions','selection',
])
const simpleLayerKeys = new Set(['id','name','pixels','x','y','visible','locked','opacity','blend'])
const simpleFrameKeys = new Set(['duration','tag','overrides','event','sfx','gameplay'])
function sourceAsset(c,o,image,format){
 if(!o.sourceAssetId)return null
 const a=findAsset(c.p,o.sourceAssetId),l=a.layers[0],f=a.frames[0]
 check(format==='png'&&a.frames.length===1&&a.layers.length===1&&
   Object.keys(a).every(k=>simpleAssetKeys.has(k))&&Object.keys(l).every(k=>simpleLayerKeys.has(k))&&
   Object.keys(f).every(k=>simpleFrameKeys.has(k))&&Object.keys(f.overrides).length===0&&
   l.visible&&l.opacity===1&&l.blend==='normal'&&l.x===0&&l.y===0,
   'Current asset must be a standalone static one-layer raster without masks, linked geometry or animation')
 check(image.w===a.width&&image.h===a.height&&image.data.equals(c.store.render(a,0).data)&&
   image.data.equals(c.store.pixels(a,l.pixels).data),
   'Diagnostic input does not exactly match the current native asset RGBA','CONFLICT')
 const {hitboxes,hurtboxes,sockets}=frameGameMetadata(a,0)
 const gameplay=(hitboxes?.length||hurtboxes?.length||sockets?.length)?
   gameFrameSchema.parse({hitboxes:hitboxes??[],hurtboxes:hurtboxes??[],...(sockets?.length?{resolvedSockets:sockets}:{})}):undefined
 const {duration,tag,event,sfx}=f
 const frame=structuredClone({duration,tag,overrides:{},...(event!==undefined?{event}:{}),...(sfx?{sfx}:{}),...(gameplay?{gameplay}:{})})
 const meta={}
 for(const k of ['pivot','anchor','collision','nineSlice','pixelScale','tileSize','worldScale','perspective','styleId','styleVersion','license','tags','protectedRegions','selection'])
   if(a[k]!==undefined)meta[k]=structuredClone(a[k])
 return {category:a.category,meta,frame,id:a.id,version:a.version,sourceProvenanceSha256:digest(a.provenance??'')}
}
function read(c,o){
 const bytes=Buffer.from(o.data,'base64')
 check(bytes.toString('base64')===o.data,'Use canonical base64 PNG or JPEG data')
 const {image,format,orientation}=decodeReference(bytes),n=image.w*image.h
 const protectedIndices=[...new Set(o.protectedIndices||[])].sort((a,b)=>a-b)
 for(const i of protectedIndices)check(i<n,'Protection index is outside the native canvas')
 const protectedMask=new Uint8Array(n)
 for(const i of protectedIndices)protectedMask[i]=1
 const asset=sourceAsset(c,o,image,format)
 // Saved masks are trusted project-owned geometry, not caller-supplied
 // indices. Merge them with temporary protection without expanding a large
 // named region into the bounded request/response index list.
 const named=asset?.meta.protectedRegions?.length?protectedRasterMask(c.store,findAsset(c.p,asset.id)):null
 let savedProtectedPixels=0,totalProtectedPixels=protectedIndices.length
 if(named)for(let i=0;i<n;i++)if(named.data[i*4+3]){if(!protectedMask[i])totalProtectedPixels++;protectedMask[i]=1;savedProtectedPixels++}
 const savedProtection=asset?{...(named?{savedProtectedPixels,savedProtectedRegions:asset.meta.protectedRegions.length}:{}),
   ...(asset.meta.selection?{selectionPreserved:true}:{})}:{}
 return {image,asset,protectedIndices,totalProtectedPixels,savedProtection,options:{smallComponentMax:o.smallComponentMax,protectedMask},
   inputFormat:format,inputOrientation:orientation,sourceSha256:digest(bytes)}
}
function review(c,o){
 check(o.expectedVersion!==undefined,'Pin the current project version before reviewing pixel cleanup')
 const src=read(c,o),r=cleanupPixelSelection(src.image,{...src.options,action:o.action,indices:o.indices})
 const selected=[...new Set(o.indices)].sort((a,b)=>a-b)
 const allowed=new Set(c.p.style.palette.map(s=>s.toLowerCase()))
 let outsideProjectPalettePixels=0,hiddenRgbPixels=0
 for(let i=0;i<r.image.data.length;i+=4){
   const d=r.image.data
   if(d[i+3]&&!allowed.has('#'+d.subarray(i,i+3).toString('hex')))outsideProjectPalettePixels++
   if(!d[i+3]&&(d[i]||d[i+1]||d[i+2]))hiddenRgbPixels++
 }
 const metadata={width:r.image.w,height:r.image.h,inputFormat:src.inputFormat,inputOrientation:src.inputOrientation,
   sourceSha256:src.sourceSha256,outputSha256:digest(r.image.data),action:o.action,changedPixels:r.changedPixels,
   smallComponentMax:o.smallComponentMax,protectedPixels:src.totalProtectedPixels,hiddenRgbPixels,...src.savedProtection,
   paletteLocked:!!c.p.style.locked,outsideProjectPalettePixels,
   ...(src.asset?{sourceAssetId:src.asset.id,sourceAssetVersion:src.asset.version,sourceProvenanceSha256:src.asset.sourceProvenanceSha256,sourceMetadataPreserved:true}:{})}
 const fingerprint=createHash('sha256').update(JSON.stringify(['pixel-diagnostic-v1',c.p.id,c.row.version,metadata,selected,src.protectedIndices,src.asset])).digest('hex')
 return {image:r.image,metadata,fingerprint,asset:src.asset}
}
register('pixel_refinement.diagnostic_inspect',
 'Read-only native pixel diagnostics: exact partial alpha and isolated 4/8-connected small regions, heuristic coherent opaque blend/mixel candidates and local grid compatibility. Candidates are not proven artistic errors. Named source protection is automatically included; marked PNG is a diagnostic overlay; no pixels are changed.',
 {...input,candidateLimit:int(0,4096).default(256)},example,(c,o)=>{
 const src=read(c,o),d=diagnosePixelRefinement(src.image,src.options),{mask,...metrics}=d
 const marked={w:src.image.w,h:src.image.h,data:Buffer.from(src.image.data)}
 const candidateIndices={},candidateIndicesTruncated={}
 const kinds=['partialAlpha','isolated4','isolated8','opaqueBlend','mixel']
 const priority=['protected','protectedComponent','partialAlpha','isolated8','mixel','opaqueBlend','isolated4']
 const inks=Object.fromEntries(priority.map(k=>[k,Buffer.from(legend[k].slice(1)+'ff','hex')]))
 for(const name of kinds){candidateIndices[name]=[];candidateIndicesTruncated[name]=false}
 // Bound list payload independently of image size. Protection and isolated-8
 // override lower-priority marks; all overlapping classes remain in counts.
 for(let i=0;i<mask.length;i++){
   const flags=mask[i];if(!flags)continue
   for(const name of kinds)if((flags&F[name])&&!(flags&F.protected)&&!(name==='isolated8'&&(flags&F.protectedComponent))){
     if(candidateIndices[name].length<o.candidateLimit)candidateIndices[name].push(i)
     else candidateIndicesTruncated[name]=true
   }
   const top=priority.find(n=>flags&F[n])
   if(top)marked.data.set(inks[top],i*4)
 }
 // Collapse sample lists to keep compact JSON even on heavily noisy input.
 for(const v of Object.values(metrics.components)){
   if(v.sample.length>32){v.sample=v.sample.slice(0,32);v.sampleTruncated=true}
 }
 if(metrics.grid.windows.length>32){metrics.grid.windows=metrics.grid.windows.slice(0,32);metrics.grid.windowsTruncated=true}
 const groups=metrics.grid.groups
 if(groups.length>32){metrics.grid.groups=groups.slice(0,32);metrics.grid.groupsTruncated=true}
 return {...metrics,inputFormat:src.inputFormat,inputOrientation:src.inputOrientation,sourceSha256:src.sourceSha256,
   ...(src.asset?{sourceAssetId:src.asset.id,sourceAssetVersion:src.asset.version,sourceMetadataPreserved:true,...src.savedProtection}:{}),
   legend,candidateLimit:o.candidateLimit,candidateIndices,candidateIndicesTruncated,fileName:'pixel-diagnostics.png',mimeType:'image/png',
   data:png(marked).toString('base64')}
},'read')
register('pixel_refinement.diagnostic_preview',
 'Preview a selected partial-alpha removal/opacity edit or small 8-connected component cleanup. Explicit native row-major indices only; named/temporary protected and noncandidate pixels reject the whole selection. Blend/mixel diagnosis remains manual. No writes.',
 reviewed,reviewExample,(c,o)=>{
 const r=review(c,o)
 return {...r.metadata,fingerprint:r.fingerprint,mimeType:'image/png',fileName:'pixel-cleanup-preview.png',
   data:png(r.image).toString('base64')}
},'read')
register('pixel_refinement.diagnostic_create_copy',
 'Create a fresh editable raster draft from a reviewed explicit cleanup selection. One Undo. Source unchanged; native named protected regions and canvas selection retained; raw native RGBA outside selected indices remains exact, hidden RGB included. Requires project version and reviewed fingerprint.',
 {...reviewed,name:label.default('Reviewed pixel cleanup'),fingerprint:sha},{...reviewExample,fingerprint:'0'.repeat(64)},(c,o)=>{
 const r=review(c,o)
 check(r.fingerprint===o.fingerprint,'Pixel cleanup review changed; preview again','CONFLICT')
 const a=c.store.add(c.p,o.name,r.asset?.category??'Imports',[{name:'Reviewed pixel raster',image:r.image}],{
   source:'Reviewed pixel cleanup',pixelScale:1,
   ...(r.asset?{...r.asset.meta,references:[r.asset.id]}:{}),
   description:'Explicit selected native pixel cleanup; original image untouched.',
   provenance:JSON.stringify({format:'spriteforge.pixel-cleanup.v1',...r.metadata})
 })
 if(r.asset)a.frames=[r.asset.frame]
 check(digest(c.store.pixels(a,a.layers[0].pixels).data)===r.metadata.outputSha256,
   'Saved native layer differs from reviewed RGBA')
 return {...result(a),...r.metadata,fingerprint:r.fingerprint}
})
