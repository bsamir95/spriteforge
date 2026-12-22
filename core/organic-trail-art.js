import { bitmap, color, nearest, set } from './raster.js'
import { random } from './content.js'

const ramps = {
  grass: ['#52683a','#5f7541','#6c8148','#7b8d51'],
  soil: ['#63503f','#81694e','#947956','#a88a61'],
}
const wrap = (v, n) => ((v % n) + n) % n
const periodDistance = (x, a, period) => Math.min(Math.abs(x-a), period - Math.abs(x-a))
const shapes = {
  grass: [
    [[-2,1,0],[-1,1,0],[0,1,0],[1,1,0],[-1,0,2],[0,0,2],[-2,-1,2],[1,-2,2]],
    [[-2,0,0],[-1,0,0],[0,1,0],[1,1,0],[-1,-1,2],[0,-1,2],[0,0,2],[2,-1,2]],
    [[-1,1,0],[0,1,0],[1,1,0],[-1,0,2],[0,-1,2],[1,-2,3]],
  ],
  soil: [
    [[-2,1,0],[-1,1,0],[0,1,0],[-2,0,2],[-1,0,2],[0,0,2],[1,0,2]],
    [[-1,1,0],[0,1,0],[-1,0,2],[0,0,2],[1,0,2]],
    [[-2,0,0],[-1,0,0],[0,0,0],[1,-1,0],[-1,-1,2],[0,-1,2],[1,-2,2]],
  ],
}
// Shared perimeter is exactly periodic regardless of variant; organic patches
// continue through that perimeter. Variation comes from interior patch contours
// and separately distributed oriented detail clusters, not independent noise.
export function organicTrailTile(material, size, seed, variant, style) {
  const snap = style?.locked ? nearest(style.palette) : c=>c
  const tones = (style.materials?.[material] ?? ramps[material]).map(h=>snap(color(h)))
  const grass = material === 'grass', p = size-1
  const base = random(seed ^ Math.imul(variant+1,0x267df5)), rand = random(seed ^ Math.imul(variant+1,0x27d4eb2d))
  const im = bitmap(size,size)
  const patches = Array.from({length:5},(_,i)=>({
    x:base()*p,y:base()*p,rx:3+base()*5,ry:2+base()*4,
    dx:(rand()-.5)*8,dy:(rand()-.5)*8,
    tone:i===0||i===3?0:2, phase:base()*6.28
  }))
  // Use an additional intermediate ramp colour when available, instead of a
  // checkerboard/dither texture. Locked palettes remain authoritative.
  const lerp=(a,b,t)=>snap(a.map((v,i)=>i===3?255:Math.round(v+(b[i]-v)*t)))
  const field=[lerp(tones[0],tones[1],.80),tones[1],lerp(tones[1],tones[2],.38)]
  for(let yy=0; yy<size;yy++) for(let xx=0;xx<size;xx++){
    const x=wrap(xx,p),y=wrap(yy,p),fade=Math.min(1,Math.max(0,(Math.min(x,y,p-x,p-y)-1)/6))
    let tone=1, nearestPatch=1
    for(const q of patches){
      const x1=wrap(q.x+q.dx*fade,p),y1=wrap(q.y+q.dy*fade,p)
      const dx=periodDistance(x,x1,p)/q.rx,dy=periodDistance(y,y1,p)/q.ry
      const d=dx*dx+dy*dy + .12*Math.sin(x*Math.PI*6/p+q.phase)*Math.cos(y*Math.PI*4/p)
      if(d < nearestPatch && fade > .65){nearestPatch=d;tone=q.tone}
    }
    set(im,xx,yy,field[tone])
  }
  // Short blades and pebbles have one consistent upper-left highlight and
  // lower-right contact shadow; spread them in local clusters with gaps.
  const occupied=[]
  const count=(grass?[5,8,11,7,12]:[5,8,7,10,6])[variant%5]
  for(let tryNo=0;tryNo<100 && occupied.length<count;tryNo++){
    const x=4+Math.floor(rand()*(size-8)),y=4+Math.floor(rand()*(size-8))
    if(occupied.some(([a,b])=>Math.abs(a-x)+Math.abs(b-y)<4)) continue
    occupied.push([x,y])
    const pattern=shapes[material][Math.floor(rand()*3)]
    for(const [dx,dy,tone] of pattern){
      const u=x+dx,v=y+dy
      if(u>1&&v>1&&u<size-2&&v<size-2)set(im,u,v,tones[tone])
    }
  }
  return im
}
