import {bitmap,blit,check,png,set} from './raster.js'
import {waterfallFrame} from './elevation-waterfall.js'
import {renderWorld} from './terrain-world.js'
import {prepareWaterMotion,waterMotionFrame,waterRippleCandidates,WATER_FRAMES,WATER_FRAME_MS} from './waterway-motion.js'
export {WATER_FRAMES,WATER_FRAME_MS}
const white=[255,255,255,255],black=[0,0,0,255]

export function prepareWorldWaterMotion(recipe) {
 const world=renderWorld(recipe)
 check(world.recipe.water||world.waterfall,'Mixed terrain needs water or waterfall before animation')
 const {originY,worldWidth:w,worldHeight:h}=world.metadata
 const water=world.recipe.water?prepareWaterMotion({...world.recipe.water,width:w,height:h,seed:world.recipe.elevation.seed}):{ripples:[]}
 // Only animate candidate pixels whose composed static RGBA exactly matches source water.
 // Keeps all projected terrain, paths, bridge rails/contact and other authored overlays intact.
 const eligible=new Uint8Array(w*h),mask=bitmap(world.image.w,world.image.h)
 for(let i=0;i<mask.data.length;i+=4)mask.data.set(black,i)
 const canAnimate=n=>{
   const x=n%w,y=Math.floor(n/w),src=n*4,dst=((y+originY)*w+x)*4
   return !world.waterfall?.reserved[n]&&world.waterfall?.prepared.mask.data[dst]!==255&&water.eligible[n]&&world.image.data.readUInt32BE(dst)===water.image.data.readUInt32BE(src)
 }
 // A short pulse must retain its entire trajectory in the composed world;
 // do not create a clipped or fake pulse under another owner. Preserve the
 // original wide-ripple candidate mask and partial filtering as-is.
 water.ripples=water.ripples.filter(r=>r.kind!=='short-flow'||waterRippleCandidates(r,w).every(canAnimate))
 const candidates=new Set(water.ripples.flatMap(r=>waterRippleCandidates(r,w)))
 for(const n of candidates){
   const x=n%w,y=Math.floor(n/w)
   if(canAnimate(n)){
     eligible[n]=1;set(mask,x,y+originY,white)
   }
 }
 let eligibleCount=eligible.reduce((a,b)=>a+b,0)
 if(world.waterfall){const f=world.waterfall.prepared;for(let i=0;i<mask.data.length;i+=4)if(f.mask.data[i]===255){mask.data.set(white,i);eligibleCount++}}
 check(eligibleCount>0,'Mixed terrain has no eligible visible deep-water ripple pixels')
 return {world,water,eligible,mask,eligibleCount}
}
export function worldWaterMotionFrame(p,phase){
 const {world,water,eligible}=p,{originY,worldWidth:w}=world.metadata
 const motion=world.recipe.water?waterMotionFrame(water,phase):null,out=bitmap(world.image.w,world.image.h)
 world.image.data.copy(out.data)
 for(let n=0;n<eligible.length;n++){
   if(!eligible[n])continue
   const src=n*4
   if(motion.data.readUInt32BE(src)!==water.image.data.readUInt32BE(src)){
     const dst=((Math.floor(n/w)+originY)*w+n%w)*4
     motion.data.copy(out.data,dst,src,src+4)
   }
 }
 if(world.waterfall){const f=world.waterfall.prepared,frame=waterfallFrame(f,phase);for(let i=0;i<out.data.length;i+=4)if(f.mask.data[i]===255)frame.data.copy(out.data,i,i,i+4)}
 return out
}
export function worldWaterMotionAtlas(p){
 const frames=Array.from({length:WATER_FRAMES},(_,i)=>worldWaterMotionFrame(p,i))
 const {w,h}=p.world.image,atlas=bitmap(w*3,h*2)
 frames.forEach((f,i)=>blit(atlas,f,i%3*w,Math.floor(i/3)*h))
 return {atlas,frames}
}
