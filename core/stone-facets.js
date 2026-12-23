import {edit,id,int,rgb,z} from './registry.js'
import {bitmap,check,color} from './raster.js'
import {protectedRasterMask} from './protected-regions.js'

const fields={layerId:id,baseColors:z.array(rgb).min(1).max(16),
 ramp:z.union([z.tuple([rgb,rgb,rgb,rgb]),z.tuple([rgb,rgb,rgb,rgb,rgb])]),
 scale:int(8,40).default(16),seed:int(0,2147483647).default(0),
 light:z.enum(['upper-left','upper-right']).default('upper-left'),fractures:int(0,2).default(1)}
const key=c=>color(c).slice(0,3).join(',')
const luma=(c)=>.2126*c[0]+.7152*c[1]+.0722*c[2]
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
function hash(seed,a,b){
 let n=(seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b))>>>0
 n=Math.imul(n^(n>>>16),0x7feb352d);return (n^(n>>>15))>>>0
}
const neighbors=(i,w,h,visit)=>{
 const x=i%w,y=Math.floor(i/w)
 if(x)visit(i-1);if(x+1<w)visit(i+1)
 if(y)visit(i-w);if(y+1<h)visit(i+w)
}
function boundsOf(queue,w){
 let x0=w,y0=Infinity,x1=0,y1=0
 for(const i of queue){const x=i%w,y=Math.floor(i/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
 return {x0,y0,x1,y1,w:x1-x0+1,h:y1-y0+1}
}
function splitPlanes(eligible,w,h,o){
 const owners=new Int32Array(w*h).fill(-1),visited=new Uint8Array(w*h),planes=[]
 const lightX=o.light==='upper-left'?-1:1,scale=o.scale
 const queueComponents=()=>{
  const out=[]
  for(let i=0;i<eligible.length;i++)if(eligible[i]&&!visited[i]){
   const q=[i];visited[i]=1
   for(let k=0;k<q.length;k++)neighbors(q[k],w,h,j=>{if(eligible[j]&&!visited[j]){visited[j]=1;q.push(j)}})
   out.push(q)
  }
  return out
 }
 // A few broad, irregular angular planes constructed by splitting an
 // authored silhouette with oblique cuts, not a repeated Voronoi tile/noise.
 // Split direction contributes a physical light-facing/dark-facing plane.
 const emit=(q,root,signal)=>{
  // Concave authored silhouettes can cross one cut in disjoint pieces.
  // Treat every connected piece as its own plane, never bridge a hole.
  const remaining=new Set(q)
  while(remaining.size){
   const first=remaining.values().next().value,component=[first];remaining.delete(first)
   for(let i=0;i<component.length;i++)neighbors(component[i],w,h,j=>{if(remaining.delete(j))component.push(j)})
   const box=boundsOf(component,w),cx=(box.x0+box.x1)/2,cy=(box.y0+box.y1)/2
   const u=(cx-root.x0)/Math.max(1,root.w-1),v=(cy-root.y0)/Math.max(1,root.h-1)
   const location=1-((lightX===-1?u:1-u)+v)
   const shift=clamp(Math.round(1.35*location+signal*.8),-2,2),index=planes.length
   for(const i of component)owners[i]=index
   planes.push({shift,area:component.length,box})
  }
 }
 const divide=(q,root,depth,serial,signal)=>{
  const box=boundsOf(q,w)
  if(depth>=6||q.length<scale*scale*.82||Math.max(box.w,box.h)<scale||Math.min(box.w,box.h)<5){
   emit(q,root,signal);return
  }
  const h0=hash(o.seed,serial,q[0]),vertical=box.w>box.h*1.35?true:box.h>box.w*1.35?false:!!(h0&1)
  const skew=(h0&2?1:-1)*(.32+((h0>>>4)%5)*.11)
  const nx=vertical?1:skew,ny=vertical?skew:1
  // Project along oblique normal, cut at 38–62% of actual occupied range,
  // then reject skinny splits. The silhouette controls the scale and shape.
  let lo=Infinity,hi=-Infinity
  for(const i of q){const p=(i%w)*nx+Math.floor(i/w)*ny;lo=Math.min(lo,p);hi=Math.max(hi,p)}
  const t=lo+(hi-lo)*(.38+((h0>>>8)%7)*.04),a=[],b=[]
  for(const i of q)(((i%w)*nx+Math.floor(i/w)*ny<t)?a:b).push(i)
  const min=Math.max(12,scale*scale*.16)
  if(a.length<min||b.length<min){emit(q,root,signal);return}
  // Negative half-space faces the upper-left/upper-right light according
  // to split normal. Large planes dominate; deeper subdivisions are weaker.
  const dot=nx*lightX-ny,orientation=dot>=0?1:-1
  const strength=(depth===0?.85:.48)*Math.min(1,Math.abs(dot)/.85+.2)
  divide(a,root,depth+1,serial*2+1,clamp(signal-orientation*strength,-1.5,1.5))
  divide(b,root,depth+1,serial*2+2,clamp(signal+orientation*strength,-1.5,1.5))
 }
 for(const q of queueComponents())divide(q,boundsOf(q,w),0,q[0]+1,0)
 return {owners,planes}
}
edit('draw.stone_facets',
 'Shape a selected opaque stone surface into a few deterministic broad angular light-facing planes and optional short fracture clusters. Explicit base colors and ordered darkest-to-lightest ramp; no material inference, silhouette creation, noise overlay or masonry pattern. Preserves one-pixel contour, selection, protected pixels and other colors. One Undo.',
 fields,{layerId:'rock',baseColors:['#8a8580'],ramp:['#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0'],scale:16,seed:7},
 ({p,store},o,a,l)=>{
  check(a.width<=256&&a.height<=256&&a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&!a.directionSet&&!a.styleFamily&&!a.tileset&&!a.grid&&!a.sceneStage&&!l.vector&&!l.mask&&!l.attachment&&l.visible&&l.opacity===1&&l.blend==='normal'&&!Object.keys(a.frames[0].overrides[l.id]??{}).length&&!l.x&&!l.y,
   'Stone facets require a visible aligned static normal-blend opaque raster layer without transforms, masks or overrides (max 256px)')
  check(a.selection,'Select the stone surface first')
  const ramp=o.ramp.map(color),lum=ramp.map(luma),baseKeys=new Set(o.baseColors.map(key))
  check(lum.every((v,i)=>i===0||v>lum[i-1]),'Stone ramp must be ordered darkest to lightest with distinct colors')
  if(p.style.locked){
   const locked=new Set(p.style.palette.map(key))
   check([...baseKeys,...o.ramp.map(key)].every(c=>locked.has(c)),'All stone facet colors must exist in the locked palette')
  }
  const raw=store.pixels(a,l.pixels),sel=store.pixels(a,a.selection),guard=protectedRasterMask(store,a),{w,h}=raw
  check(w===a.width&&h===a.height,'Stone facets require canvas-size raster')
  const before=store.render(a),other=store.render(a,0,undefined,new Map([[l.id,bitmap(w,h)]]))
  const eligible=new Uint8Array(w*h),interior=new Uint8Array(w*h),tone=new Uint8Array(w*h)
  let protectedPixels=0,contourPixels=0
  for(let i=0;i<w*h;i++){
   const at=i*4,rgb=Array.from(raw.data.subarray(at,at+3))
   if(raw.data[at+3]!==255||sel.data[at+3]!==255||!baseKeys.has(rgb.join(','))||before.data.readUInt32BE(at)!==raw.data.readUInt32BE(at)||other.data.readUInt32BE(at)===raw.data.readUInt32BE(at))continue
   eligible[i]=1
   const y=luma(rgb)
   tone[i]=lum.reduce((best,value,j)=>Math.abs(y-value)<Math.abs(y-lum[best])?j:best,0)
  }
  for(let i=0;i<eligible.length;i++)if(eligible[i]){
   if(guard?.data[i*4+3]){protectedPixels++;continue}
   let n=0;neighbors(i,w,h,j=>{if(eligible[j])n++})
   if(n!==4){contourPixels++;continue}interior[i]=1
  }
  const {owners,planes}=splitPlanes(eligible,w,h,o)
  const proposed=new Uint8Array(tone),crack=new Uint8Array(w*h)
  for(let i=0;i<interior.length;i++)if(interior[i])proposed[i]=clamp(tone[i]+planes[owners[i]].shift,0,ramp.length-1)
  // A sparse finite segment on the darker side of a plane boundary.
  // It is never a full grid joint; isolated one-pixel specks are dropped.
  if(o.fractures)for(let i=0;i<interior.length;i++)if(interior[i]&&proposed[i]>0){
   const p0=owners[i],x=i%w,y=Math.floor(i/w)
   neighbors(i,w,h,j=>{
    const p1=owners[j]
    if(!interior[j]||p0===p1||proposed[i]>=proposed[j])return
    const n=hash(o.seed,Math.min(p0,p1),Math.max(p0,p1))
    if(n%7>=o.fractures) return
    const period=Math.max(7,o.scale),length=Math.max(2,Math.floor(o.scale/3))
    if((x+y+(n>>>6)%period)%period<length)crack[i]=1
   })
  }
  let changedPixels=0,facetPixels=0,fracturePixels=0
  for(let i=0;i<interior.length;i++)if(interior[i]){
   let n=0;if(crack[i])neighbors(i,w,h,j=>{if(crack[j])n++})
   const fractured=crack[i]&&n>0,ink=ramp[Math.max(0,proposed[i]-(fractured?1:0))],at=i*4
   if(raw.data[at]===ink[0]&&raw.data[at+1]===ink[1]&&raw.data[at+2]===ink[2])continue
   raw.data.set(ink,at);changedPixels++;if(fractured)fracturePixels++;else facetPixels++
  }
  check(changedPixels>0,'No selected interior stone pixels would change; choose mid-tone base colors or a smaller facet scale')
  l.pixels=store.put(raw)
  return {changedPixels,facetPixels,fracturePixels,protectedPixels,contourPixels,facets:planes.length}
 })
