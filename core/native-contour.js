import {createHash} from 'node:crypto'
import {register,asset,id,label,int,update,z} from './registry.js'
import {nativePathRecipeShape,rasterizeNativePath} from './drawing-path.js'
import {bitmap,bounds,color,nearest,check,png} from './raster.js'
import {digest,findAsset,findLayer,editable} from './store.js'
import {protectedRasterMask} from './protected-regions.js'

const hash=z.string().regex(/^[a-f0-9]{64}$/)
export const nativeContourSchema=z.strictObject({
  schemaVersion:z.literal(1),width:int(1,256),height:int(1,256),
  recipe:z.strictObject(nativePathRecipeShape),originalPixelSha256:hash
}).superRefine((m,ctx)=>{
 const r=m.recipe
 const issue=message=>ctx.addIssue({code:'custom',message})
 if(!r.fill&&!r.stroke||r.contours.some(c=>!c.closed&&!r.stroke)||r.fill&&!r.contours.some(c=>c.closed))issue('Invalid native contour recipe')
 if(r.stroke&&r.stroke.startWidth!==r.stroke.endWidth&&r.contours.some(c=>c.closed))issue('Invalid closed tapered contour')
 if(r.contours.reduce((n,c)=>n+c.segments.length,0)>128)issue('Native contour segment budget exceeded')
 const inside=([x,y])=>x<m.width&&y<m.height
 for(const c of r.contours){
   if(!inside(c.start)||c.segments.some(s=>![s.to,s.control,s.control1,s.control2].filter(Boolean).every(inside)))issue('Native contour point outside original canvas')
 }
})
const shape={...asset,layerId:id.optional(),name:label.optional(),...nativePathRecipeShape}
const example={assetId:'drawing',name:'Ink contour',contours:[{start:[6,6],segments:[{kind:'quadratic',control:[22,2],to:[24,18]},{kind:'line',to:[8,21]}],closed:true}],fill:'#98755a'}
function targetReason(a){
 if(a.width>256||a.height>256||a.frames.length!==1||a.skeleton||a.rigs?.length||a.directionSet||a.styleFamily||a.tileset||a.grid||a.sceneStage||a.atlasId||a.layers.some(l=>l.vector||l.attachment))
   return 'Native contours require a standalone static raster asset at most 256 pixels per side'
 if(a.approved)return 'Approved asset is protected; duplicate it to edit'
}
function layerReason(a,l){
 if(!l.nativeContour)return 'Layer has no saved native contour recipe'
 const m=nativeContourSchema.parse(l.nativeContour)
 if(m.width!==a.width||m.height!==a.height||m.originalPixelSha256!==l.pixels)return 'Native contour pixels or canvas size changed; create a separate contour layer to preserve manual edits'
 if(l.locked||!l.visible||l.opacity!==1||l.blend!=='normal'||l.x||l.y||l.mask||l.vector||l.attachment||Object.keys(a.frames[0].overrides[l.id]??{}).length)
   return 'Native contour layer must be unlocked, visible, aligned, unmasked and normal blend; restore layout or create a separate layer'
}
function plan(c,o){
 check(o.expectedVersion!==undefined,'Pin the project version before previewing or applying a native contour')
 const a=findAsset(c.p,o.assetId)
 const why=targetReason(a);check(!why,why)
 const {width:w,height:h}=a,l=o.layerId?findLayer(a,o.layerId):null
 if(l){const reason=layerReason(a,l);check(!reason,reason)}
 else check(a.layers.length<24,'A native contour asset supports up to 24 independent layers')
 const recipe={contours:o.contours,...(o.fill?{fill:o.fill}:{}),...(o.stroke?{stroke:o.stroke}:{})}
 const mask=rasterizeNativePath(recipe,w,h)
 const raw=bitmap(w,h),previous=l?c.store.pixels(a,l.pixels):bitmap(w,h)
 const snap=c.p.style.locked?nearest(c.p.style.palette):null
 const inks=[null,o.fill?color(o.fill):null,o.stroke?color(o.stroke.color):null].map(v=>v&&snap?snap(v):v)
 const selected=a.selection?c.store.pixels(a,a.selection):null,guard=protectedRasterMask(c.store,a)
 const changed=bitmap(w,h)
 let paintPixels=0,changedPixels=0
 for(let i=0;i<mask.length;i++){
   const at=i*4
   if(mask[i]){paintPixels++;raw.data.set(inks[mask[i]],at)}
   if(previous.data.readUInt32BE(at)!==raw.data.readUInt32BE(at)){
     check(!guard?.data[at+3],'Native contour changes a protected pixel, including old pixels removed by the new shape')
     check(!selected||selected.data[at+3]===255,'Native contour requires complete selection coverage of changed pixels')
     changed.data[at+3]=255;changedPixels++
   }
 }
 check(changedPixels>0,'Native contour would not change any raster pixels')
 const metrics={paintPixels,changedPixels,bounds:bounds(raw),changedBounds:bounds(changed)}
 const descriptor=nativeContourSchema.parse({schemaVersion:1,width:w,height:h,recipe,originalPixelSha256:digest(raw.data)})
 const name=o.name??l?.name??'Native contour'
 let previewId=l?.id??'__preview-native-contour'
 if(!l)while(a.layers.some(layer=>layer.id===previewId))previewId+='-'
 const draft=l?a:{...a,layers:[...a.layers,{id:previewId,name,pixels:a.layers[0].pixels,x:0,y:0,opacity:1,blend:'normal',visible:true,locked:false}]}
 const image=c.store.render(draft,0,undefined,new Map([[previewId,raw]]))
 const fingerprint=createHash('sha256').update(JSON.stringify(['native-contour-v1',a.id,l?.id,c.row.version,name,a.selection,a.protectedRegions,c.p.style.palette,descriptor,metrics])).update(image.data).digest('hex')
 return {a,l,raw,image,recipe,descriptor,metrics,fingerprint,name}
}
function summary(r){return {metrics:r.metrics,fingerprint:r.fingerprint,recipe:r.recipe}}
register('native_contour.preview','Preview an independent native contour layer, or revise an untouched saved contour layer. Exact integer raster pixels, no vector conversion, no partial clipping. Selection and protected pixels constrain every changed pixel including erasures. No project mutation.',shape,example,(c,o)=>{
 const r=plan(c,o)
 return {...summary(r),mimeType:'image/png',data:png(r.image).toString('base64'),layerData:png(r.raw).toString('base64')}
},'read')
register('native_contour.apply','Save the reviewed native contour recipe as a new isolated raster layer or replace an unchanged saved contour layer. Other layers are preserved. One Undo; manually changed layers are never overwritten.',{...shape,fingerprint:hash},{...example,fingerprint:'0'.repeat(64)},(c,o)=>{
 const r=plan(c,o);check(o.fingerprint===r.fingerprint,'Native contour changed; preview again','CONFLICT')
 editable(r.a)
 const l=r.l??c.store.layer(r.name,r.raw)
 if(!r.l)r.a.layers.push(l)
 else{l.pixels=c.store.put(r.raw);l.name=r.name}
 l.nativeContour=r.descriptor
 check(c.store.render(r.a).data.equals(r.image.data),'Saved contour differs from reviewed native pixels')
 return {...update(r.a,[l.id]),layerId:l.id,...summary(r)}
})
register('native_contour.inspect','Read a saved native contour recipe and whether it may safely be revised. The original raster can still be edited manually; stale geometry never authorizes overwriting it.',{...asset,layerId:id},{assetId:'drawing',layerId:'contour'},({p},o)=>{
 const a=findAsset(p,o.assetId),l=findLayer(a,o.layerId)
 check(l.nativeContour,'Layer has no saved native contour recipe')
 const descriptor=nativeContourSchema.parse(l.nativeContour),reason=targetReason(a)||layerReason(a,l)
 return {recipe:descriptor.recipe,width:descriptor.width,height:descriptor.height,editable:!reason,...(reason?{reason}:{}),originalPixelSha256:descriptor.originalPixelSha256}
},'read')
