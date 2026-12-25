import {int,register} from './registry.js'
import {worldSchema,worldExample} from './terrain-world.js'
import {prepareWorldWaterMotion,worldWaterMotionFrame,worldWaterMotionAtlas,WATER_FRAMES,WATER_FRAME_MS} from './world-water-motion.js'
import {png} from './raster.js'
import {shortFlowRippleCount} from './waterway-motion.js'
import {digest} from './store.js'
import {zip,jsonFile} from './pack.js'
const metadata=p=>({
 schemaVersion:1,renderer:'world-water-motion-v1',recipe:p.world.recipe,worldMetadata:p.world.metadata,
 frameCount:WATER_FRAMES,frameDurationMs:WATER_FRAME_MS,loop:true,
 frameWidth:p.world.image.w,frameHeight:p.world.image.h,eligiblePixels:p.eligibleCount,rippleCount:p.water.ripples.length,...(shortFlowRippleCount(p.water)?{shortFlowRippleCount:shortFlowRippleCount(p.water),motionProfile:'narrow-flow-fallback-v1'}:{}),
 staticWorldSha256:digest(png(p.world.image)),routingMaskSha256:digest(png(p.world.routing)),motionMaskSha256:digest(png(p.mask))
})
register('terrain.world.motion_preview','Preview one animation frame of canonical mixed terrain. Only unchanged visible deep water pixels move; world geometry stays exact.',{recipe:worldSchema,frame:int(0,5).default(0)},{recipe:worldExample,frame:0},(_,{recipe,frame})=>{
 const p=prepareWorldWaterMotion(recipe),data=png(worldWaterMotionFrame(p,frame))
 return {data:data.toString('base64'),mimeType:'image/png',fileName:'world-motion.png',metadata:{...metadata(p),frame,sha256:digest(data)}}
},'preview')
function atlasPreview(recipe){
 const p=prepareWorldWaterMotion(recipe),{atlas,frames}=worldWaterMotionAtlas(p),sheet=png(atlas)
 const meta={...metadata(p),columns:3,rows:2,atlasSha256:digest(sheet),frames:frames.map((f,i)=>({index:i,x:i%3*f.w,y:Math.floor(i/3)*f.h,width:f.w,height:f.h,durationMs:WATER_FRAME_MS,sha256:digest(png(f))}))}
 return {p,sheet,meta}
}
register('terrain.world.motion_atlas_preview','Preview all six mixed-world animation frames in one PNG atlas for local playback. No project write.',{recipe:worldSchema},{recipe:worldExample},(_,{recipe})=>{
 const {sheet,meta}=atlasPreview(recipe)
 return {data:sheet.toString('base64'),mimeType:'image/png',fileName:'world-motion.png',metadata:meta}
},'preview')
register('terrain.world.motion_export','Export mixed-world six-frame PNG atlas, frame timing, same routing mask and projected motion mask; no native engine project.',{recipe:worldSchema},{recipe:worldExample},(_,{recipe})=>{
 const {p,sheet,meta}=atlasPreview(recipe)
 const files={'world-motion.png':sheet,'world-motion.json':jsonFile(meta),'routing-mask.png':png(p.world.routing),'motion-mask.png':png(p.mask)}
 return {data:Buffer.from(zip(files)).toString('base64'),mimeType:'application/zip',fileName:'world-motion.zip',metadata:meta}
},'read')
