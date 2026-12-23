import {bitmap,color,set,inPolygon} from '../../core/raster.js'
export function marketCart(){
 const b=bitmap(64,64)
 const rect=(x,y,w,h,ink)=>{const c=color(ink);for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)set(b,i,j,c)}
 const poly=(points,ink)=>{const c=color(ink);for(let y=0;y<64;y++)for(let x=0;x<64;x++)if(inPolygon(points,x+.5,y+.5))set(b,x,y,c)}
 const disc=(cx,cy,r,ink)=>{const c=color(ink);for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++)if((x-cx)**2+(y-cy)**2<=r*r)set(b,x,y,c)}
 // Original 3/4 apothecary handcart: fabric awning, glass display, timber deck,
 // pair of iron wheels and axle. Separate palettes are intentional.
 rect(10,22,44,27,'#48322d')
 rect(12,24,40,23,'#9c6239')
 rect(15,27,34,16,'#bb8045')
 rect(17,30,29,2,'#d69a58');rect(17,36,29,1,'#d69a58')
 rect(12,45,40,3,'#70442f')
 for(const x of [13,48]){rect(x,18,4,16,'#563a2e');rect(x+1,19,1,14,'#bc8247')}
 poly([[9,7],[45,7],[57,18],[52,23],[8,23],[5,18]],'#572c43')
 poly([[10,9],[44,9],[54,18],[8,18]],'#b54c63')
 poly([[12,10],[19,10],[17,17],[9,17]],'#dc7a81')
 poly([[27,10],[34,10],[35,17],[27,17]],'#dc7a81')
 poly([[41,10],[46,12],[51,17],[43,17]],'#dc7a81')
 for(let x=9;x<=50;x+=7){rect(x,19,5,3,'#b54c63');rect(x,22,5,1,'#753748')}
 // Bottle rack behind the wooden beam.
 rect(19,24,26,3,'#48322d')
 for(const [x,y,w,h] of [[20,29,7,11],[29,26,7,14],[39,30,7,10]]){
  rect(x,y,w,h,'#264f65');rect(x+1,y+2,w-2,h-3,'#4fabc0')
  rect(x+1,y+1,2,3,'#9ce0df');rect(x+2,y-2,w-4,2,'#b88b4c')
 }
 rect(14,41,36,3,'#d69a58');rect(14,44,36,1,'#70442f')
 for(const x of [17,47]){disc(x,49,7,'#29303f');disc(x,49,5,'#606b83');disc(x,49,3,'#343c50');disc(x,49,1,'#e0b56c')}
 rect(22,49,19,2,'#48322d')
 poly([[53,41],[62,37],[63,39],[54,45]],'#a06c43')
 return b
}
