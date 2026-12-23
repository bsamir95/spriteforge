import { z,int } from './registry.js'
import { bitmap,check,get,set } from './raster.js'
import { renderCurvedTrail } from './curved-trail.js'

const node=z.strictObject({x:int(0,767),y:int(0,767),width:int(6,64),rampTop:z.tuple([int(0,23),int(0,23)]).optional()})
export const elevatedPathsSchema=z.array(z.strictObject({level:int(1,3),points:z.array(node).min(2).max(32)})).max(16)

// Match the terrain renderer's projection, row order and face writes. An
// owner records the *last visible surface source*, not a screen-space guess.
// Faces are never eligible. The grade function is shared with organic ramps.
export function organicSurfaceOwners(w,h,pad,grade){
 const owners=new Int32Array(w*(h+pad)).fill(-1)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const g=grade(x,y),sy=pad+y-g,drop=Math.max(0,g-grade(x,y+1))
  owners[sy*w+x]=y*w+x
  for(let d=0;d<drop;d++) if(sy+1+d<h+pad)owners[(sy+1+d)*w+x]=-1
 }
 return owners
}

export function drawElevatedPaths(output,{recipe,elevation,levels,w,h,pad,grade,water}){
 const paths=recipe.elevatedPaths??[]
 if(!paths.length)return null
 check(elevation.relief==='organic','Elevated paths require organic relief')
 check(paths.reduce((n,p)=>n+p.points.length,0)<=128,'At most 128 elevated path points')
 const ramps=new Set(elevation.ramps.map(([x,y])=>x+','+y))
 for(const r of elevation.lateralRamps??[])ramps.add(r.x+','+r.y)
 const owners=organicSurfaceOwners(w,h,pad,grade), mask=bitmap(w,h+pad)
 let paintedPixels=0
 for(const path of paths){
  const {level,points}=path
  const trail=renderCurvedTrail({width:w,height:h,seed:elevation.seed,paths:[points],rendererRevision:2}).trail
  for(const [index,p] of points.entries()){
   if(!p.rampTop)continue
   check(index===0||index===points.length-1,'Ramp top approach is allowed only at a path endpoint')
   const [rx,ry]=p.rampTop,x=rx*32+16,y=ry*32
   check(ry>0&&elevation.ramps.some(([a,b])=>a===rx&&b===ry)&&+elevation.heights[ry][rx]===level&&+elevation.heights[ry-1][rx]===level,'Ramp top approach requires a south ramp with same-level north landing')
   check(p.x===x&&p.y===y-8&&p.width===8,'Ramp top endpoint must be centered eight pixels north of its ramp and eight pixels wide')
   const ink=get(trail,x,y-8)
   check(ink[3]===255,'Ramp top source endpoint is not opaque')
   for(let py=y-8;py<y;py++)for(let px=x-3;px<x+3;px++)
    if(!get(trail,px,py)[3])set(trail,px,py,px===x-3||px===x+2?ink.map((v,i)=>i<3?Math.max(0,v-9):v):ink)
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const n=y*w+x,b=n*4
   if(!trail.data[b+3])continue
   check(levels[n]===level&&+elevation.heights[y>>5][x>>5]===level&&!ramps.has((x>>5)+','+(y>>5)),`Elevated path leaves level ${level} or enters ramp at (${x}, ${y})`)
   const g=grade(x,y),sy=pad+y-g,screen=sy*w+x
   check(g===level*elevation.rise&&owners[screen]===n,`Elevated path is occluded or overlaps a face at (${x}, ${y})`)
   check(!water?.mask.data[b]&&!water?.deckMask?.data[b],'Elevated path intersects water or bridge')
   if(!mask.data[screen*4+3])paintedPixels++
   set(mask,x,sy,[255,255,255,255])
   trail.data.copy(output.data,screen*4,b,b+4)
  }
 }
 return {mask,paintedPixels}
}
