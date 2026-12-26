// Original native diagnostic mechanical prop, not an asset generator.
// Each explicit silhouette has its own independent truth; the tool receives
// only flattened pixels and user-defined ROI/anchor, not truth masks.
import {bitmap,set,blit,png} from '../core/raster.js'
export const geometry={w:48,h:40,roi:{x:3,y:2,width:26,height:34},anchor:[16,16],exclude:[6,33]}
const C={dark:[48,43,43,255],iron:[82,87,92,255],bright:[170,172,156,255],bronze:[207,135,74,255],gold:[226,183,101,255],wood:[121,86,63,255],deep:[81,64,54,255]}
export function fixture(){
 const {w,h}=geometry,gear=bitmap(w,h),frame=bitmap(w,h),bolt=bitmap(w,h)
 for(let y=3;y<30;y++)for(let x=3;x<=28;x++){
  const dx=x-16,dy=y-16,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx),tooth=Math.cos(a*12)>.48
  if(r<(tooth?12.7:10.8)&&r>=8.2){
   const outer=r>(tooth?11.5:9.6),inner=r<9.2
   set(gear,x,y,outer||inner?C.dark:dy<0?C.bright:C.iron)
  }else if(r<3.7||r<9&&Math.min(Math.abs(dx),Math.abs(dy))<=1.3){
   set(gear,x,y,r<2.1?C.gold:Math.abs(dx)<=1&&dy<0?C.bronze:C.dark)
  }
 }
 // Attach independent frame via a short shaft beyond the explicit ROI.
 for(let x=29;x<43;x++)for(let y=15;y<=17;y++)set(frame,x,y,y===15?C.bright:C.iron)
 for(let x=38;x<=44;x++)for(let y=8;y<=35;y++)set(frame,x,y,x===38||x===44?C.dark:x===39?C.wood:C.deep)
 for(let x=33;x<=46;x++)for(let y=34;y<=37;y++)set(frame,x,y,y===34?C.wood:C.dark)
 for(let x=5;x<=8;x++)for(let y=32;y<=34;y++)set(bolt,x,y,x===5||x===8||y===34?C.dark:C.bright)
 const source=bitmap(w,h);blit(source,frame);blit(source,gear);blit(source,bolt)
 const count=im=>im.data.filter((v,i)=>i%4===3&&v===255).length
 return {source,gear,frame,bolt,counts:{gear:count(gear),frame:count(frame),bolt:count(bolt),source:count(source)}}
}
