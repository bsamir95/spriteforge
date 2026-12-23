import {edit,id,int,rgb,z} from './registry.js'
import {check,color} from './raster.js'
import {protectedRasterMask} from './protected-regions.js'

const inkKey=c=>color(c).slice(0,3).join(',')
function hash(seed,x,y,salt=0){
  let n=(seed^Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca6b)^Math.imul(salt,0xc2b2ae35))>>>0
  n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}
// Jitter a staggered lattice, rather than sprinkling independent pixels.
// Each group has broad, connected light/body/shadow masses.
function site(seed,i,j,size,gap){
  const radius=size*(.43+.14*hash(seed,i,j,1))
  return {x:(i+.5+(j%2)*.5)*gap+(hash(seed,i,j,2)-.5)*gap*.58,
    y:(j+.5)*gap+(hash(seed,i,j,3)-.5)*gap*.65,
    rx:radius*(.85+.3*hash(seed,i,j,4)),ry:radius*(.72+.22*hash(seed,i,j,5)),i,j}
}
function toneAt(x,y,o,macro=null){
  const gap=o.size*(1.32-.0059*o.density)
  const gx=Math.floor(x/gap),gy=Math.floor(y/gap)
  let winner=null
  for(let j=gy-2;j<=gy+2;j++)for(let i=gx-2;i<=gx+2;i++){
    const s=site(o.seed,i,j,o.size,gap)
    const u=(x-s.x)/s.rx,v=(y-s.y)/s.ry
    const d=Math.sqrt(u*u+v*v)
    if(d>1.3)continue
    // Three broad lobes with varied phase: smooth, natural pixel clusters,
    // not per-pixel perturbations. Restrict relief amplitude.
    const a=Math.atan2(v,u),phase=hash(o.seed,i,j,6)*Math.PI*2
    const edge=1+.12*Math.cos(3*a+phase)+.06*Math.cos(5*a-phase)
    const score=d/edge
    if(score<=1&&(!winner||score<winner.score))winner={u,v,score}
  }
  // Work in the selected connected material mass, not canvas or whole asset.
  // A low-frequency directional plane controls which cluster caps can catch
  // light. Near the plane boundaries use the cluster's own local tilt.
  if(macro!==null){
    const factor=o.volume/100
    const local=winner?((o.light==='upper-left'?-winner.u:winner.u)*.63-winner.v*.78):0
    const broad=macro*factor+local*(1-factor)*.45
    if(broad<-.24)return 'shadow'
    if(broad>.24)return 'highlight'
    if(macro>.12&&local>.2)return 'highlight'
    if(macro<-.12&&local<-.35)return 'shadow'
    return winner?'mid':null
  }
  if(!winner)return null
  const {u,v,score}=winner,lit=(o.light==='upper-left'?-u:u)*.63-v*.78
  // Avoid high-contrast rings: dark only on the lower-facing edge, light on
  // a coherent upper-facing cap, and retain quiet central masses.
  if(lit<-.36&&score>.64)return 'shadow'
  if(lit>.18&&score<.81&&score>.18)return 'highlight'
  if(score<.92)return 'mid'
  return null
}
export const foliageFields={layerId:id,baseColors:z.array(rgb).min(1).max(16),shadow:rgb,mid:rgb,highlight:rgb,
  size:int(5,20).default(11),density:int(25,100).default(65),volume:int(0,100).default(0),seed:int(0,2147483647).default(0),
  light:z.enum(['upper-left','upper-right']).default('upper-left')}
