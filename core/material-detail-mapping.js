// Explicit role-palette quantization with edge-aware contiguous perceptual
// lightness bins. No colors generated, no dithering, no spatial shape edits.
import {check} from './raster.js'
import {oklab} from './adaptive-palette.js'
const MAX_COLORS=512,STRONG=.025,EDGE_PENALTY=.004
const L=n=>oklab(n)[0]
const rgbAt=(data,at)=>data[at]*65536+data[at+1]*256+data[at+2]
const round=v=>Math.round(v*10000)/10000
function validate(im,mask,base,detail){
 check(Number.isInteger(im?.w)&&Number.isInteger(im?.h)&&im.w>0&&im.h>0&&im.w<=256&&im.h<=256&&
  im.data instanceof Uint8Array&&im.data.length===im.w*im.h*4&&mask instanceof Uint8Array&&mask.length===im.w*im.h,
  'Detail adaptation needs an exact native raster and eligibility mask')
 check(Array.isArray(base)&&base.length===4&&Array.isArray(detail)&&detail.length>=5&&detail.length<=12,
  'Detail palette needs five to twelve exact tones including the four project anchors')
 const valid=arr=>arr.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffff)
 const ordered=arr=>arr.every((n,i)=>!i||L(n)>L(arr[i-1])+1e-7)
 check(valid(base)&&valid(detail)&&ordered(base)&&ordered(detail)&&base.every(n=>detail.includes(n)),
  'Detail palette must be strictly ordered darkest to lightest and include all project ramp anchors')
}
function pairs(im,mask,visit){
 for(let i=0;i<mask.length;i++)if(mask[i]){
  const x=i%im.w,y=Math.floor(i/im.w),a=rgbAt(im.data,i*4)
  for(const j of [x+1<im.w?i+1:-1,y+1<im.h?i+im.w:-1])if(j>=0&&mask[j]){
   const b=rgbAt(im.data,j*4);if(a!==b)visit(a,b)
  }
 }
}
function contrast(im,mask,mapping,cache){
 let distinctEdges=0,collapsedEdges=0,strongEdges=0,collapsedStrongEdges=0,reversedStrongEdges=0
 const l=n=>{if(!cache.has(n))cache.set(n,L(n));return cache.get(n)}
 pairs(im,mask,(a,b)=>{
  const x=mapping.get(a),y=mapping.get(b),gap=l(a)-l(b),next=l(x)-l(y)
  distinctEdges++;if(x===y)collapsedEdges++
  if(Math.abs(gap)>=STRONG){strongEdges++;if(x===y)collapsedStrongEdges++;if(Math.abs(next)>=.005&&gap*next<0)reversedStrongEdges++}
 })
 return {distinctEdges,collapsedEdges,strongEdges,collapsedStrongEdges,reversedStrongEdges,
  collapsedStrongFraction:round(collapsedStrongEdges/(strongEdges||1))}
}
// Guarded contact reviews also treat perceptually near-equal tones as a
// collapse; the existing exact-RGB legacy metrics remain unchanged.
export function measureInternalStrongCollapse(im,mask,mapping){
 let count=0
 const cache=new Map()
 const l=n=>{if(!cache.has(n))cache.set(n,L(n));return cache.get(n)}
 pairs(im,mask,(a,b)=>{if(Math.abs(l(a)-l(b))>=STRONG&&Math.abs(l(mapping.get(a))-l(mapping.get(b)))<.005)count++})
 return count
}
export function optimizeMaterialDetail(im,mask,base,detail,baseline,mode,contactLimits){
 validate(im,mask,base,detail)
 check(mode==='relative-lightness'||mode==='absolute-lightness','Choose a resolved material tone mode')
 const counts=new Map(),light=new Map()
 for(let i=0;i<mask.length;i++)if(mask[i]){
  const at=i*4
  check(im.data[at+3]===255,'Detail eligibility mask may contain only opaque source pixels')
  const n=rgbAt(im.data,at)
  if(!counts.has(n)){check(counts.size<MAX_COLORS,'Detail adaptation supports at most 512 distinct eligible source colors');light.set(n,L(n))}
  counts.set(n,(counts.get(n)||0)+1)
 }
 const rows=[...counts].map(([n,pixels])=>({n,pixels,l:light.get(n)})).sort((a,b)=>a.l-b.l||a.n-b.n)
 const n=rows.length,m=detail.length
 check(rows.every(r=>baseline.has(r.n)&&base.includes(baseline.get(r.n))),'Four-tone comparison must cover every eligible source color')
 if(!n)return {mapping:new Map(),contrast:{baseline:contrast(im,mask,baseline,light),proposed:contrast(im,mask,baseline,light)}}
 const ix=new Map(rows.map((r,i)=>[r.n,i]))
 const edges=Array.from({length:n},()=>new Float64Array(n))
 pairs(im,mask,(a,b)=>{
  const i=ix.get(a),j=ix.get(b),gap=Math.abs(rows[i].l-rows[j].l)
  if(gap>=STRONG)edges[Math.min(i,j)][Math.max(i,j)]+=Math.min(4,(gap/.06)**2)
 })
 // O(N²) cumulative weight of strong source boundaries internal to each
 // contiguous bin. N<=512 bounds the exact dynamic programming budget.
 const internal=Array.from({length:n+1},()=>new Float64Array(n+1))
 for(let i=0;i<n;i++){let sum=0;for(let j=i+1;j<=n;j++){sum+=edges[i][j-1];internal[i][j]=sum}}
 for(let i=n-1;i>=0;i--)for(let j=i+1;j<=n;j++)internal[i][j]+=internal[i+1][j]
 const anchors=base.map(oklab),labs=detail.map(oklab),span=rows.at(-1).l-rows[0].l
 const ideal=rows.map(r=>mode==='absolute-lightness'||span<.08?r.l:anchors[0][0]+(anchors[3][0]-anchors[0][0])*(r.l-rows[0].l)/span)
 const desired=ideal.map(l=>{
  let j=anchors.findIndex(a=>a[0]>=l);if(j<0)j=anchors.length-1
  if(j===0)return [l,anchors[0][1],anchors[0][2]]
  const lo=anchors[j-1],hi=anchors[j],t=Math.max(0,Math.min(1,(l-lo[0])/(hi[0]-lo[0])))
  return [l,lo[1]+t*(hi[1]-lo[1]),lo[2]+t*(hi[2]-lo[2])]
 })
 const pref=labs.map(([l,a,b])=>{
  const p=new Float64Array(n+1)
  for(let i=0;i<n;i++)p[i+1]=p[i]+rows[i].pixels*((desired[i][0]-l)**2+.35*((desired[i][1]-a)**2+(desired[i][2]-b)**2))
  return p
 })
 // Optional constraints are per native source tone against fixed visible
 // contacts. Prefix counts exclude invalid contiguous bins without modifying
 // costs, tie-breaking or old default assignment.
 const blocked=contactLimits?labs.map(([l])=>{
  const p=new Uint32Array(n+1)
  for(let i=0;i<n;i++){const range=contactLimits.get(rows[i].n);p[i+1]=p[i]+(range&&(l<range[0]||l>range[1])?1:0)}
  return p
 }):null
 let prev=new Float64Array(n+1).fill(Infinity);prev[0]=0;const trace=[]
 for(let k=0;k<m;k++){
  const next=new Float64Array(n+1).fill(Infinity),p=new Int32Array(n+1)
  for(let end=0;end<=n;end++)for(let start=0;start<=end;start++){
   // A boundary between equal-lightness source colors cannot generate an
   // artificial lightness difference merely from arbitrary RGB tie order.
   if(start>0&&start<n&&Math.abs(rows[start].l-rows[start-1].l)<=1e-7)continue
   if(end>0&&end<n&&Math.abs(rows[end].l-rows[end-1].l)<=1e-7)continue
   if(blocked&&blocked[k][end]!==blocked[k][start])continue
   const v=prev[start]+pref[k][end]-pref[k][start]+EDGE_PENALTY*internal[start][end]
   if(v<next[end]-1e-12){next[end]=v;p[end]=start}
  }
  trace.push(p);prev=next
 }
 check(Number.isFinite(prev[n]),contactLimits?'No ordered detail palette assignment can preserve the reviewed strong fixed contacts':'No exact ordered detail palette assignment is available')
 const mapping=new Map();let end=n
 for(let k=m-1;k>=0;k--){const start=trace[k][end];for(let i=start;i<end;i++)mapping.set(rows[i].n,detail[k]);end=start}
 check(end===0&&mapping.size===n,'Detail palette assignment is incomplete')
 const old=contrast(im,mask,baseline,light),proposed=contrast(im,mask,mapping,light)
 return {mapping,contrast:{baseline:old,proposed}}
}
