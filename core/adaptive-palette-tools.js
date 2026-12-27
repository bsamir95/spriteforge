import {createHash} from 'node:crypto'
import {asset,frameIndex,id,int,label,register,result,rgb,z} from './registry.js'
import {findAsset,digest} from './store.js'
import {check,png} from './raster.js'
import {frameGameMetadata,gameFrameSchema} from './game-metadata.js'
import {protectedRasterMask} from './protected-regions.js'
import {adaptivePalette,adaptivePaletteImageMetrics,applyAdaptivePalette,rgbHex} from './adaptive-palette.js'

const shape={...asset,maxColors:int(2,64),pinnedColors:z.array(rgb).max(64).default([]),
 previewFrame:frameIndex.default(0),acknowledgeRasterBake:z.boolean().default(false)}
const example={assetId:'character',maxColors:20,pinnedColors:['#342a32'],acknowledgeRasterBake:true}
const stamp=z.string().regex(/^[a-f0-9]{64}$/)
function eligible(a){
 check(!a.atlasId&&!a.tileset&&!a.grid&&!a.sceneStage&&!a.terrainPath&&!a.styleFamily&&!a.directionSet&&!a.direction&&
  !a.buildingConstruction&&!a.modularComponent,'Choose a standalone raster asset; linked terrain, scene, style, directional sets and construction assets require their own workflows')
 check(a.frames.length>0&&a.width<=256&&a.height<=256&&a.width*a.height*a.frames.length<=4194304&&
   a.width*a.height*a.frames.length*Math.max(1,a.layers.length)<=64000000,
  'Adaptive palette exceeds the 256px canvas or 4 megapixel frame budget')
 const l=a.layers[0]
 return a.frames.length!==1||a.layers.length!==1||!!(a.skeleton||a.rigs?.length||l.vector||l.attachment||l.mask||l.x||l.y||
  !l.visible||l.opacity!==1||l.blend!=='normal'||Object.keys(a.frames[0].overrides??{}).length||l.nativeContour)
}
function prepare(c,o){
 check(o.expectedVersion!==undefined,'Pin the current project version before previewing adaptive palette')
 const a=findAsset(c.p,o.assetId),requiresRasterBake=eligible(a)
 check(!requiresRasterBake||o.acknowledgeRasterBake,'Acknowledge raster bake: the copy will flatten source layers, masks, rigs and animation drawings into editable raster cels')
 check(a.frames[o.previewFrame],'Preview frame is outside the source animation')
 const before=[],unique=new Map(),frameHashes=[]
 for(let i=0;i<a.frames.length;i++){
  const b=c.store.render(a,i),hash=digest(b.data)
  before.push(b);frameHashes.push(hash)
  if(!unique.has(hash))unique.set(hash,b)
 }
 const q=adaptivePalette([...unique.values()],{maxColors:o.maxColors,pinnedColors:o.pinnedColors,
  allowedColors:c.p.style.locked?c.p.style.palette:undefined,protectedMask:protectedRasterMask(c.store,a)})
 const afterByHash=new Map([...unique].map(([hash,b])=>[hash,applyAdaptivePalette(b,q.mapping)]))
 const after=frameHashes.map(hash=>afterByHash.get(hash))
 const gameplay=a.frames.map((_,i)=>{
  const {hitboxes,hurtboxes,sockets}=frameGameMetadata(a,i)
  if(!hitboxes?.length&&!hurtboxes?.length&&!sockets?.length)return undefined
  return gameFrameSchema.parse({hitboxes:hitboxes??[],hurtboxes:hurtboxes??[],...(sockets?.length?{resolvedSockets:sockets}:{})})
 })
 const metrics={...q.metrics,frameCount:a.frames.length,uniqueFrames:unique.size,previewFrame:o.previewFrame,
  targetColors:o.maxColors,width:a.width,height:a.height,bakedRaster:true,requiresRasterBake,
  alphaPreserved:true,metadataPreserved:'canvas, pivot, anchor, collision, clip order, duration, events, SFX and resolved gameplay sockets/boxes'}
 const mapOrder=[...q.mapping].sort((a,b)=>a[0]-b[0])
 const fingerprint=createHash('sha256').update(JSON.stringify(['adaptive-palette-v1',c.p.id,c.row.version,a.id,
  frameHashes,a.anchor,a.pivot,a.collision,a.nineSlice,a.clips,gameplay,a.protectedRegions,a.materialMasks,
  a.frames.map(f=>[f.duration,f.tag,f.event,f.sfx]),metrics,q.palette,mapOrder])).digest('hex')
 return {a,before,after,q,metrics,fingerprint,gameplay}
}
function summary(r){return {palette:r.q.palette,mapping:r.q.mappingSummary,metrics:r.metrics,fingerprint:r.fingerprint}}

