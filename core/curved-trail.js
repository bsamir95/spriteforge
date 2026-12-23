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
  const {width,height,seed=37,paths,rendererRevision=1}=recipe
  check(rendererRevision===1||rendererRevision===2||rendererRevision===3,'Unsupported curved trail renderer revision')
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
  const natural=rendererRevision===3
  const refined=rendererRevision>=2
  const mix=(a,b,t)=>snap(blend(a,b,t).map(Math.round))
  const turf=[mix(grass[1],grass[0],.24),grass[1],mix(grass[1],grass[2],.28)]
  const dirt=[mix(soil[1],soil[0],.25),soil[1],mix(soil[1],soil[2],.38),mix(soil[1],soil[2],.72)]
  const dust=mix(soil[2],soil[3],.3)
  const dirtEdge=mix(soil[1],soil[0],.56)
  const grassShadow=mix(grass[1],grass[0],.65)
  const grassLight=mix(grass[2],grass[3],.25)
  if(refined) {
    // Quiet world-space clusters; continuous long-wave color variation breaks
    // the inherited 32px tile-grid rhythm. No tiny uncorrelated noise.
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      const t=field(x,y,39,seed+91)*.8+field(x,y,13,seed+51)*.2
      set(meadow,x,y,turf[t<.37?0:t>.64?2:1])
    }
    const tufts=[[[0,0],[-1,0],[-1,-1],[0,-1],[1,-2]],[[0,0],[1,0],[0,-1],[0,-2],[2,-1]],[[0,0],[-1,0],[0,-1],[1,-1],[2,-2]]]
    for(let gy=0;gy<Math.ceil(height/11);gy++) for(let gx=0;gx<Math.ceil(width/12);gx++) {
      const x=gx*12+2+Math.floor(hash(gx,gy,seed+11)*8),y=gy*11+2+Math.floor(hash(gx,gy,seed+12)*7)
      if(x>=width||y>=height) continue
      const edge=distance[y*width+x]
      const near=edge>-8&&edge<0
      if(edge>=0||hash(gx,gy,seed+15)>(near?.93:.65)) continue
      const shape=tufts[Math.floor(hash(gx,gy,seed+33)*tufts.length)]
      for(const [i,[dx,dy]] of shape.entries()) {
        set(meadow,x+dx,y+dy,i<2?grassShadow:i===4?grassLight:grass[2])
      }
    }
  }
  // Natural dry earth is a compacted material, not an outlined tube. The
  // same signed-distance coverage remains unchanged; internal color clusters
  // break the visual edge and avoid visibly repeated round end caps.
  const dry=[mix(soil[1],soil[2],.22),mix(soil[1],soil[2],.81),mix(soil[2],soil[3],.08),mix(soil[2],soil[3],.40)]
  const worn=mix(soil[3],dry[2],.46), loam=mix(dry[0],grass[2],.44)
  const verge=mix(grass[2],dry[0],.19),green=mix(grass[1],grass[2],.72)
  let painted=0
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    let d=distance[y*width+x]
    if(d<-4) continue
    // Edge variation lives in world coordinates, not in the tile mask.
    d+=(field(x,y,12,seed+13)-.5)*4+(field(x,y,4,seed+29)-.5)*1.3
    if(d<0) continue
    let pixel
    if(natural) {
      const wear=field(x,y,22,seed+107)*.58+field(x,y,6,seed+131)*.42
      pixel=dry[wear>.69?3:wear>.43?2:1]
      const border=field(x,y,7,seed+103)*.7+field(x,y,3,seed+117)*.3
      // Existing signed-distance gradient is a local inward normal, so
      // upper-left lighting gives irregular shade only on the lower/right
      // shoulder. This is a color treatment, never a coverage change.
      const dx=distance[y*width+Math.min(width-1,x+1)]-distance[y*width+Math.max(0,x-1)]
      const dy=distance[Math.min(height-1,y+1)*width+x]-distance[Math.max(0,y-1)*width+x]
      const shadowSide=dx+dy<-.55
      if(d<2.4&&shadowSide&&border>.28)pixel=mix(pixel,soil[0],.32)
      else if(d<1.6&&!shadowSide&&border>.67)pixel=mix(pixel,soil[3],.28)

      // Short grass incursions hug only the edge. No continuous dark rim.
      if(d<.85&&border>.48) pixel=border>.61?green:verge
      else if(d<1.7&&border>.60)pixel=loam
      else if(d<1.1&&border<.38)pixel=dry[0]
      // Rare 2–4px chips in loose groups; the compact central tread stays quiet.
      const cx=Math.floor(x/7),cy=Math.floor(y/6)
      const px=cx*7+1+Math.floor(hash(cx,cy,seed+118)*5)
      const py=cy*6+1+Math.floor(hash(cx,cy,seed+121)*4)
      const chip=hash(cx,cy,seed+117)
      if(d>1.5&&chip>.42&&y===py&&x>=px&&x<=px+(chip>.86?2:1))pixel=worn
      else if(d>1.5&&chip>.57&&y===py+1&&x===px)pixel=dry[0]
    } else if(refined) {
      if(d<1.25) pixel=field(x,y,5,seed+3)>.52?grassShadow:dirtEdge
      else if(d<3.2) pixel=field(x,y,8,seed+19)>.61?dirt[1]:dirt[0]
      else {
        // A low-contrast wear field and staggered pebble strokes; never
        // blanket the entire road in a high contrast random blotch.
        const tone=field(x,y,21,seed+7)*.65+field(x,y,6,seed+31)*.35
        pixel=dirt[tone>.72?3:tone>.48?2:1]
        const cx=Math.floor(x/8),cy=Math.floor(y/7)
        const px=cx*8+2+Math.floor(hash(cx,cy,seed+18)*4)
        const py=cy*7+1+Math.floor(hash(cx,cy,seed+21)*4)
        const chip=hash(cx,cy,seed+17)
        if(chip>.65&&y===py&&x>=px&&x<=px+(chip>.86?2:1)) pixel=dust
        else if(chip>.78&&y===py+1&&x===px) pixel=dirt[0]
      }
    } else if(d<1.3) {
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
  return { meadow, trail, image:blit(blit(bitmap(width,height),meadow),trail),validation:{paintedPixels:painted,controlPoints:count,paths:paths.length,rendererRevision} }
}
