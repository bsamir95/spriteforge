import { createHash } from 'node:crypto'
import { z, int, label, register, result } from './registry.js'
import { bitmap, check, color, get, line, png, set } from './raster.js'
import { naturalGrass } from './waterway-natural-art.js'
import { naturalMaterialTile } from './natural-shore-art.js'

const S = 32
const xy = z.tuple([int(0,31),int(0,31)])
export const elevationSchema = z.strictObject({
  version: z.literal(1),
  heights: z.array(z.string().regex(/^[0-3]{2,32}$/)).min(2).max(32),
  rise: z.union([z.literal(12),z.literal(18),z.literal(24)]),
  seed: int(0,2147483647),
  ramps: z.array(xy).max(64).default([]),
  lateralRamps: z.array(z.strictObject({x:int(0,31),y:int(0,31),direction:z.enum(['east','west'])})).max(64).optional(),
  rock: z.enum(['granite','sandstone']).default('granite'),
  relief: z.literal('organic').optional(),
  artRevision: z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(4)]).optional(),
})
const at = (r,x,y) => r.heights[y]?.[x] === undefined ? undefined : +r.heights[y][x]
const key = (x,y) => x + ',' + y
export function elevationRecipe(input) {
  const r = elevationSchema.parse(input)
  check(!(r.artRevision>=2)||r.relief==='organic','Art revision 2, 3 or 4 requires organic relief')
  check(r.heights.every(row => row.length === r.heights[0].length), 'Elevation rows must share a width')
  const seen = new Set()
  for (const [x,y] of r.ramps) {
    check(!seen.has(key(x,y)), 'Duplicate ramp')
    check(at(r,x,y) !== undefined && at(r,x,y+1) === at(r,x,y)-1, 'Ramp must connect a higher cell to a south neighbor exactly one level lower')
    seen.add(key(x,y))
  }
  for(const {x,y,direction} of r.lateralRamps??[]){
    const dx=direction==='east'?1:-1, h=at(r,x,y)
    check(r.relief==='organic','Lateral ramps require organic relief')
    check(!seen.has(key(x,y)),'Duplicate ramp')
    check(h!==undefined&&at(r,x+dx,y)===h-1&&at(r,x-dx,y)===h,'Lateral ramp needs one-level lower landing and level high approach')
    check((at(r,x,y+1)??0)<=h-1,'Lateral ramp needs an exposed south edge to prevent hidden travel')
    seen.add(key(x,y))
  }
  for(const {x,y,direction} of r.lateralRamps??[]){
    const dx=direction==='east'?1:-1
    check(!seen.has(key(x+dx,y))&&!seen.has(key(x-dx,y)),'Lateral ramp approaches must be ordinary flat cells')
  }
  return r
}
export function elevationConnectors(r){
 return [...r.ramps.map(([x,y])=>({x,y,direction:'south',lowX:x,lowY:y+1})),...(r.lateralRamps??[]).map(({x,y,direction})=>({x,y,direction,lowX:x+(direction==='east'?1:-1),lowY:y}))]
}
export function elevationGraph(input) {
  const r = elevationRecipe(input), links = [], ramps = new Set(r.ramps.map(p => key(...p)))
  const lateral=new Map(elevationConnectors(r).filter(c=>c.direction!=='south').map(c=>[key(c.x,c.y),c]))
  for (let y=0;y<r.heights.length;y++) for (let x=0;x<r.heights[0].length;x++) {
    for (const [dx,dy] of [[1,0],[0,1]]) {
      const h=at(r,x,y), h2=at(r,x+dx,y+dy)
      if (h2 === undefined) continue
      const c=lateral.get(key(x,y)), c2=lateral.get(key(x+dx,y+dy))
      if(c||c2){
       if(dy)continue
       const lateralLink=(a,b)=>a&&(a.lowX===b||2*a.x-a.lowX===b)
       if(lateralLink(c,x+dx)||lateralLink(c2,x))links.push([[x,y],[x+dx,y+dy]])
      }else if (h===h2 || (dy===1 && h===h2+1 && ramps.has(key(x,y)))) links.push([[x,y],[x+dx,y+dy]])
    }
  }
  return { connectivity:'cardinal', width:r.heights[0].length,height:r.heights.length,links }
}
const tint=(c,n)=>[...c.slice(0,3).map(v=>Math.min(255,Math.max(0,v+n))),255]
const granite=['#48493e','#595946','#6d6955','#817a5f','#93896d','#aba184'].map(color)
const sandstone=['#654c37','#795b40','#906b49','#a47e54','#ba9063','#cba776'].map(color)
const soil=['#72583a','#856444','#9c7951','#b18c60'].map(color)
function hash(n) { n=Math.imul(n^(n>>>16),0x45d9f3b); n=Math.imul(n^(n>>>16),0x45d9f3b); return (n^(n>>>16))>>>0 }
function stonePixel(x,d,total,r) {
  const ramp=r.rock==='sandstone'?sandstone:granite
  const stratum=d+Math.round(2*Math.sin(x/17)+1.1*Math.sin(x/7))
  const band=Math.floor(stratum/7)
  const block=Math.floor((x+((band%2)*7))/13)
  const n=hash(block*917+band*183+r.seed)
  const crease=((stratum%7)+7)%7===6
  const edge=((x + (band%2)*7 + Math.floor(d/4))%17+17)%17
  const tone=d<2?1:d>=total-2?0:crease?1:edge===0&&n%3===0?1:edge===1&&n%3===0?4:2+n%3
  return ramp[tone]
}
// Faceted pixel clusters follow the exposed face, with a darker basal
// contact and coherent sediment joints. No change to projection or geometry.
function facetedStone(x,d,total,r) {
  const ramp=r.rock==='sandstone'?sandstone:granite
  if(d<2)return ramp[1]
  if(d>=total-2)return ramp[0]
  const stratum=d+Math.round(1.6*Math.sin(x/15)+1.5*Math.sin(x/8))
  const band=Math.floor(stratum/8), offset=hash(band*149+r.seed)%17
  const shift=x+offset+Math.floor(d/4)
  const block=Math.floor(shift/17),fract=((shift%17)+17)%17,n=hash(block*917+band*183+r.seed)
  const depth=((stratum%8)+8)%8
  if(depth===7)return ramp[1]
  if(fract===0&&n%5!==0)return ramp[1]
  if(fract<=2&&n%5!==0)return ramp[4]
  if(depth===0&&n%3===0)return ramp[4]
  if(depth>=5&&n%2===0)return ramp[2]
  return ramp[2+n%3]
}
// Reconstructed cool, massive rock faces: large slanted planes rather than
// masonry courses. A coherent world-space fracture field spans adjacent cells;
// no repeating 8px bricks or per-pixel random speckles.
const rockPlanes={
  granite:['#354348','#465660','#536777','#607685','#708796','#8499a4','#9badb4'].map(color),
  sandstone:['#584233','#70513b','#896445','#9e7650','#b48b61','#c69c72','#d4ae83'].map(color)
}
function sculptedFace(x,y,d,total,r,grassTop,retaining){
  const p=rockPlanes[r.rock]
  const t=total>1?d/(total-1):1
  // Broken clumps overhang the face; thin irregular gaps reveal the stone.
  const lip=hash(Math.floor(x/7)*153+Math.floor(y/13)*977+r.seed)%11
  const moss=hash(Math.floor(x/3)*311+Math.floor(y/9)*81+r.seed)%9
  if(total>=3&&d===0&&(lip>1||moss>3))return tint(grassTop,lip<4?7:lip<8?35:17)
  if(total>=9&&d===1&&lip>7)return tint(grassTop,moss<4?-8:9)
  if(total>=15&&d===2&&lip===10&&moss>4)return tint(grassTop,-18)
  // Large skewed slabs, staggered irregularly in continuous world coordinates.
  // Each plate has an asymmetric oblique face rather than rectangular masonry.
  const u=x+Math.floor(d*(.79+.23*Math.sin(x/68+r.seed)))+Math.floor(3*Math.sin(y/31+x/62))
  const base=Math.floor(u/38)
  let closest=Infinity,second=Infinity,site=0,siteIndex=0
  for(let i=base-1;i<=base+1;i++){
    const h=hash(i*1193+r.seed),center=i*38+7+h%25+Math.floor(d*((h%7)-3)*.06)
    const dist=Math.abs(u-center)
    if(dist<closest){second=closest;closest=dist;site=center;siteIndex=i}
    else if(dist<second)second=dist
  }
  const h=hash(siteIndex*113+r.seed),k=u-site
  let tone=3+(h%3)-1
  const shoulder=-5+h%9
  if(k<shoulder)tone++
  else if(k>11+(h%8))tone--
  // Sparse major fissures follow the slanted boundary, not a row/column grid.
  if(second-closest<2.4&&h%4!==0)tone=k<0?5:1
  // Short diagonal breaks occur only inside some plates; no continuous shelf.
  const cut=total*(.37+(h%7)*.04)+(h%2===0?k:-k)*.55
  if(total>=9&&h%3!==0&&Math.abs(k)<10+(h%7)){
    const dist=d-cut
    if(dist>=-1.2&&dist<.1)tone=Math.max(tone,5)
    else if(dist>=.1&&dist<1.6)tone=Math.min(tone,2)
    else if(dist>1.6)tone--
  }
  if(d<3)tone=Math.min(tone+1,6)
  // Locally interrupted basal shade, with exposed brighter chipped planes.
  const basal=2+hash(Math.floor(x/6)*199+Math.floor(y/13)*121+r.seed)%4
  if(t>.78)tone--
  if(total>=8&&d>=total-basal)tone-=h%4===0?0:1
  if(d===total-1)tone=Math.min(tone,moss<4?0:2)
  if(retaining)tone=Math.max(1,Math.min(4,tone-1))
  return p[Math.max(0,Math.min(6,tone))]
}
// Revision four: quieter stratified cliff faces and coherent compacted earth.
// Shapes remain unchanged: shading is confined to existing face/slope/apron
// pixels, so map projection and permitted movement do not become decorative
// guesses. The lighting is consistently from upper left.
const trackColors=['#68523d','#785e45','#8f7451','#9a805b','#a58860'].map(color)
const blend=(a,b,t)=>[...a.slice(0,3).map((v,i)=>Math.round(v*(1-t)+b[i]*t)),255]
function gradeTread(x,y,along,across,seed,grassTop,dir){
 const center=16+Math.round(1.5*Math.sin(along/8+seed%7)*Math.sin(along*Math.PI/31))
 const width=5.8+2.4*Math.sin(along*Math.PI/31)+.95*Math.sin(along/6+seed%9)*Math.sin(along*Math.PI/31)
 const d=Math.abs(across-center),grain=hash(Math.floor(x/3)*719+Math.floor(y/3)*313+seed)
 const broad=hash(Math.floor(x/9)*31+Math.floor(y/7)*97+seed)
 const rim=width+.8*(broad%3-1)
 if(d>rim+1)return grassTop
 if(d>rim-.5)return blend(grassTop,trackColors[1],.37)
 if(d>rim-2)return blend(grassTop,trackColors[across<center?2:0],.8)
 const lit=dir==='west'?along>12:along<21
 let tone=lit?3:2
 if(grain%9===0)tone++
 if(grain%13===0)tone--
 if(broad%7===0)tone=Math.max(1,tone-1)
 return trackColors[Math.max(1,Math.min(4,tone))]
}
function gradeFace(x,y,d,total,r,grassTop,retaining){
 const p=rockPlanes[r.rock],t=total>1?d/(total-1):1
 const lip=hash(Math.floor(x/6)*313+Math.floor(y/17)*31+r.seed)%10
 const moss=hash(Math.floor(x/3)*211+Math.floor(y/9)*911+r.seed)%11
 if(total>=3&&d===0&&lip!==0)return tint(grassTop,lip>4?32:15)
 if(total>=7&&d===1&&lip>2)return tint(grassTop,moss>5?18:-5)
 if(total>=10&&d===2&&lip>5)return tint(grassTop,-9)
 if(retaining&&total>=12&&d<4+(lip%2)&&lip>4)return tint(grassTop,-15)
 // Fractures vary across a large coherent band; some lean, some are nearly
 // vertical, and only some have a short bright cleavage edge.
 const phase=r.seed%71,lean=.35+.59*Math.sin(x/53+y/71+phase)
 const u=x+d*lean+3*Math.sin(x/21+y/31+phase)
 const base=Math.floor(u/34)
 let closest=Infinity,second=Infinity,site=0,siteIndex=0
 for(let i=base-1;i<=base+1;i++){
  const n=hash(i*1019+Math.floor(y/48)*37+r.seed)
  const center=i*34+5+n%24+d*((n%7)-3)*.055
  const dist=Math.abs(u-center)
  if(dist<closest){second=closest;closest=dist;site=center;siteIndex=i}
  else if(dist<second)second=dist
 }
 const n=hash(siteIndex*113+r.seed),k=u-site
 let tone=3+(n%3)-1
 if(k<-5+n%5)tone++
 else if(k>8+n%9)tone--
 if(second-closest<2&&n%4!==1)tone=k<0?tone+1:tone-1
 const cut=total*(.4+(n%7)*.035)+.28*k+2*Math.sin(x/13+phase)
 if(total>=9&&n%3!==1&&Math.abs(k)<8+(n%8)){
  const gap=d-cut
  if(gap>=-1.0&&gap<.1)tone++
  if(gap>=.1&&gap<1.6)tone--
  if(gap>1.6&&n%3===0)tone--
 }
 if(d<3+(lip%2))tone++
 if(t>.72)tone--
 if(d>=total-(2+moss%3))tone--
 if(d===total-1)tone=Math.min(tone,moss<4?0:1)
 if(retaining)tone=Math.max(1,Math.min(3,tone-1))
 return p[Math.max(0,Math.min(6,tone))]
}
// Sample nested bilinear level sets in world space; every tile center remains
// on its declared level. Protected connectors retain exact cell boundaries.
export function organicElevationField(input) {
  const r=elevationRecipe(input), w=r.heights[0].length*S,h=r.heights.length*S
  const protectedCells=new Set(elevationConnectors(r).flatMap(c=>[key(c.x,c.y),key(c.lowX,c.lowY),...(c.direction==='south'?[]:[key(2*c.x-c.lowX,c.y)])]))
  const levels=new Uint8Array(w*h)
  const sample=(x,y)=>at(r,Math.max(0,Math.min(w/S-1,x)),Math.max(0,Math.min(h/S-1,y)))
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const cx=x>>5,cy=y>>5, original=at(r,cx,cy)
    if(protectedCells.has(key(cx,cy)) || (Math.abs((x%S)-16)<5 && Math.abs((y%S)-16)<5)) {
      levels[y*w+x]=original;continue
    }
    // Smooth bounded shifts change natural edges without creating per-pixel noise.
    const phase=r.seed%251
    const u=(x+0.5+2.7*Math.sin(y/17+phase)+1.3*Math.sin((x+y)/11+phase))/S-.5
    const v=(y+0.5+2.7*Math.sin(x/19+phase)+1.3*Math.sin((x-y)/13+phase))/S-.5
    const i=Math.floor(u),j=Math.floor(v), a=u-i,b=v-j
    let level=0
    for(let k=1;k<=3;k++) {
      const weight=(sample(i,j)>=k?(1-a)*(1-b):0)+(sample(i+1,j)>=k?a*(1-b):0)
        +(sample(i,j+1)>=k?(1-a)*b:0)+(sample(i+1,j+1)>=k?a*b:0)
      if(weight>=.5) level=k
    }
    levels[y*w+x]=level
  }
  return {width:w,height:h,levels}
}
// Canonical projected grade: old south formula remains pixel-identical.
export function organicGrade(r,field){
 const {width:w,height:h,levels}=field
 const connectors=new Map(elevationConnectors(r).map(c=>[key(c.x,c.y),c.direction]))
 return (x,y)=>{
  if(y>=h)return 0
  const level=levels[y*w+x],dir=connectors.get(key(x>>5,y>>5))
  const progress=dir==='south'?(y%S)/S:dir==='east'?(x%S)/S:dir==='west'?(S-1-x%S)/S:0
  return dir?Math.round((level-progress)*r.rise):level*r.rise
 }
}
function renderOrganic(r) {
  const field=organicElevationField(r),{width:w,height:h,levels}=field,pad=r.rise*3
  const refined=r.artRevision>=2
  const image=bitmap(w,h+pad), ramps=new Map(elevationConnectors(r).map(c=>[key(c.x,c.y),c.direction]))
  const grass=Array.from({length:8},(_,v)=>naturalMaterialTile('grass',S,r.seed,v))
  const lvl=(x,y)=>x<0||y<0||x>=w||y>=h?undefined:levels[y*w+x]
  const grade=organicGrade(r,field)
  const anchors=[]
  // Extend the grade's visible tread onto a short portion of both landings.
  // The apron is purely surface art; height and graph remain unchanged.
  const aprons=new Map()
  for(const c of elevationConnectors(r).filter(c=>c.direction!=='south')){
    const dx=c.direction==='east'?1:-1
    for(const [ax,high] of [[c.x-dx,true],[c.lowX,false]]){
      const k=key(ax,c.y)
      if(!aprons.has(k))aprons.set(k,[])
      aprons.get(k).push({dx,high})
    }
  }
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const level=lvl(x,y), cx=x>>5,cy=y>>5,px=x%S,py=y%S, slope=ramps.get(key(cx,cy))
    const sy=pad+y-grade(x,y), nextGrade=grade(x,y+1)
    const g=grass[hash(cx*17+cy*791+r.seed)%grass.length]
    let c=tint(refined?naturalGrass(x,y,r.seed):get(g,px,py),level*(refined?8:13))
    const west=lvl(x-1,y)??level,east=lvl(x+1,y)??level,north=lvl(x,y-1)??level,south=lvl(x,y+1)??0
    if(west<level||north<level) c=tint(c,10)
    if(east<level||south<level) c=tint(c,-30)
    if(refined&&(lvl(x,y+2)??level)<level&&!slope)c=tint(c,-10)
    if(refined&&(lvl(x,y-5)??level)>level&&!slope)c=tint(c,-8)
    if(!slope && (lvl(x,y-3)??level)>level) c=tint(c,-18)
    if(slope&&r.artRevision===4){
      const along=slope==='south'?py:slope==='east'?px:S-1-px,across=slope==='south'?px:py
      c=gradeTread(x,y,along,across,r.seed,c,slope)
    }else if(slope) {
      const along=slope==='south'?py:slope==='east'?px:S-1-px,across=slope==='south'?px:py
      const mid=16+Math.round((slope==='south'?2:1)*Math.sin(along/10)), half=slope==='south'?10+Math.floor(along/18):12+Math.floor(along/22),d=Math.abs(across-mid)
      if(d<half)c=soil[1+(along<21?1:0)+(hash(Math.floor(x/7)+Math.floor(y/6)*179+r.seed)%9===0?1:0)]
      if(slope!=='south'&&d<half){
        // Gentle stepped earth tones across the grade, darker shoulder and
        // occasional little embedded stones without a repeating ladder.
        const patch=hash(Math.floor(along/5)*119+Math.floor(across/5)*571+r.seed)
        c=soil[along<10?2:along<23?1:0]
        if(d>=half-2)c=soil[0]
        else if(patch%11===0)c=soil[3]
      }
      if(refined&&d<half&&hash(Math.floor(x/3)+Math.floor(y/2)*571+r.seed)%23===0)c=soil[0]
      else if(d===half)c=tint(c,-19)
      else if(d===half+1)c=tint(c,9)
    }
    if(!slope)for(const apron of aprons.get(key(cx,cy))??[]){
      const near=apron.dx===1?(apron.high?S-1-px:px):(apron.high?px:S-1-px)
      const d=Math.abs(py-16), half=Math.max(0,12-Math.floor(near*0.55))
      const rim=12+hash(Math.floor(y/4)*177+r.seed)%3
      if(near<rim&&d<half){
        const colorIndex=apron.high?2:0
        if(r.artRevision===4){
          const density=Math.max(.22,Math.min(.92,(half-d)*.22+(rim-near)*.035))
          c=blend(c,trackColors[colorIndex===2?3:2],density)
        }else c=soil[d>=half-2?0:hash(Math.floor(x/3)+Math.floor(y/3)*917+r.seed)%11===0?3:colorIndex]
      }else if(near<rim&&d===half)c=tint(c,-16)
    }
    set(image,x,sy,c)
    const drop=Math.max(0,grade(x,y)-nextGrade)
    const nextRamp=ramps.get(key(cx,(y+1)>>5)),retaining=(y%S===S-1)&&(nextRamp==='east'||nextRamp==='west')
    for(let d=0;d<drop;d++) {
      let face=slope==='south'?c:r.artRevision===4?gradeFace(x,y,d,drop,r,c,retaining):r.artRevision===3?sculptedFace(x,y,d,drop,r,c,retaining):refined?facetedStone(x,d,drop,r):stonePixel(x,d,drop,r)
      if((r.artRevision??1)<3&&slope!=='south'&&d===0&&hash(Math.floor(x/4)+r.seed+y*113)%3===0) face=tint(get(g,px,py),-26)
      set(image,x,sy+1+d,face)
    }
  }
  for(let y=0;y<h/S;y++)for(let x=0;x<w/S;x++) {
    const px=x*S+16,py=y*S+16
    anchors.push({x,y,level:at(r,x,y),pixel:[px,pad+py-grade(px,py)]})
  }
  return {recipe:r,image,metadata:{tileSize:S,originY:pad,...elevationGraph(r),anchors,rendering:r.lateralRamps?.length?'organic-cardinal-east-west-south-projected-raster':'organic-south-face-projected-raster'}}
}
export function renderElevation(input) {
  const r=elevationRecipe(input)
  if(r.relief==='organic') return renderOrganic(r)
  const w=r.heights[0].length,h=r.heights.length,pad=r.rise*3
  const image=bitmap(w*S,h*S+pad)
  const ramps = new Set(r.ramps.map(p=>key(...p)))
  const grass = Array.from({length:8},(_,v)=>naturalMaterialTile('grass',S,r.seed,v))
  const anchors=[]
  // Back-to-front projected rows, upper surface then visible south face.
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const level=at(r,x,y), south=at(r,x,y+1)??0, north=at(r,x,y-1)??level
    const ox=x*S,oy=pad+y*S-level*r.rise
    const ramp=ramps.has(key(x,y)), extra=ramp?r.rise:0
    const g=grass[hash(x*17+y*791+r.seed)%grass.length]
    const west=at(r,x-1,y)??level,east=at(r,x+1,y)??level
    for(let py=0;py<S+extra;py++) for(let px=0;px<S;px++) {
      const gy=Math.floor(py*S/(S+extra))
      let c=tint(get(g,px,gy),level*13)
      // Top contours follow only real height boundaries, never the tile grid.
      const fringe=(coord,along)=> 2+hash(Math.floor(along/5)+r.seed+coord*191)%3
      if(level>west && px<fringe(x,oy+py)) c=tint(c,px===0?-34:18)
      if(level>east && S-1-px<fringe(x+1,oy+py)) c=tint(c,px===S-1?-37:-18)
      if(level>north && py<fringe(y,ox+px)) c=tint(c,py===0?-27:18)
      if(west>level && px<3) c=tint(c,-(3-px)*5)
      if(east>level && px>=S-3) c=tint(c,-(px-S+4)*3)
      if(north>level && py<6) c=tint(c,-Math.round((6-py)*6))
      if(level>south && !ramp && py>=S-4) {
        const lip=1+hash(Math.floor((ox+px)/4)+r.seed+y*911)%3
        if(py>=S-lip) c=tint(c,-25)
      }
      if(ramp) {
        const mid=16+Math.round(2*Math.sin(py/13))
        const half=9+Math.floor(py/18)
        const d=Math.abs(px-mid)
        if(d<=half-1) c=soil[(py>35?1:2)+(hash(Math.floor((ox+px)/8)+Math.floor((oy+py)/6)*179+r.seed)%7===0?1:0)]
        else if(d===half) c=tint(c,-18)
        else if(d===half+1) c=tint(c,10)
        if(d<half && py<2) c=tint(c,-9)
      }
      set(image,ox+px,oy+py,c)
    }
    const drop=Math.max(0,level-south)*r.rise
    if(!ramp) for(let d=0;d<drop;d++) for(let px=0;px<S;px++) {
      let c=stonePixel(ox+px,d,drop,r)
      if(d===0 && hash(Math.floor((ox+px)/4)+r.seed+y*113)%3===0) c=tint(get(g,px,31),-26)
      set(image,ox+px,oy+S+d,c)
    }
    anchors.push({x,y,level,pixel:[ox+16,oy+16+(ramp?Math.floor(extra/2):0)]})
  }
  return { recipe:r,image,metadata:{tileSize:S,originY:pad,...elevationGraph(r),anchors,rendering:'south-face-projected-raster'} }
}
export const elevationExample = Object.freeze({
  version:1, rise:24,seed:73,rock:'granite',
  heights:['00000000000000','00011111110000','00111111111000','00112222111100','00112222211100','01112222211110','01111222111110','01111111111100','00111111111000','00011111000000','00000000000000','00000000000000'],
  ramps:[[6,6],[6,9]],
})
export const elevationStrokeSchema = z.strictObject({
  kind:z.enum(['height','erase','ramp','remove-ramp']),
  points:z.array(xy).min(1).max(400),
  radius:int(0,2).default(0),
  selection:z.enum(['stroke','fill']).default('stroke'),
  height:int(0,3).optional(),
  direction:z.enum(['south','east','west']).optional(),
})
// One stroke is an in-memory recipe transaction, with validation only after
// every selected cell has been changed. No project write and no partial result.
export function editElevationStroke(input,strokeInput) {
  const r=elevationRecipe(input),s=elevationStrokeSchema.parse(strokeInput)
  const w=r.heights[0].length,h=r.heights.length
  const inside=(x,y)=>x>=0&&y>=0&&x<w&&y<h
  check(s.points.every(p=>inside(...p)),'Stroke point outside elevation map')
  check(s.kind==='height' ? s.height!==undefined : s.height===undefined,'Only the height brush accepts a height')
  const rampEdit=s.kind==='ramp'||s.kind==='remove-ramp'
  check(!s.direction||s.kind==='ramp','Only ramp brush accepts direction')
  check(!rampEdit||(s.radius===0&&s.selection==='stroke'),'Ramp editing needs stroke selection and radius zero')
  check(s.selection!=='fill'||(s.points.length===1&&s.radius===0),'Fill needs one point and radius zero')
  const selected=new Set()
  const add=(x,y)=>{if(inside(x,y))selected.add(y*w+x)}
  if(s.selection==='fill') {
    const [x,y]=s.points[0],base=at(r,x,y),queue=[y*w+x]
    add(x,y)
    for(let i=0;i<queue.length;i++){
      const n=queue[i],cx=n%w,cy=Math.floor(n/w)
      for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
        const nx=cx+dx,ny=cy+dy,k=ny*w+nx
        if(inside(nx,ny)&&!selected.has(k)&&at(r,nx,ny)===base){add(nx,ny);queue.push(k)}
      }
    }
  } else {
    const stamp=(x,y)=>{
      for(let dy=-s.radius;dy<=s.radius;dy++)for(let dx=-s.radius;dx<=s.radius;dx++)if(dx*dx+dy*dy<=s.radius*s.radius)add(x+dx,y+dy)
    }
    stamp(...s.points[0])
    for(let i=1;i<s.points.length;i++) line(...s.points[i-1],...s.points[i],stamp)
  }
  const rows=r.heights.map(row=>[...row]),ramps=new Map(r.ramps.map(p=>[key(...p),p])),lateral=new Map((r.lateralRamps??[]).map(p=>[key(p.x,p.y),p]))
  let changed=0
  for(const n of [...selected].sort((a,b)=>a-b)){
    const x=n%w,y=Math.floor(n/w),k=key(x,y)
    if(s.kind==='ramp'){if(!ramps.has(k)&&!lateral.has(k)){if(s.direction&&s.direction!=='south')lateral.set(k,{x,y,direction:s.direction});else ramps.set(k,[x,y]);changed++}}
    else if(s.kind==='remove-ramp'){if(ramps.delete(k)||lateral.delete(k))changed++}
    else {
      const level=String(s.kind==='erase'?0:s.height)
      if(rows[y][x]!==level){rows[y][x]=level;changed++}
    }
  }
  const recipe=elevationRecipe({...r,heights:rows.map(row=>row.join('')),ramps:[...ramps.values()],...(r.lateralRamps||lateral.size?{lateralRamps:[...lateral.values()]}:{})})
  return {recipe,selectedCells:selected.size,changedCells:changed}
}
function previewElevation(recipe) {
  const r=renderElevation(recipe),bytes=png(r.image)
  return {recipe:r.recipe,metadata:r.metadata,mimeType:'image/png',fileName:'elevation-preview.png',data:bytes.toString('base64'),fingerprint:createHash('sha256').update(bytes).digest('hex')}
}
register('terrain.elevation.example','An editable elevation example recipe. South-facing slopes only.',{}, {},()=>({recipe:elevationExample}),'read')
register('terrain.elevation.preview','Render an elevation recipe as a pixel-art PNG and return cardinal travel graph; does not modify the project.',{recipe:elevationSchema},{recipe:elevationExample},(_,{recipe})=>previewElevation(recipe),'preview')
register('terrain.elevation.stroke','Preview an atomic height, erase, ramp or remove-ramp brush stroke; connected 4-neighbor fill for height and erase. Invalid ramp edits reject the entire stroke.',{recipe:elevationSchema,stroke:elevationStrokeSchema},{recipe:elevationExample,stroke:{kind:'height',height:1,points:[[2,2],[3,2]]}},(_,{recipe,stroke})=>{
  const edited=editElevationStroke(recipe,stroke)
  return {...previewElevation(edited.recipe),selectedCells:edited.selectedCells,changedCells:edited.changedCells}
},'preview')

register('terrain.elevation.save','Save a reviewed elevation PNG as an independently editable raster draft. The recipe is retained as provenance, not a live scene graph.',
  {recipe:elevationSchema,name:label.default('Elevation raster'),fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},
  {recipe:elevationExample,name:'Elevation raster'},({p,store},args)=>{
    check(args.expectedVersion!==undefined,'Preview the elevation before saving')
    const r=renderElevation(args.recipe), fingerprint=createHash('sha256').update(png(r.image)).digest('hex')
    check(args.fingerprint===fingerprint,'Elevation pixels changed; preview again','CONFLICT')
    const a=store.add(p,args.name,'Terrain',[{name:'Elevation raster',image:r.image}],{
      source:'Elevation raster', description:'Editable flattened raster; elevation recipe is provenance only.',
      elevationSource:{recipe:r.recipe,fingerprint},
    })
    return {...result(a),metadata:r.metadata}
  })
