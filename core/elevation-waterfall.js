import {bitmap,blit,check,color,set} from './raster.js'
import {elevationRecipe,renderElevation} from './elevation-pilot.js'
import {waterway} from './waterway-art.js'
import {WATER_FRAMES,WATER_FRAME_MS} from './waterway-motion.js'
export {WATER_FRAME_MS}
const white=[255,255,255,255],black=[0,0,0,255]
const waterInk=['#254c61','#326474','#487b85','#72b1bb','#abd8d5'].map(color)
const S=32
const hash=(x,y,seed)=>((Math.imul(x+1,374761393)^Math.imul(y+1,668265263)^seed)>>>0)
const clone=r=>({w:r.w,h:r.h,data:Buffer.from(r.data)})
export function prepareWaterfall({elevation,water,upperCell}){
 const r=elevationRecipe(elevation)
 check(!r.relief,'Waterfall pilot uses grid relief only; curved cliff projection is not supported')
 check(!water.bridges?.length,'Waterfall pilot excludes bridges')
 const [cx,cy]=upperCell,w=r.heights[0].length*S,h=r.heights.length*S
 check(cx>=0&&cx<w/S&&cy>=0&&cy+1<h/S,'Waterfall needs a south receiving cell')
 check(water.width===w&&water.height===h,'Waterway dimensions must match elevation world dimensions')
 const hi=+r.heights[cy][cx],lo=+r.heights[cy+1][cx],drop=hi-lo
 check(drop===1||drop===2,'Waterfall needs a south-facing drop of exactly one or two levels')
 const rampSet=new Set(r.ramps.map(([x,y])=>x+','+y))
 check(!rampSet.has(cx+','+cy)&&!rampSet.has(cx+','+(cy+1))&&!rampSet.has(cx+','+(cy-1)),'Waterfall conflicts with a ramp')
 for(let y=cy+2;y<h/S;y++)check(+r.heights[y][cx]<=lo,'Higher foreground geometry could occlude waterfall basin')
 const base=renderElevation(r).image,staticArt=clone(base),wet=waterway(water),mask=bitmap(base.w,base.h),fallMask=bitmap(base.w,base.h)
 for(let i=0;i<mask.data.length;i+=4){mask.data.set(black,i);fallMask.data.set(black,i)}
 const x0=cx*S,y0=cy*S,boundary=y0+S
 const waterAt=(x,y)=>wet.mask.data[(y*w+x)*4]===255
 let top=0,bottom=0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(waterAt(x,y)){
   check(x>=x0&&x<x0+S&&y>=y0&&y<y0+2*S,'Water must stay inside the upper and lower cells for this waterfall pilot')
   if(y<boundary)top++;else bottom++
   const sy=y+r.rise*3-(y<boundary?hi:lo)*r.rise
   staticArt.data.set(wet.image.data.subarray((y*w+x)*4,(y*w+x)*4+4),(sy*w+x)*4)
   set(mask,x,sy,white)
 }
 check(top>=64&&bottom>=64,'Waterfall needs both water source and a receiving wet basin')
 const connected=[]
 for(let x=x0;x<x0+S;x++){
   check(waterAt(x,boundary-1)===waterAt(x,boundary),'Upper and lower wet lip must align across the cliff')
   if(waterAt(x,boundary-1))connected.push(x)
 }
 check(connected.length>=8&&connected.length<=24,'Waterfall needs an 8–24 pixel shared wet cliff lip')
 check(connected.at(-1)-connected[0]+1===connected.length,'Waterfall lip must form one continuous run')
 // All source/basin wet pixels must belong to one connected world-space waterway.
 const visited=new Set(),queue=[[connected[0],boundary]]
 while(queue.length){const [x,y]=queue.pop(),k=y*w+x
   if(visited.has(k)||x<0||y<0||x>=w||y>=h||!waterAt(x,y))continue
   visited.add(k);queue.push([x-1,y],[x+1,y],[x,y-1],[x,y+1])
 }
 check(visited.size===top+bottom,'Source and basin must be one connected wet region')
 const faceTop=boundary+r.rise*3-hi*r.rise,faceBottom=boundary+r.rise*3-lo*r.rise
 for(const x of connected)for(let sy=faceTop;sy<faceBottom;sy++){
   set(mask,x,sy,white);set(fallMask,x,sy,white)
 }
 return {recipe:r,water,upperCell,base,staticArt,mask,fallMask,connected,faceTop,faceBottom,top,bottom,drop}
}
export function waterfallFrame(p,phase){
 check(Number.isSafeInteger(phase),'Waterfall phase must be integer')
 const frame=clone(p.staticArt),step=((phase%WATER_FRAMES)+WATER_FRAMES)%WATER_FRAMES
 const l=p.connected[0],r=p.connected.at(-1)
 for(const x of p.connected)for(let y=p.faceTop;y<p.faceBottom;y++){
   const d=y-p.faceTop,z=x-l
   const edge=x===l||x===r
   const line=(z*7+(hash(x,0,p.recipe.seed)%3))%9
   const streak=((d-step+Math.floor(z/3))%6+6)%6
   let tone=edge?0:line<3?2:1
   if(!edge&&(d===0||d===p.faceBottom-p.faceTop-1))tone=3
   else if(!edge&&streak<2&&line<5)tone=3
   else if(!edge&&line===1&&streak===2)tone=4
   set(frame,x,y,waterInk[tone])
 }
 // Impact foam only in the validated lower wet region.
 for(let y=p.faceBottom;y<p.faceBottom+4;y++)for(let x=l;x<=r;x++){
   if(p.mask.data[(y*frame.w+x)*4]!==255)continue
   if((x-l+step*2+(y-p.faceBottom)*3)%7<3)set(frame,x,y,waterInk[y===p.faceBottom?4:3])
 }
 return frame
}
export function waterfallAtlas(p){
 const frames=Array.from({length:WATER_FRAMES},(_,i)=>waterfallFrame(p,i))
 const w=p.base.w,h=p.base.h,atlas=bitmap(w*3,h*2)
 frames.forEach((f,i)=>blit(atlas,f,i%3*w,Math.floor(i/3)*h))
 return {atlas,frames}
}
