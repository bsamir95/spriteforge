import {bitmap,color,set} from './raster.js'
const palette=['#415b34','#56733e','#779750','#99ad68','#d0b783','#caa185','#e1cb91','#77776a','#a0a08b','#545b50'].map(color)
function rand(x,y,s){let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}
const sprites={
 reed:[[0,0,0],[-1,0,0],[1,0,0],[0,-1,1],[-1,-1,2],[1,-1,1],[0,-2,2],[-1,-2,2],[1,-2,2],[0,-3,3],[2,0,0],[2,-1,2],[2,-2,3],[-2,0,0],[-2,-1,1],[-2,-2,2],[-3,-1,2],[-1,-3,2],[-1,-4,3],[1,-3,2],[1,-4,3],[0,-4,2],[0,-5,3]],
 tuft:[[0,0,0],[-1,0,0],[1,0,0],[0,-1,2],[-1,-1,1],[1,-1,2],[0,-2,3],[1,-3,3]],
 stone:[[-2,0,9],[-1,0,9],[0,0,9],[1,0,9],[-2,-1,7],[-1,-1,8],[0,-1,7],[1,-1,7],[-1,-2,8],[0,-2,8]],
 flower:[[0,0,1],[0,-1,2],[0,-2,1],[-1,-1,2],[-1,-3,4],[0,-3,6],[1,-3,4],[0,-4,4],[2,0,1],[2,-1,2],[2,-2,5]]
}
export function decorateDryGround(image,{w,h,pad,seed,eligible,wet}) {
 const mask=bitmap(image.w,image.h),stats={reed:0,tuft:0,stone:0,flower:0}
 const valid=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&eligible[y*w+x]
 const near=(x,y)=>{for(let dy=-9;dy<=9;dy+=3)for(let dx=-9;dx<=9;dx+=3){const u=x+dx,v=y+dy;if(u>=0&&v>=0&&u<w&&v<h&&wet[v*w+u])return true}return false}
 const occupied=new Uint8Array(w*h)
 function place(x,y,kind){
   // Require a dry margin around the whole silhouette.
   const pixels=sprites[kind]
   for(const [dx,dy] of pixels){const u=x+dx,v=y+dy
     for(let yy=v-1;yy<=v+1;yy++)for(let xx=u-1;xx<=u+1;xx++)if(!valid(xx,yy)||occupied[yy*w+xx])return
   }
   for(const [dx,dy,i] of pixels){const u=x+dx,v=y+dy;set(image,u,v+pad,palette[i]);set(mask,u,v+pad,[255,255,255,255]);occupied[v*w+u]=1}
   stats[kind]++
 }
 // World-coordinate jitter, not independent pixel noise. 
 for(let cy=0;cy<Math.ceil(h/12);cy++)for(let cx=0;cx<Math.ceil(w/12);cx++){
   const x=cx*12+3+Math.floor(rand(cx,cy,seed+11)*6),y=cy*12+3+Math.floor(rand(cx,cy,seed+12)*6)
   if(near(x,y)&&rand(cx,cy,seed+19)<.65){place(x,y,'reed');if(rand(cx,cy,seed+20)>.55&&near(x+4,y+3))place(x+4,y+3,'reed')}
 }
 for(let cy=0;cy<Math.ceil(h/30);cy++)for(let cx=0;cx<Math.ceil(w/30);cx++){
   const x=cx*30+5+Math.floor(rand(cx,cy,seed+31)*20),y=cy*30+5+Math.floor(rand(cx,cy,seed+32)*20)
   const r=rand(cx,cy,seed+33)
   if(r<.49)continue
   const kind=r<.70?'tuft':r<.86?'flower':'stone'
   place(x,y,kind)
   if(rand(cx,cy,seed+34)>.45)place(x+6,y+3,kind)
   if(rand(cx,cy,seed+35)>.65)place(x-5,y+5,kind)
 }
 return {mask,stats}
}
