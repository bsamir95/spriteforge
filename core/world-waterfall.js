import {check} from './raster.js'
import {prepareWaterfall,waterfallFrame} from './elevation-waterfall.js'

// Reserve whole source/basin cells conservatively. The existing standalone
// renderer proves the connected wet lip and its projection, not free walking.
export function prepareWorldWaterfall(recipe,elevation,w,h){
 if(!recipe.waterfall)return null
 const {upperCell,rivers,lakes,artRevision}=recipe.waterfall
 const [x,y]=upperCell
 check(!elevation.lateralRamps?.length,'Grid waterfall does not support lateral ramps')
 const prepared=prepareWaterfall({elevation,upperCell,artRevision,water:{width:w,height:h,seed:elevation.seed,rivers,lakes}})
 const reserved=new Uint8Array(w*h)
 for(let py=y*32;py<(y+2)*32;py++)for(let px=x*32;px<(x+1)*32;px++)reserved[py*w+px]=1
 const cover=waterfallFrame(prepared,0)
 return {prepared,reserved,cover}
}
export function compositeWorldWaterfall(output,fall){
 if(!fall)return
 const {prepared,cover}=fall
 for(let i=0;i<output.data.length;i+=4)if(prepared.mask.data[i]===255){
  check(output.data.readUInt32BE(i)===prepared.base.data.readUInt32BE(i),'Waterfall projected pixels overlap another painted feature')
  check(prepared.base.data[i+3]===255,'Waterfall face is outside visible terrain')
  cover.data.copy(output.data,i,i,i+4)
 }
}
