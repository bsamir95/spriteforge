import { createHash } from 'node:crypto'
import { register, edit, asset, id, int, rgb, z } from './registry.js'
import { check, color, nearest, bitmap, bounds, png } from './raster.js'
import { findAsset, findLayer, editable } from './store.js'
import { protectedRasterMask } from './protected-regions.js'

// Native integer coordinates address pixel centers; fill uses the half-open
// even/odd rule (top/left inclusive, bottom/right exclusive). The stroke is
// the union of round-capped swept disks and never invokes browser antialiasing.
const p=z.tuple([int(0,255),int(0,255)])
const seg=z.discriminatedUnion('kind',[
 z.strictObject({kind:z.literal('line'),to:p}),
 z.strictObject({kind:z.literal('quadratic'),control:p,to:p}),
 z.strictObject({kind:z.literal('cubic'),control1:p,control2:p,to:p})
])
const contour=z.strictObject({start:p,segments:z.array(seg).min(1).max(128),closed:z.boolean()})
export const nativePathRecipeShape={contours:z.array(contour).min(1).max(16),fill:rgb.optional(),
 stroke:z.strictObject({color:rgb,startWidth:int(1,32),endWidth:int(1,32)}).optional()}
const shape={layerId:id,...nativePathRecipeShape}
const example={layerId:'layer',contours:[{start:[6,6],segments:[{kind:'quadratic',control:[22,2],to:[24,18]},{kind:'line',to:[8,21]}],closed:true}],fill:'#98755a',stroke:{color:'#533a2c',startWidth:1,endWidth:1}}
const fingerprintSchema=z.string().regex(/^[a-f0-9]{64}$/)
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1]
const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const flatness=pts=>{
 const a=pts[0],b=pts.at(-1),chord=dist(a,b)
 const length=pts.slice(1).reduce((v,p,i)=>v+dist(pts[i],p),0)
 return Math.max(length-chord,...pts.slice(1,-1).map(p=>chord?Math.abs((p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]))/chord:dist(a,p)))
}
function split(pts){
 const levels=[pts]
 while(levels.at(-1).length>1)levels.push(levels.at(-1).slice(1).map((p,i)=>mid(levels.at(-1)[i],p)))
 return [levels.map(l=>l[0]),levels.map(l=>l.at(-1)).reverse()]
}
function flattenContours(o,w,h){
 let segmentBudget=0,sourceCount=0
 const validate=p=>check(p[0]<w&&p[1]<h,'Path control point is outside target canvas')
 return o.contours.map(c=>{
  sourceCount+=c.segments.length;check(sourceCount<=128,'Native path has more than 128 source segments')
  validate(c.start);let current=c.start
  const out=[current]
  const emit=p=>{if(!same(out.at(-1),p)){check(++segmentBudget<=2048,'Native curve subdivision exceeds 2048 edges');out.push(p)}}
  const curve=(pts,depth=0)=>{
   if(pts.length===2||flatness(pts)<=.125){emit(pts.at(-1));return}
   check(depth<12,'Native curve subdivision exceeds depth limit')
   const [left,right]=split(pts);curve(left,depth+1);curve(right,depth+1)
  }
  for(const s of c.segments){
   const controls=s.kind==='line'?[]:s.kind==='quadratic'?[s.control]:[s.control1,s.control2]
   const pts=[current,...controls,s.to];pts.forEach(validate)
   check(pts.some(q=>!same(q,current)),'Zero-length path segment')
   curve(pts);current=s.to
  }
  if(c.closed)emit(c.start)
  check(out.length>=2,'Collapsed path contour')
  if(c.closed&&o.fill){
   // An even-odd self-crossing contour is legal; reject only collinear shapes.
   const a=out[0],b=out.find(q=>!same(q,a))
   check(b&&out.some(q=>Math.abs((q[0]-a[0])*(b[1]-a[1])-(q[1]-a[1])*(b[0]-a[0]))>.000001),'Filled contour has no two-dimensional interior')
  }
  return {closed:c.closed,points:out}
 })
}
export function rasterizeNativePath(o,w,h){
 check(o.fill||o.stroke,'Choose a fill or stroke')
 check(o.contours.every(c=>c.closed||o.stroke),'Open contours require a stroke')
 check(!o.fill||o.contours.some(c=>c.closed),'Fill requires a closed contour')
 // A closed sweep must not introduce a width jump through the closing joint.
 check(!o.stroke||o.stroke.startWidth===o.stroke.endWidth||o.contours.every(c=>!c.closed),'Tapered stroke is supported on open contours only')
 const contours=flattenContours(o,w,h),mask=new Uint8Array(w*h)
 let work=0
 if(o.fill){
  for(let y=0;y<h;y++){
   const intersections=[]
   for(const c of contours)if(c.closed)for(let i=1;i<c.points.length;i++){
    const [ax,ay]=c.points[i-1],[bx,by]=c.points[i]
    if((ay>y)!==(by>y))intersections.push(ax+(y-ay)*(bx-ax)/(by-ay))
   }
   intersections.sort((a,b)=>a-b)
   for(let i=0;i<intersections.length;i+=2){
    const lo=Math.ceil(intersections[i]),hi=Math.ceil(intersections[i+1])-1
    for(let x=lo;x<=hi;x++){check(x>=0&&x<w,'Path fill extends outside canvas');mask[y*w+x]=1}
   }
  }
 }
 if(o.stroke){
  for(const c of contours){
   const pts=c.points,lengths=pts.slice(1).map((p,i)=>dist(pts[i],p)),total=lengths.reduce((a,b)=>a+b,0)
   let travelled=0
   for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],len=lengths[i-1],dx=b[0]-a[0],dy=b[1]-a[1]
    if(!len)continue
    const start=(o.stroke.startWidth+(o.stroke.endWidth-o.stroke.startWidth)*travelled/total)/2
    travelled+=len
    const end=(o.stroke.startWidth+(o.stroke.endWidth-o.stroke.startWidth)*travelled/total)/2
    const r=Math.max(start,end),x0=Math.ceil(Math.min(a[0],b[0])-r),x1=Math.floor(Math.max(a[0],b[0])+r),y0=Math.ceil(Math.min(a[1],b[1])-r),y1=Math.floor(Math.max(a[1],b[1])+r)
    work+=(x1-x0+1)*(y1-y0+1);check(work<=4_000_000,'Native stroke exceeds 4 million pixel-edge checks')
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const dot=(x-a[0])*dx+(y-a[1])*dy
     // Minimize squared distance minus linearly varying squared radius
     // along the segment. This handles tapered caps, not merely a brush stamp.
     const dr=end-start,den=len*len-dr*dr
     const t=den>0?Math.max(0,Math.min(1,(dot+start*dr)/den)):((x-b[0])**2+(y-b[1])**2-end**2 < (x-a[0])**2+(y-a[1])**2-start**2?1:0)
     const rr=start+dr*t,ex=x-a[0]-dx*t,ey=y-a[1]-dy*t
     // Half-open tie for exact even-width cardinal lines; all other ties
     // deterministic and crisp, no alpha coverage calculations.
     const d2=ex*ex+ey*ey
     if(d2>rr*rr+1e-9||(Math.abs(d2-rr*rr)<=1e-9&&(ey>1e-8||Math.abs(ey)<=1e-8&&ex>1e-8)))continue
     check(x>=0&&x<w&&y>=0&&y<h,'Native stroke extends outside canvas')
     mask[y*w+x]=2
    }
   }
  }
 }
 check(mask.some(Boolean),'Path has no visible native pixels')
 return mask
}
function calculate(c,o,a,l){
 check(a.width<=256&&a.height<=256&&a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&!a.directionSet&&!a.styleFamily&&!a.tileset&&!a.grid&&!a.sceneStage&&!l.vector&&!l.mask&&!l.attachment&&l.visible&&l.opacity===1&&l.blend==='normal'&&!Object.keys(a.frames[0].overrides[l.id]??{}).length&&!l.x&&!l.y,
  'Native path requires an aligned visible static normal-blend raster layer without transforms, masks or overrides (max 256px)')
 const {store,p}=c,raw=store.pixels(a,l.pixels),{w,h}=raw
 check(w===a.width&&h===a.height,'Native path requires a canvas-size raster')
 const mask=rasterizeNativePath(o,w,h),sel=a.selection?store.pixels(a,a.selection):null,guard=protectedRasterMask(store,a),snap=p.style.locked?nearest(p.style.palette):null
 const inks=[null,o.fill?color(o.fill):null,o.stroke?color(o.stroke.color):null].map(v=>v&&snap?snap(v):v)
 const touched=bitmap(w,h)
 let paintPixels=0,clippedPixels=0,changedPixels=0
 for(let i=0;i<mask.length;i++)if(mask[i]){
  const at=i*4;paintPixels++
  if(sel&&!sel.data[at+3]){clippedPixels++;continue}
  check(!sel||sel.data[at+3]===255,'Native path refuses partial-alpha selection pixels')
  check(!guard?.data[at+3],'Native path intersects a saved protected region')
  const before=raw.data.readUInt32BE(at),ink=inks[mask[i]]
  raw.data.set(ink,at)
  if(raw.data.readUInt32BE(at)!==before){changedPixels++;touched.data[at+3]=255}
 }
 check(changedPixels>0,'No selected pixels would change')
 const b=bounds(touched),metrics={paintPixels,clippedPixels,changedPixels,bounds:b}
 const fingerprint=createHash('sha256').update(JSON.stringify(['native-path-v1',a.id,l.id,c.row.version,l.pixels,a.selection,p.style.version,
   o.contours,o.fill,o.stroke,metrics])).update(raw.data).digest('hex')
 return {raw,metrics,fingerprint}
}
register('draw.native_path_preview','Preview native compound contour fill (even-odd holes) and open line/quadratic/cubic curve stroke, with strict bounds, selection and palette. Exact full composite PNG and review fingerprint; no project changes.',
 {...asset,...shape},{assetId:'cottage',...example},(c,o)=>{
  const a=findAsset(c.p,o.assetId),l=findLayer(a,o.layerId);editable(a,l)
  const r=calculate(c,o,a,l)
  const image=c.store.render(a,0,undefined,new Map([[l.id,r.raw]]))
  return {...r.metrics,fingerprint:r.fingerprint,mimeType:'image/png',data:png(image).toString('base64')}
 },'read')
edit('draw.native_path','Paint native compound contours and tapered open curves on a static aligned editable layer in one Undo. Closed compound fill uses even-odd; optional round stroke; no antialiasing or canvas clipping. Existing selection, saved protection and palette lock apply. Optional reviewed fingerprint must match.',
 {...shape,fingerprint:fingerprintSchema.optional()},example,(c,o,a,l)=>{
  const r=calculate(c,o,a,l)
  if(o.fingerprint)check(o.fingerprint===r.fingerprint,'Native path changed; preview again','CONFLICT')
  l.pixels=c.store.put(r.raw)
  return {...r.metrics,fingerprint:r.fingerprint}
 })
