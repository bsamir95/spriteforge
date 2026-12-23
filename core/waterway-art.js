import { bitmap, check, color, get, set } from './raster.js'
import { naturalMaterialTile } from './natural-shore-art.js'
import { buildWaterwayBridges } from './waterway-bridge.js'
import { naturalGrass,naturalBank,naturalWater,naturalWaterwayPalette } from './waterway-natural-art.js'
import { terrainSurfaceChoice } from './terrain.js'
const tones = {
  grass: ['#48633a','#587a44','#62874b','#739453'],
  water: ['#254c61','#2c586b','#326474','#487b85'],
}
const palette = ['#344d30','#48633a','#587a44','#62874b','#739453','#829f5e','#94aa6c','#526f3d','#5e8047',
  '#716447','#95845a','#af9c6b','#718d80','#4c8b87','#397480','#254c61','#2c586b','#326474','#487b85']
const profile = { locked:true,palette,materials:tones }
const rgba = Object.fromEntries(palette.map(h=>[h,color(h)]))
const c = h=>rgba[h]
const clamp = (n,lo,hi)=>Math.max(lo,Math.min(hi,n))
function interpolate(a,b,c,d,t) {
  return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
}
function samples(points, closed) {
  // Sample a Catmull-Rom local cubic at a bounded 4px spacing; clamp widths
  // to the two adjacent anchors so the river cannot overshoot its authored range.
  const count=points.length, at=i=>points[closed?(i+count)%count:clamp(i,0,count-1)]
  const result=[]
  for(let i=0;i<(closed?count:count-1);i++){
    const a=at(i-1), b=at(i), c=at(i+1), d=at(i+2)
    const steps=Math.max(1,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/4))
    for(let k=0;k<steps;k++){
      const t=k/steps
      const p=[interpolate(a[0],b[0],c[0],d[0],t),interpolate(a[1],b[1],c[1],d[1],t)]
      if(b.length===3)p.push(b[2]+(c[2]-b[2])*t)
      result.push(p)
    }
  }
  result.push(closed ? result[0] : points[count-1])
  return result
}
function segment(a,b) {
  const dx=b[0]-a[0],dy=b[1]-a[1]
  const len2=dx*dx+dy*dy
  const margin=Math.max(a[2]??0,b[2]??0)/2+12
  return {a,b,dx,dy,len2,minX:Math.min(a[0],b[0])-margin,maxX:Math.max(a[0],b[0])+margin,
    minY:Math.min(a[1],b[1])-margin,maxY:Math.max(a[1],b[1])+margin}
}
function segmentDistance(s,x,y) {
  const {a,b,dx,dy,len2}=s
  const t=len2?clamp(((x-a[0])*dx+(y-a[1])*dy)/len2,0,1):0
  return {distance:Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t),radius:(a[2]+(b[2]-a[2])*t)/2}
}
function prepare(recipe) {
  const all=recipe.rivers.flatMap(p=>p)
  for(const p of [...all,...recipe.lakes.flat()]) check(p[0]>=-128&&p[0]<=recipe.width+128&&p[1]>=-128&&p[1]<=recipe.height+128,'Waterway anchors outside allowed margin')
  const rivers=recipe.rivers.flatMap(points=>{
    for(let i=1;i<points.length;i++)check(Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])>=2,'Consecutive river anchors too close')
    const sampled=samples(points,false)
    return sampled.slice(1).map((p,i)=>segment(sampled[i],p))
  })
  const lakes=recipe.lakes.map(points=>{
    for(let i=0;i<points.length;i++)check(Math.hypot(points[i][0]-points[(i+1)%points.length][0],points[i][1]-points[(i+1)%points.length][1])>=2,'Consecutive lake anchors too close')
    // Polygon winding is not important (even/odd); reject tiny or degenerate rings.
    const area=Math.abs(points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+p[0]*q[1]-q[0]*p[1]},0))/2
    check(area>=64,'Lake ring must enclose an area')
    const p=samples(points,true)
    check(p.length < 2000,'Lake perimeter is too complex')
    return p.slice(1).map((q,i)=>segment(p[i],q))
  })
  check(rivers.length+lakes.reduce((n,p)=>n+p.length,0)<=2500,'Waterway contour is too complex')
  const rows=Array.from({length:recipe.height},(_,row)=>{
    const y=row+.5
    const river=rivers.filter(s=>y>=s.minY&&y<=s.maxY)
    const lake=lakes.map(ring=>({
      near:ring.filter(s=>y>=s.minY&&y<=s.maxY),
      crossings:ring.filter(s=>(s.a[1]>y)!==(s.b[1]>y)).map(s=>(s.b[0]-s.a[0])*(y-s.a[1])/(s.b[1]-s.a[1])+s.a[0])
    }))
    return {rivers:river,lakes:lake}
  })
  return rows
}
const noise=(x,y,seed)=>1.6*Math.sin(x*.065+y*.10+seed*.17)+.65*Math.sin(x*.23-y*.21+seed*.13)+.35*Math.sin(x*.43+y*.36)
function field(x,y,{rivers,lakes}) {
  let best=-20
  for(const s of rivers){
    if(x<s.minX||x>s.maxX||y<s.minY||y>s.maxY)continue
    const {distance,radius}=segmentDistance(s,x,y)
    best=Math.max(best,radius-distance)
  }
  for(const ring of lakes){
    let inside=false,min=20
    for(const cross of ring.crossings) if(x<cross) inside=!inside
    for(const s of ring.near){
      if(x>=s.minX&&x<=s.maxX)min=Math.min(min,segmentDistance(s,x,y).distance)
    }
    best=Math.max(best,inside?min:-min)
  }
  return best
}
export function waterway(recipe) {
  const geometry=prepare(recipe), {width:w,height:h,seed}=recipe
  const refined=recipe.artRevision===2
  const image=bitmap(w,h), mask=bitmap(w,h)
  const landMask=recipe.bridges?.length?new Uint8Array(w*h):null
  const grass=Array.from({length:6},(_,i)=>naturalMaterialTile('grass',32,seed,i,profile))
  const water=Array.from({length:6},(_,i)=>naturalMaterialTile('water',32,seed+1,i,profile))
  const shelf=c('#397480'), shallow=c('#4c8b87')
  const stats={land:0,bank:0,shallow:0,deep:0}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=terrainSurfaceChoice(x>>5,y>>5,seed,6), xx=x&31,yy=y&31
    const p=field(x+.5,y+.5,geometry[y])
    const d=p+noise(x,y,seed)
    const grain=((Math.imul(x>>1,73856093)^Math.imul(y>>1,19349663)^seed)>>>0)&31
    let ink, wet=false
    if(d<-3.5){
      ink=get(grass[k],xx,yy)
      const patch=Math.sin(x*.021+y*.027+seed*.03)+.5*Math.sin(x*.052-y*.033)+.2*Math.sin(x*.27+y*.19)
      if(ink[0]===88&&ink[1]===122&&ink[2]===68) {
        if(patch>1.08)ink=c('#5e8047')
        else if(patch< -1.1)ink=c('#526f3d')
      }
      if(refined)ink=naturalGrass(x,y,seed)
      stats.land++;if(landMask)landMask[y*w+x]=1
    }
    else if(d<0){stats.bank++;ink=d<-2.5?c('#48633a'):d<-1? (grain<4?c('#af9c6b'):c('#95845a')):c('#718d80')}
    else if(d<7.5){stats.shallow++;wet=true;ink=d<3.2?shallow:(d<4.5&&grain<6?shallow:shelf)}
    else {stats.deep++;wet=true;ink=get(water[k],xx,yy);if(d<9&&grain<8) ink=shelf}
    if(refined&&d>=-3.5)ink=d<0?naturalBank(x,y,d,seed):naturalWater(x,y,d,seed)
    set(image,x,y,ink);set(mask,x,y,wet?[255,255,255,255]:[0,0,0,255])
  }
  check(stats.deep+stats.shallow>0 && stats.land>0,'Waterway must contain land and water inside the canvas')
  const bridges=landMask ? buildWaterwayBridges(image,mask,landMask,recipe.bridges,seed):null
  return {image,mask,stats,palette:bridges?[...(refined?naturalWaterwayPalette:palette),...bridges.palette]:refined?naturalWaterwayPalette:palette,...(bridges?{deckMask:bridges.deckMask,routing:bridges.routing,crossings:bridges.crossings}:{})}
}
