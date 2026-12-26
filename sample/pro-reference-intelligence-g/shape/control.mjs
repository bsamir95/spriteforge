// Original native, flat wrought-iron arched greenhouse transom. Explicit
// authored row widths and material pixels; transparent negative spaces.
import {bitmap,set,color,png} from '../../../core/raster.js'
export const sourceRect={x:8,y:7,width:26,height:28}
export const target=[[10,12],[36,5],[10,40]]
export function control(){
 const im=bitmap(48,48),r=sourceRect
 const spans=[[10,15],[7,18],[5,20],[4,21],[3,22],[2,23],[1,24],[1,24],[0,25],...Array.from({length:19},()=>[0,25])]
 const dark='#373b40',mid='#52575c',lit='#7b8080',gold='#ad7950',goldLit='#d2a36a'
 for(let y=0;y<28;y++){
  const [l,h]=spans[y],inner=y>=3&&y<25?spans[y-3]:null
  for(let x=l;x<=h;x++){
   const border=!inner||x<inner[0]+2||x>inner[1]-2||y>=25
   const bar=y>=5&&y<25&&[12,13].includes(x)
   const cross=y===16||y===17
   if(!border&&!bar&&!cross)continue
   const c=y>=25?(y===25?goldLit:y===26?gold:dark):x===l||y===0||x===h?dark:x===l+1||x===12||y===16?lit:mid
   set(im,r.x+x,r.y+y,color(c))
  }
 }
 // Separate existing same-layer pixel, far outside the projection region.
 set(im,46,45,color('#79563f'))
 return im
}
