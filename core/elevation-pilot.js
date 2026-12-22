import { z, int, register } from './registry.js'
import { bitmap, check, color, get, png, set } from './raster.js'
import { naturalMaterialTile } from './natural-shore-art.js'

const S = 32
const xy = z.tuple([int(0,31),int(0,31)])
export const elevationSchema = z.strictObject({
  version: z.literal(1),
  heights: z.array(z.string().regex(/^[0-3]{2,32}$/)).min(2).max(32),
  rise: z.union([z.literal(12),z.literal(18),z.literal(24)]),
  seed: int(0,2147483647),
  ramps: z.array(xy).max(64).default([]),
  rock: z.enum(['granite','sandstone']).default('granite'),
})
const at = (r,x,y) => r.heights[y]?.[x] === undefined ? undefined : +r.heights[y][x]
const key = (x,y) => x + ',' + y
export function elevationRecipe(input) {
  const r = elevationSchema.parse(input)
  check(r.heights.every(row => row.length === r.heights[0].length), 'Elevation rows must share a width')
  const seen = new Set()
  for (const [x,y] of r.ramps) {
    check(!seen.has(key(x,y)), 'Duplicate ramp')
    check(at(r,x,y) !== undefined && at(r,x,y+1) === at(r,x,y)-1, 'Ramp must connect a higher cell to a south neighbor exactly one level lower')
    seen.add(key(x,y))
  }
  return r
}
export function elevationGraph(input) {
  const r = elevationRecipe(input), links = [], ramps = new Set(r.ramps.map(p => key(...p)))
  for (let y=0;y<r.heights.length;y++) for (let x=0;x<r.heights[0].length;x++) {
    for (const [dx,dy] of [[1,0],[0,1]]) {
      const h=at(r,x,y), h2=at(r,x+dx,y+dy)
      if (h2 === undefined) continue
      if (h===h2 || (dy===1 && h===h2+1 && ramps.has(key(x,y)))) links.push([[x,y],[x+dx,y+dy]])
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
export function renderElevation(input) {
  const r=elevationRecipe(input), w=r.heights[0].length,h=r.heights.length,pad=r.rise*3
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
register('terrain.elevation.example','An editable elevation example recipe. South-facing slopes only.',{}, {},()=>({recipe:elevationExample}),'read')
register('terrain.elevation.preview','Render an elevation recipe as a pixel-art PNG and return cardinal travel graph; does not modify the project.',{recipe:elevationSchema},{recipe:elevationExample},(_,{recipe})=>{
  const r=renderElevation(recipe)
  return {recipe:r.recipe,metadata:r.metadata,mimeType:'image/png',fileName:'elevation-preview.png',data:png(r.image).toString('base64')}
},'preview')