edit('draw.foliage_clusters',
  'Paint coherent rounded foliage bundles into explicitly selected opaque base colors on existing static raster artwork. Native pixel masses with seeded size and density, directional light, optional per-connected-selection volume, no per-pixel random noise. Preserve silhouette, one-pixel four-neighbor contour, transparent holes, protected pixels and unrelated colors. Exact locked palette. One Undo; does not generate a tree.',
  foliageFields,{layerId:'canopy',baseColors:['#3e6548'],shadow:'#28483d',mid:'#58804d',highlight:'#79a15a'},
  ({p,store},o,a,l)=>{
    check(a.width<=256&&a.height<=256&&a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&
      !a.directionSet&&!a.styleFamily&&!a.tileset&&!a.grid&&!a.sceneStage&&!l.vector&&!l.mask&&
      !l.attachment&&l.visible&&l.opacity===1&&l.blend==='normal'&&!l.x&&!l.y&&
      !Object.keys(a.frames[0].overrides[l.id]??{}).length,
      'Foliage clusters require an aligned visible static normal-blend raster layer (max 256px) without mask or overrides')
    check(a.selection,'Select the foliage material area first')
    const baseKeys=new Set(o.baseColors.map(inkKey)),ramp=[o.shadow,o.mid,o.highlight].map(inkKey)
    check(new Set(ramp).size===3,'Choose three distinct foliage ramp colors')
    const lum=c=>{const [r,g,b]=color(c);return 2126*r+7152*g+722*b}
    check(lum(o.shadow)<lum(o.mid)&&lum(o.mid)<lum(o.highlight),'Foliage ramp must progress dark to light')
    if(p.style.locked){
      const locked=new Set(p.style.palette.map(inkKey))
      check([...baseKeys,...ramp].every(c=>locked.has(c)),'All foliage cluster colors must exist in the locked palette')
    }
    const r=store.pixels(a,l.pixels),sel=store.pixels(a,a.selection),guard=protectedRasterMask(store,a),{w,h}=r
    check(w===a.width&&h===a.height,'Foliage clusters require canvas-size raster')
    const eligible=new Uint8Array(w*h),palette={shadow:color(o.shadow),mid:color(o.mid),highlight:color(o.highlight)}
    for(let i=0;i<w*h;i++){
      const at=i*4
      eligible[i]=r.data[at+3]===255&&sel.data[at+3]===255&&baseKeys.has(Array.from(r.data.subarray(at,at+3)).join(','))?1:0
    }
    const inside=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&eligible[y*w+x]
    // Optional volume is per connected base-colour selection. Separate crown
    // masses receive separate light planes, keeping tiny islands unchanged
    // unless enough interior exists. Protected holes don't move the bounds.
    const regions=new Int32Array(w*h),boxes=[null]
    if(o.volume){
      const queue=new Int32Array(w*h)
      for(let idx=0;idx<w*h;idx++){
        if(!eligible[idx]||regions[idx])continue
        const n=boxes.length
        let minX=w,minY=h,maxX=0,maxY=0,head=0,tail=0
        queue[tail++]=idx;regions[idx]=n
        while(head<tail){
          const i=queue[head++],x=i%w,y=Math.floor(i/w)
          minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)
          for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1]){
            if(j>=0&&eligible[j]&&!regions[j]){regions[j]=n;queue[tail++]=j}
          }
        }
        boxes.push({minX,minY,maxX,maxY})
      }
    }
    let protectedPixels=0,contourPixels=0,changedPixels=0
    const tones={shadow:0,mid:0,highlight:0}
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(!inside(x,y))continue
      const at=(y*w+x)*4
      if(guard?.data[at+3]){protectedPixels++;continue}
      if(!inside(x-1,y)||!inside(x+1,y)||!inside(x,y-1)||!inside(x,y+1)){contourPixels++;continue}
      const box=boxes[regions[y*w+x]]
      let macro=null
      if(box&&box.maxX-box.minX>=5&&box.maxY-box.minY>=5){
        const u=2*(x-box.minX)/(box.maxX-box.minX)-1,v=2*(y-box.minY)/(box.maxY-box.minY)-1
        macro=(o.light==='upper-left'?-u:u)*.36-v*.64
      }
      const tone=toneAt(x,y,o,macro);if(!tone)continue
      const ink=palette[tone]
      if(ink.every((c,k)=>r.data[at+k]===c))continue
      r.data.set(ink,at);tones[tone]++;changedPixels++
    }
    check(changedPixels>0,'No selected interior foliage pixels would change')
    l.pixels=store.put(r)
    return {changedPixels,protectedPixels,contourPixels,tones}
  })