// A separate read-only path inside the existing preview command. It is
// deliberately not part of the create-copy input schema or fingerprint.
function prepareGroup(c,o){
 check(o.expectedVersion!==undefined,'Pin the current project version before previewing adaptive palette')
 check(o.previewFrame===0&&!o.acknowledgeRasterBake,'Group palette review is read-only for static assets; no frame selection or raster bake')
 const ids=[o.assetId,...[...o.companionAssetIds].sort()]
 check(new Set(ids).size===ids.length,'Group palette assets must be distinct')
 const assets=ids.map(assetId=>findAsset(c.p,assetId))
 const requiresRasterBake=assets.map(a=>{
  const composite=eligible(a)
  check(a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&a.layers.every(l=>!l.vector&&!l.attachment),
   'Group palette review requires standalone static raster assets')
  return composite
 })
 const totalCanvasPixels=assets.reduce((sum,a)=>sum+a.width*a.height,0)
 check(totalCanvasPixels<=4194304&&assets.reduce((sum,a)=>sum+a.width*a.height*Math.max(1,a.layers.length),0)<=64000000,
  'Palette refinement exceeds the 4 megapixel group or 64 megapixel layer budget')
 const before=assets.map(a=>c.store.render(a,0))
 const protectedMasks=assets.map(a=>protectedRasterMask(c.store,a))
 const q=adaptivePalette(before,{maxColors:o.maxColors,pinnedColors:o.pinnedColors,
  allowedColors:c.p.style.locked?c.p.style.palette:undefined,protectedMasks})
 const rows=assets.map((a,i)=>({assetId:a.id,name:a.name,width:a.width,height:a.height,layerCount:a.layers.length,
  compositePreview:requiresRasterBake[i],...adaptivePaletteImageMetrics(before[i],q.mapping,{protectedMask:protectedMasks[i],pinnedColors:o.pinnedColors})}))
 const metrics={...q.metrics,targetColors:o.maxColors,alphaPreserved:true}
 const groupReview={readOnly:true,activeAssetId:ids[0],totalCanvasPixels,weighting:'alpha-weighted-pixels',assets:rows}
 const fingerprint=createHash('sha256').update(JSON.stringify(['adaptive-palette-group-review-v1',c.p.id,c.row.version,
  assets.map((a,i)=>[a.id,digest(before[i].data),a.protectedRegions]),groupReview,metrics,q.palette,[...q.mapping].sort((a,b)=>a[0]-b[0])])).digest('hex')
 // Reuse existing atomic duplicate + exact layer mapping only for flat
 // imports/native single-layer sprites. The preview itself always stays read
 // only; no palette/style mutation and no implicit layer bake. One complete
 // bounded mapping, never the truncated 16-color display summary.
 const canCopy=metrics.changedPixels>0&&metrics.changedSourceColors<=256&&assets.every((a,i)=>
  !requiresRasterBake[i]&&!a.layers[0].locked&&!a.clips?.length&&a.status!=='Archived')
 let groupCopyPlan
 if(canCopy){
  const mapping=[...q.mapping].filter(([from,to])=>from!==to).sort((a,b)=>a[0]-b[0])
   .map(([from,to])=>({from:rgbHex(from),to:rgbHex(to)}))
  const targets=assets.map((a,i)=>({assetId:a.id,layerId:a.layers[0].id,name:a.name,
   changedPixels:rows[i].changedPixels,beforeRgbaSha256:digest(before[i].data),
   afterRgbaSha256:digest(applyAdaptivePalette(before[i],q.mapping).data)}))
   .sort((a,b)=>a.assetId.localeCompare(b.assetId))
  const planFingerprint=digest(JSON.stringify(['adaptive-palette-group-copy-plan-v1',c.p.id,c.row.version,q.palette,mapping,targets]))
  groupCopyPlan={expectedVersion:c.row.version,fingerprint:planFingerprint,mapping,targets}
 }
 return {...summary({q,metrics,fingerprint}),groupReview,...(groupCopyPlan?{groupCopyPlan}:{}),
  mimeType:'image/png',fileName:'adaptive-palette-group-preview.png',
  before:png(before[0]).toString('base64'),data:png(applyAdaptivePalette(before[0],q.mapping)).toString('base64')}
}

