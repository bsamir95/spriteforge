import { bitmap, blit, check, color, nearest, set } from './raster.js'
import { trailMaterialTile } from './trail-material-art.js'

const defaultColors = ['#52683a','#5f7541','#6c8148','#7b8d51','#63503f','#81694e','#947956','#a88a61','#70593f','#8b7250','#485834']
const hash = (x,y,s) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
const lerp = (a,b,t) => a+(b-a)*t
const blend = (a,b,t) => a.map((p,i)=>lerp(p,b[i],t))
function field(x,y,size,seed) {
  const u=x/size,v=y/size,a=Math.floor(u),b=Math.floor(v)
  let p=u-a,q=v-b
  p=p*p*(3-2*p); q=q*q*(3-2*q)
  return lerp(lerp(hash(a,b,seed),hash(a+1,b,seed),p),
    lerp(hash(a,b+1,seed),hash(a+1,b+1,seed),p),q)
}
// Corner cutting never overshoots the control polygon; keep endpoints and
// interpolate width with the position so tight turns cannot create spikes.
export function smoothTrail(nodes) {
  let points=nodes.map(({x,y,width})=>[x,y,width/2])
  for(let i=0;i<3;i++) {
    const next=[points[0]]
    for(let j=1;j<points.length;j++) next.push(blend(points[j-1],points[j],.25),blend(points[j-1],points[j],.75))
    next.push(points.at(-1)); points=next
  }
  return points
}
export function renderCurvedTrail(recipe, style={}) {
  const {width,height,seed=37,paths}=recipe
  check(Number.isInteger(width)&&Number.isInteger(height)&&width>=32&&height>=32&&width<=1024&&height<=1024,'Trail canvas must be 32–1024 pixels on each side')
  check(Number.isInteger(seed)&&seed>=0&&seed<=2147483647,'Invalid trail seed')
  check(Array.isArray(paths)&&paths.length>=1&&paths.length<=16,'Use 1–16 paths')
  let count=0
  for(const nodes of paths) {
    check(Array.isArray(nodes)&&nodes.length>=2&&nodes.length<=32,'Use 2–32 control points per path')
    count+=nodes.length
    for(const [i,p] of nodes.entries()) {
      check(Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<width&&p.y>=0&&p.y<height&&Number.isInteger(p.width)&&p.width>=6&&p.width<=64,'Control points must be on canvas with widths 6–64')
      check(!i||p.x!==nodes[i-1].x||p.y!==nodes[i-1].y,'Consecutive control points must differ')
    }
  }
  check(count<=128,'At most 128 control points per recipe')
  const meadow=bitmap(width,height), trail=bitmap(width,height)
  const profile={locked:false,palette:defaultColors,...style}
  const snap=profile.locked?nearest(profile.palette):c=>c
  const ramp=(material,defaults)=> (profile.materials?.[material]??defaults).map(c=>snap(color(c)))
  const soil=ramp('soil',defaultColors.slice(4,8)),grass=ramp('grass',defaultColors.slice(0,4))
  // World aligned independently seeded tiles have identical quiet joins.
  for(let y=0;y<height;y+=32) for(let x=0;x<width;x+=32) {
    const variant=Math.floor(hash(x/32,y/32,seed)*5)
    blit(meadow,trailMaterialTile('grass',32,(seed+Math.floor(hash(x,y,seed+47)*2147483647))|0,variant,profile),x,y)
  }
  const distance=new Float32Array(width*height); distance.fill(-1e6)
  for(const nodes of paths) {
    const points=smoothTrail(nodes)
    for(let j=1;j<points.length;j++) {
      const [x,y,r]=points[j-1],[u,v,t]=points[j],dx=u-x,dy=v-y,len=dx*dx+dy*dy
      const margin=Math.max(r,t)+5
      const x0=Math.max(0,Math.floor(Math.min(x,u)-margin)),x1=Math.min(width-1,Math.ceil(Math.max(x,u)+margin))
      const y0=Math.max(0,Math.floor(Math.min(y,v)-margin)),y1=Math.min(height-1,Math.ceil(Math.max(y,v)+margin))
      for(let b=y0;b<=y1;b++) for(let a=x0;a<=x1;a++) {
        const k=len?Math.min(1,Math.max(0,((a+.5-x)*dx+(b+.5-y)*dy)/len)):0
        const d=lerp(r,t,k)-Math.hypot(a+.5-lerp(x,u,k),b+.5-lerp(y,v,k))
        distance[b*width+a]=Math.max(distance[b*width+a],d)
      }
    }
  }
  let painted=0
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    let d=distance[y*width+x]
    if(d<-4) continue
    // Edge variation lives in world coordinates, not in the tile mask.
    d+=(field(x,y,12,seed+13)-.5)*4+(field(x,y,4,seed+29)-.5)*1.3
    if(d<0) continue
    let pixel
    if(d<1.3) {
      pixel=field(x,y,6,seed+3)>.57?grass[0]:soil[0]
    } else if(d<3.2) {
      pixel=field(x,y,8,seed+19)>.53?soil[2]:soil[1]
    } else {
      const tone=field(x,y,20,seed+7)*.7+field(x,y,7,seed+31)*.3
      pixel=tone>.70?soil[3]:tone>.51?soil[2]:soil[1]
      // Paired dust/stone chips are sparse clusters, not an uncorrelated noise fill.
      const cx=Math.floor(x/9),cy=Math.floor(y/8)
      const h=hash(cx,cy,seed+17)
      const px=cx*9+2+Math.floor(hash(cx,cy,seed+18)*5)
      const py=cy*8+1+Math.floor(hash(cx,cy,seed+21)*5)
      if(h>.60&&y===py&&x>=px&&x<=px+1) pixel=soil[3]
      else if(h>.60&&y===py+1&&x===px) pixel=soil[0]
    }
    set(trail,x,y,pixel); painted++
  }
  check(painted>0,'Path has no visible pixels')
  return { meadow, trail, image:blit(blit(bitmap(width,height),meadow),trail),validation:{paintedPixels:painted,controlPoints:count,paths:paths.length,rendererRevision:1} }
}
