import {int,register} from './registry.js'
import {png,check} from './raster.js'
import {digest} from './store.js'
import {zip,jsonFile} from './pack.js'
import {waterwaySchema,waterwayExample} from './waterway-pilot.js'
import {prepareWaterMotion,waterMotionFrame,waterMotionAtlas,shortFlowRippleCount,WATER_FRAMES,WATER_FRAME_MS} from './waterway-motion.js'
const fields={recipe:waterwaySchema.default(waterwayExample)}
const prepare=recipe=>{const p=prepareWaterMotion(recipe);check(p.ripples.length,'No eligible visible deep-water ripple path');return p}
const meta=(recipe,prepared)=>({
  schemaVersion:1,renderer:'waterway-ripple-v1',recipe,frameCount:WATER_FRAMES,
  frameWidth:recipe.width,frameHeight:recipe.height,frameDurationMs:WATER_FRAME_MS,loop:true,
  rippleCount:prepared.ripples.length,...(shortFlowRippleCount(prepared)?{shortFlowRippleCount:shortFlowRippleCount(prepared),motionProfile:'narrow-flow-fallback-v1'}:{}),waterMaskSha256:digest(png(prepared.mask)),
  ...(prepared.deckMask?{bridgeMaskSha256:digest(png(prepared.deckMask))}:{}),
})
register('terrain.waterway.motion_preview','Preview one frame of opt-in looping water ripples. Existing water and bridge geometry does not change.',{...fields,frame:int(0,5).default(0)},{recipe:waterwayExample,frame:0},(_,{recipe,frame})=>{
  const p=prepare(recipe)
  const data=png(waterMotionFrame(p,frame))
  return {data:data.toString('base64'),mimeType:'image/png',fileName:'water-motion.png',metadata:{...meta(recipe,p),frame,sha256:digest(data)}}
},'preview')
register('terrain.waterway.motion_export','Export six native frames in a 3x2 atlas, timing JSON and identical water/bridge masks. Not a waterfall or engine project.',fields,{recipe:waterwayExample},(_,{recipe})=>{
  const p=prepare(recipe),{atlas,frames}=waterMotionAtlas(p),sheet=png(atlas)
  const metadata={...meta(recipe,p),image:'water-motion.png',columns:3,rows:2,
    atlasSha256:digest(sheet),frames:frames.map((frame,i)=>({index:i,x:(i%3)*frame.w,y:Math.floor(i/3)*frame.h,width:frame.w,height:frame.h,durationMs:WATER_FRAME_MS,sha256:digest(png(frame))}))}
  const files={'water-motion.png':sheet,'water-motion.json':jsonFile(metadata),'water-mask.png':png(p.mask),...(p.deckMask?{'bridge-mask.png':png(p.deckMask),'routing-mask.png':png(p.routing)}:{})}
  return {data:Buffer.from(zip(files)).toString('base64'),mimeType:'application/zip',fileName:'water-motion.zip',metadata}
},'read')
