import { z,int } from './registry.js'
import { bitmap,check,get,set } from './raster.js'
import { elevationConnectors } from './elevation-pilot.js'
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

// The ramp connector owns the direction, never the user marker. Landing
// pixels are sampled from the non-ramp side only, including west half-open
// cell boundaries. The endpoint remains eight pixels away from the edge.
export function rampLanding(c,high){
 const dx=c.lowX-c.x,dy=c.lowY-c.y
 const x=c.x*32+16+(high?-dx:dx)*16,y=c.y*32+16+(high?-dy:dy)*16
 const vx=high?-dx:dx,vy=high?-dy:dy
 return {x,y,vx,vy,endpoint:[x+vx*8,y+vy*8],cell:[c.x+vx,c.y+vy]}
}
export function landingStrip(landing,depth=8,half=3){
 const {x,y,vx,vy}=landing
 const out=[]
 // Negative direction begins at the previous pixel; positive begins at edge.
 for(let d=0;d<depth;d++)for(let across=-half;across<half;across++){
  const px=x+vx*d+(vx<0?-1:0)+(vy?across:0)
  const py=y+vy*d+(vy<0?-1:0)+(vx?across:0)
  out.push([px,py,across===-half||across===half-1])
 }
 return out
}
export function fillLandingStrip(trail,landing,validate){
 const ink=get(trail,...landing.endpoint)
 check(ink[3]===255,'Ramp approach source endpoint is not opaque')
 for(const [px,py,edge] of landingStrip(landing)){
  validate(px,py)
  if(!get(trail,px,py)[3])set(trail,px,py,edge?ink.map((v,i)=>i<3?Math.max(0,v-9):v):ink)
 }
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
 // Natural art shades the same-level union once at junctions, preventing
 // an internal edge from one branch crossing another branch's center.
 const natural=recipe.pathArt==='natural'
 const groups=natural?[...new Set(paths.map(p=>p.level))].map(level=>paths.filter(p=>p.level===level)):paths.map(p=>[p])
 for(const group of groups){
  const {level}=group[0]
  const trail=renderCurvedTrail({width:w,height:h,seed:elevation.seed,paths:group.map(p=>p.points),rendererRevision:natural?3:2}).trail
  for(const {points} of group)for(const [index,p] of points.entries()){
   if(!p.rampTop)continue
   check(index===0||index===points.length-1,'Ramp top approach is allowed only at a path endpoint')
   const [rx,ry]=p.rampTop
   const c=elevationConnectors(elevation).find(c=>c.x===rx&&c.y===ry)
   check(c,'Ramp top approach requires an existing ramp')
   const landing=rampLanding(c,true),[cx,cy]=landing.cell
   check(+elevation.heights[ry][rx]===level&&+elevation.heights[cy]?.[cx]===level&&!ramps.has(cx+','+cy),'Ramp top approach requires same-level flat landing')
   check(p.x===landing.endpoint[0]&&p.y===landing.endpoint[1]&&p.width===8,'Ramp top endpoint must be centered eight pixels from its ramp edge and eight pixels wide')
   fillLandingStrip(trail,landing,(px,py)=>{
    check(px>=0&&px<w&&py>=0&&py<h&&px>>5===cx&&py>>5===cy,'Ramp top approach must stay in its flat landing')
   })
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
