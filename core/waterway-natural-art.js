// Original world-space pixel clusters. Geometry and collision are owned by waterway-art.
import {color} from './raster.js'
export const naturalWaterwayPalette=[
 '#3e5936','#49673b','#527443','#587c47','#5b7f48','#60834b','#678b4f','#719453','#81a25e',
 '#6b6344','#8c8053','#ac995f','#bcaa70','#798a78','#437f82','#4f8e8b','#599a92','#397580','#407d86',
 '#254c61','#305f70','#326474','#346879','#487b85','#5e9295'
]
const inks=naturalWaterwayPalette.map(color)
function rand(x,y,s) {let h=(Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,1274126177))|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296}
function field(x,y,n,s){const a=Math.floor(x/n),b=Math.floor(y/n),u=x/n-a,v=y/n-b;const f=t=>t*t*(3-2*t),p=f(u),q=f(v);return (rand(a,b,s)*(1-p)+rand(a+1,b,s)*p)*(1-q)+(rand(a,b+1,s)*(1-p)+rand(a+1,b+1,s)*p)*q}
export function naturalGrass(x,y,seed) {
 const tone=field(x,y,49,seed)*.64+field(x,y,19,seed+18)*.36
 const base=tone<.39?3:tone>.66?5:4
 // Irregularly spaced tiny three-blade clumps, with light above dark base.
 // Keep most pixels low contrast and avoid tile-sized discontinuities.
 const cx=Math.floor(x/9),cy=Math.floor(y/9)
 for(let j=cy-1;j<=cy+1;j++)for(let i=cx-1;i<=cx+1;i++){
   if(rand(i,j,seed+53)>.60)continue
   const u=i*9+1+Math.floor(rand(i,j,seed+3)*7),v=j*9+1+Math.floor(rand(i,j,seed+7)*7)
   const dx=x-u,dy=y-v,kind=Math.floor(rand(i,j,seed+17)*3)
   if((dy===0&&dx>=-1&&dx<=1)||(dy===1&&dx===0))return inks[2]
   if((dx===0&&(dy===-1||dy===-2))||(dx===-1&&dy===-1&&kind!==0)||(dx===1&&dy===-2&&kind===2))return inks[kind===2?7:6]
 }
 return inks[base]
}
export function naturalBank(x,y,d,seed) {
 const r=rand(x>>1,y>>1,seed+81),f=field(x,y,9,seed+29)
 if(d<-2.5)return inks[f>.62?2:1]
 if(d<-1)return inks[r>.75?12:f>.56?11:10]
 return inks[f>.56?13:10]
}
export function naturalWater(x,y,d,seed) {
 const f=field(x,y,15,seed+117),r=rand(x>>2,y>>1,seed+61)
 if(d<3.2)return inks[f>.62?16:15]
 if(d<7.5)return inks[f>.54?18:17]
 // Broken 2–5 pixel ripples rather than continuous stripes, on coherent dark water.
 const gx=Math.floor(x/13),gy=Math.floor(y/9),u=gx*13+Math.floor(rand(gx,gy,seed+8)*8),v=gy*9+2+Math.floor(rand(gx,gy,seed+11)*5)
 if(y===v&&x>=u&&x<u+2+Math.floor(rand(gx,gy,seed+14)*4)&&rand(gx,gy,seed+9)>.48)return inks[24]
 if(y===v+1&&x>=u+1&&x<u+3&&r>.55)return inks[19]
 return inks[f<.28?20:f>.76?22:21]
}