register('pixel_refinement.palette_preview',
 'Preview a shared perceptual RGB palette across unique rendered drawings of a standalone asset, 2–64 colors. Exact pins and protected RGB colors retained. Locked project restricts the candidate palette. Preserves alpha, uses no dithering; layered or animated copies require explicit raster bake consent. No writes.',
 {...shape,companionAssetIds:z.array(id).min(1).max(7).optional().describe('Read-only group review with 1–7 distinct extra static standalone raster assets. Only the active asset before/after images and per-asset metrics are returned; cannot save a group copy.')},example,(c,o)=>{
 if(o.companionAssetIds!==undefined)return prepareGroup(c,o)
 const r=prepare(c,o)
 return {...summary(r),mimeType:'image/png',fileName:'adaptive-palette.png',
   data:png(r.after[o.previewFrame]).toString('base64'),before:png(r.before[o.previewFrame]).toString('base64')}
 },'read')
register('pixel_refinement.palette_create_copy',
 'Save a reviewed shared-palette copy as a separate editable raster asset, one Undo; source artwork untouched. Preserves native dimensions, timing, playback order, anchor, pivot, collision, SFX and resolved gameplay metadata. Layers, masks and rigs are raster baked only with explicit consent. No project palette change.',
 {...shape,fingerprint:stamp,name:label.optional()},{...example,fingerprint:'0'.repeat(64)},(c,o)=>{
 const r=prepare(c,o);check(o.fingerprint===r.fingerprint,'Adaptive palette review changed; preview again','CONFLICT')
 check(r.metrics.changedPixels>0,'Palette already fits the target; no RGB pixels would change')
 const a=r.a,copy=c.store.add(c.p,o.name??a.name.slice(0,72)+' palette copy',a.category,
 [{name:'Refined native artwork',image:r.after[0]}],{
  source:'Adaptive palette copy',references:[a.id],description:a.description??'',license:a.license??'Unspecified',
  provenance:JSON.stringify({format:'spriteforge.adaptive-palette.v1',sourceAssetId:a.id,sourceProvenanceSha256:digest(a.provenance??''),
    palette:r.q.palette,fingerprint:r.fingerprint}),
  styleId:a.styleId,styleVersion:a.styleVersion,pixelScale:a.pixelScale,tileSize:a.tileSize,worldScale:a.worldScale,perspective:a.perspective,
  pivot:a.pivot,anchor:a.anchor,...(a.collision?{collision:structuredClone(a.collision)}:{}),
  ...(a.nineSlice?{nineSlice:structuredClone(a.nineSlice)}:{}),
  ...(a.protectedRegions?.length?{protectedRegions:structuredClone(a.protectedRegions)}:{}),
  ...(a.materialMasks?.length?{materialMasks:structuredClone(a.materialMasks)}:{})})
 const layer=copy.layers[0]
 copy.frames=a.frames.map((f,i)=>({
  duration:f.duration,tag:f.tag,...(f.event!==undefined?{event:f.event}:{}),...(f.sfx?{sfx:structuredClone(f.sfx)}:{}),
  overrides:i===0?{}:{[layer.id]:{pixels:c.store.put(r.after[i])}},
  ...(r.gameplay[i]?{gameplay:r.gameplay[i]}:{})
 }))
 if(a.clips?.length)copy.clips=structuredClone(a.clips)
 for(let i=0;i<copy.frames.length;i++)check(c.store.render(copy,i).data.equals(r.after[i].data),'Saved palette copy differs from reviewed pixels')
 return {...result(copy),layerId:layer.id,...summary(r)}
})
