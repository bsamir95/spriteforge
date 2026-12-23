import {createHash} from 'node:crypto'
import {asset,frameIndex,int,label,register,result,rgb,z} from './registry.js'
import {findAsset,digest} from './store.js'
import {check,png} from './raster.js'
import {frameGameMetadata,gameFrameSchema} from './game-metadata.js'
import {protectedRasterMask} from './protected-regions.js'
import {adaptivePalette,applyAdaptivePalette} from './adaptive-palette.js'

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

register('pixel_refinement.palette_preview',
 'Preview a shared perceptual RGB palette across unique rendered drawings of a standalone asset, 2–64 colors. Exact pins and protected RGB colors retained. Locked project restricts the candidate palette. Preserves alpha, uses no dithering; layered or animated copies require explicit raster bake consent. No writes.',
 shape,example,(c,o)=>{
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
