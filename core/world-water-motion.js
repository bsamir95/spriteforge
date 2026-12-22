import {bitmap,blit,check,png,set} from './raster.js'
import {renderWorld} from './terrain-world.js'
import {prepareWaterMotion,waterMotionFrame,WATER_FRAMES,WATER_FRAME_MS} from './waterway-motion.js'
export {WATER_FRAMES,WATER_FRAME_MS}
const white=[255,255,255,255],black=[0,0,0,255]

export function prepareWorldWaterMotion(recipe) {
 const world=renderWorld(recipe)
 check(world.recipe.water,'Mixed terrain needs water before animation')
 const {originY,worldWidth:w,worldHeight:h}=world.metadata
 const water=prepareWaterMotion({...world.recipe.water,width:w,height:h,seed:world.recipe.elevation.seed})
 // Only animate candidate pixels whose composed static RGBA exactly matches source water.
 // Keeps all projected terrain, paths, bridge rails/contact and other authored overlays intact.
 const eligible=new Uint8Array(w*h),mask=bitmap(world.image.w,world.image.h)
 for(let i=0;i<mask.data.length;i+=4)mask.data.set(black,i)
 const candidates=new Set()
 for(const r of water.ripples) for(let i=0;i<7;i++) candidates.add(r.y*w+r.x+i)
 for(const n of candidates){
   const x=n%w,y=Math.floor(n/w),src=n*4,dst=((y+originY)*w+x)*4
   if(water.eligible[n]&&world.image.data.readUInt32BE(dst)===water.image.data.readUInt32BE(src)){
     eligible[n]=1;set(mask,x,y+originY,white)
   }
 }
 const eligibleCount=eligible.reduce((a,b)=>a+b,0)
 check(eligibleCount>0,'Mixed terrain has no eligible visible deep-water ripple pixels')
 return {world,water,eligible,mask,eligibleCount}
}
export function worldWaterMotionFrame(p,phase){
 const {world,water,eligible}=p,{originY,worldWidth:w}=world.metadata
 const motion=waterMotionFrame(water,phase),out=bitmap(world.image.w,world.image.h)
 world.image.data.copy(out.data)
 for(let n=0;n<eligible.length;n++){
   if(!eligible[n])continue
   const src=n*4
   if(motion.data.readUInt32BE(src)!==water.image.data.readUInt32BE(src)){
     const dst=((Math.floor(n/w)+originY)*w+n%w)*4
     motion.data.copy(out.data,dst,src,src+4)
   }
 }
 return out
}
export function worldWaterMotionAtlas(p){
 const frames=Array.from({length:WATER_FRAMES},(_,i)=>worldWaterMotionFrame(p,i))
 const {w,h}=p.world.image,atlas=bitmap(w*3,h*2)
 frames.forEach((f,i)=>blit(atlas,f,i%3*w,Math.floor(i/3)*h))
 return {atlas,frames}
}
