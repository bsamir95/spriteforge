// Read-only pixel diagnostics. A candidate is not proof of an artistic mistake.
import {check} from './raster.js'

export const DIAGNOSTIC_FLAGS = Object.freeze({
  partialAlpha: 1, isolated4: 2, isolated8: 4, opaqueBlend: 8, mixel: 16, protected: 32, protectedComponent: 64,
})
const MAX_PIXELS = 4_194_304
const MAX_COMPONENTS = 256
const WINDOW = 32
const mod = (n,k) => ((n%k)+k)%k
const rgba = (d,i) => d[i*4+3] ? ((d[i*4]*0x1000000+d[i*4+1]*0x10000+d[i*4+2]*0x100+d[i*4+3])>>>0) : 0
const channels = v => [v>>>24,(v>>>16)&255,(v>>>8)&255,v&255]
const weight = (a,b) => {
  if(a===b)return 0
  return Math.max(Math.abs((a>>>24)-(b>>>24)),Math.abs(((a>>>16)&255)-((b>>>16)&255)),
    Math.abs(((a>>>8)&255)-((b>>>8)&255)),Math.abs((a&255)-(b&255)))
}
function validate(image, opts={}) {
  check(image && Number.isInteger(image.w)&&Number.isInteger(image.h)&&image.w>0&&image.h>0&&
    image.w<=2048&&image.h<=2048&&image.w*image.h<=MAX_PIXELS&&image.data instanceof Uint8Array&&
    image.data.length===image.w*image.h*4,'Diagnostics requires one RGBA frame at most 2048×2048')
  const {protectedMask,smallComponentMax=4}=opts
  check(!protectedMask || (protectedMask instanceof Uint8Array&&protectedMask.length===image.w*image.h),
    'Protection mask must match the native canvas')
  check(Number.isInteger(smallComponentMax)&&smallComponentMax>=1&&smallComponentMax<=16,
    'Small component threshold must be 1–16 pixels')
  return {protectedMask,smallComponentMax}
}
function components(pixels,w,h,mask,connectivity,limit,flag) {
  const n=pixels.length, seen=new Uint8Array(n), queue=new Int32Array(n)
  let count=0,smallCount=0,smallPixels=0
  const sample=[]
  for(let start=0;start<n;start++){
    if(!pixels[start]||seen[start])continue
    let head=0,tail=1;queue[0]=start;seen[start]=1
    let x0=w,y0=h,x1=0,y1=0,protectedPixels=0
    while(head<tail){
      const i=queue[head++],x=i%w,y=Math.floor(i/w)
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
      if(mask[i]&DIAGNOSTIC_FLAGS.protected)protectedPixels++
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if((!dx&&!dy)||(connectivity===4&&dx&&dy))continue
        const nx=x+dx,ny=y+dy,j=ny*w+nx
        if(nx>=0&&nx<w&&ny>=0&&ny<h&&pixels[j]&&!seen[j]){seen[j]=1;queue[tail++]=j}
      }
    }
    count++
    if(tail<=limit){
      smallCount++;smallPixels+=tail
      for(let q=0;q<tail;q++)mask[queue[q]]|=flag|((connectivity===8&&protectedPixels)?DIAGNOSTIC_FLAGS.protectedComponent:0)
      if(sample.length<MAX_COMPONENTS)sample.push({size:tail,bounds:{x:x0,y:y0,width:x1-x0+1,height:y1-y0+1},protectedPixels})
    }
  }
  return {count,smallCount,smallPixels,sample,sampleTruncated:smallCount>sample.length}
}
// Only an opaque color intermediate between two coherent, opposing opaque
// neighborhoods is flagged. No RGB evidence exists for a transparent matte.
function detectBlends(pixels,w,h,mask) {
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x,c=pixels[i];if((c&255)!==255)continue
    if([pixels[i-1],pixels[i+1],pixels[i-w],pixels[i+w]].includes(c))continue
    const cc=channels(c)
    for(const [offset,tangent] of [[1,w],[w,1]]){
      const a=pixels[i-offset],b=pixels[i+offset]
      if((a&255)!==255||(b&255)!==255||a===b||a===c||b===c)continue
      if(!(pixels[i-offset-tangent]===a||pixels[i-offset+tangent]===a)||
        !(pixels[i+offset-tangent]===b||pixels[i+offset+tangent]===b))continue
      const ac=channels(a),bc=channels(b),d=ac.slice(0,3).map((v,k)=>bc[k]-v)
      const norm=d.reduce((s,v)=>s+v*v,0);if(norm<50*50)continue
      const t=d.reduce((s,v,k)=>s+v*(cc[k]-ac[k]),0)/norm
      if(t<.15||t>.85)continue
      if(d.every((v,k)=>Math.abs(cc[k]-(ac[k]+t*v))<=6)){mask[i]|=DIAGNOSTIC_FLAGS.opaqueBlend;break}
    }
  }
}
function bestPhase(hist,k) {
  const buckets=new Float64Array(k);let total=0,distinct=0
  for(let j=1;j<hist.length;j++)if(hist[j]){buckets[j%k]+=hist[j];total+=hist[j];distinct++}
  let phase=0;for(let p=1;p<k;p++)if(buckets[p]>buckets[phase])phase=p
  return {phase,alignment:total?buckets[phase]/total:0,distinct,total}
}
function analyzeWindow(pixels,w,h,x0,y0,ww,hh,mask) {
  if(ww<12||hh<12)return null
  const hx=new Float64Array(ww),hy=new Float64Array(hh)
  const colors=new Set()
  for(let y=0;y<hh;y++)for(let x=0;x<ww;x++){
    const i=(y+y0)*w+x+x0,c=pixels[i];if(c&&colors.size<2)colors.add(c)
    if(x)hx[x]+=weight(c,pixels[i-1]);if(y)hy[y]+=weight(c,pixels[i-w])
  }
  if(colors.size<2)return null
  const candidates=[]
  // Local bounded candidates 2–8: require several independently spaced
  // transitions in both dimensions, not just one strong straight edge.
  for(let k=2;k<=8;k++){
    const ax=bestPhase(hx,k),ay=bestPhase(hy,k)
    if(ax.distinct<3||ay.distinct<3||ax.total<600||ay.total<600)continue
    const alignment=Math.min(ax.alignment,ay.alignment)
    if(alignment<.88)continue
    let support=0,minority=0,uniform=0,active=0;const residual=[]
    for(let y=ay.phase;y+k<=hh;y+=k)for(let x=ax.phase;x+k<=ww;x+=k){
      const counts=new Map();let visible=0
      for(let dy=0;dy<k;dy++)for(let dx=0;dx<k;dx++){
        const i=(y0+y+dy)*w+x0+x+dx,c=pixels[i]
        counts.set(c,(counts.get(c)||0)+1);if(c)visible++
      }
      if(!visible)continue
      let dominant=0,n=0;for(const [c,count] of counts)if(count>n||(count===n&&c<dominant)){dominant=c;n=count}
      active++;support+=k*k;minority+=k*k-n;if(n===k*k){uniform++;continue}
      // Mark minority only where a clear local mode exists. Do not fill it.
      if(n>=Math.ceil(k*k*.7))for(let dy=0;dy<k;dy++)for(let dx=0;dx<k;dx++){
        const i=(y0+y+dy)*w+x0+x+dx
        if(pixels[i]!==dominant)residual.push(i)
      }
    }
    const purity=support?1-minority/support:0
    if(active<6||purity<.94||uniform/active<.70)continue
    candidates.push({scale:k,phaseX:mod(x0+ax.phase,k),phaseY:mod(y0+ay.phase,k),
      alignment,purity,uniformFraction:uniform/active,activeBlocks:active,residual})
  }
  if(!candidates.length)return null
  // If exact smaller harmonics tie, retain greatest observed compatible
  // period, not a claim that this is the intended native pixel scale.
  candidates.sort((a,b)=>b.alignment-a.alignment||b.purity-a.purity||b.scale-a.scale)
  const best=candidates[0]
  for(const i of best.residual)mask[i]|=DIAGNOSTIC_FLAGS.mixel
  const {residual,...publicBest}=best
  return {...publicBest,candidatePixels:residual.length,window:{x:x0,y:y0,width:ww,height:hh}}
}
function gcd(a,b){while(b){const t=b;b=a%b;a=t}return a}
function compatible(a,b){
  const g=gcd(a.scale,b.scale)
  // A shared period of 1 is not evidence of a common enlarged grid.
  return g>=2&&mod(a.phaseX-b.phaseX,g)===0&&mod(a.phaseY-b.phaseY,g)===0
}
export function diagnosePixelRefinement(image,opts={}) {
  const {protectedMask,smallComponentMax}=validate(image,opts),{w,h,data}=image,n=w*h
  const mask=new Uint8Array(n),pixels=new Uint32Array(n)
  let visible=0,transparentRgb=0
  for(let i=0;i<n;i++){
    const c=rgba(data,i);pixels[i]=c
    if(c){visible++;if((c&255)<255)mask[i]|=DIAGNOSTIC_FLAGS.partialAlpha}
    else if(data[i*4]||data[i*4+1]||data[i*4+2])transparentRgb++
    if(protectedMask?.[i])mask[i]|=DIAGNOSTIC_FLAGS.protected
  }
  const comp4=components(pixels,w,h,mask,4,smallComponentMax,DIAGNOSTIC_FLAGS.isolated4)
  const comp8=components(pixels,w,h,mask,8,smallComponentMax,DIAGNOSTIC_FLAGS.isolated8)
  detectBlends(pixels,w,h,mask)
  const windows=[],groups=new Map()
  for(let y=0;y<h;y+=WINDOW)for(let x=0;x<w;x+=WINDOW){
    const candidate=analyzeWindow(pixels,w,h,x,y,Math.min(WINDOW,w-x),Math.min(WINDOW,h-y),mask)
    if(candidate){
      windows.push(candidate)
      const key=[candidate.scale,candidate.phaseX,candidate.phaseY].join(':')
      const g=groups.get(key)||{scale:candidate.scale,phaseX:candidate.phaseX,phaseY:candidate.phaseY,count:0}
      g.count++;groups.set(key,g)
    }
  }
  const distinct=[...groups.values()]
  const mixedGrid=distinct.some((a,i)=>distinct.slice(i+1).some(b=>!compatible(a,b)))
  const counts={visible,transparentRgb}
  for(const [name,flag] of Object.entries(DIAGNOSTIC_FLAGS)){
    let total=0,editable=0
    for(const v of mask)if(v&flag){total++;if(!(v&DIAGNOSTIC_FLAGS.protected)&&!(name==='isolated8'&&(v&DIAGNOSTIC_FLAGS.protectedComponent))&&name!=='protectedComponent')editable++}
    counts[name]={total,editable}
  }
  return {width:w,height:h,counts,components:{four:comp4,eight:comp8},
    grid:{status:mixedGrid?'mixed-grid-candidate':windows.length?'local-grid-candidate':'abstain',
      windowSize:WINDOW,windows:windows.slice(0,MAX_COMPONENTS),windowsTruncated:windows.length>MAX_COMPONENTS,
      informativeWindows:windows.length,groups:distinct},mask}
}
export function cleanupPixelSelection(image,opts={}) {
  validate(image,opts)
  const {action,indices}=opts,n=image.w*image.h
  const flags={'remove-partial':DIAGNOSTIC_FLAGS.partialAlpha,'make-opaque':DIAGNOSTIC_FLAGS.partialAlpha,
    'remove-isolated':DIAGNOSTIC_FLAGS.isolated8}
  check(Object.hasOwn(flags,action),'Unsupported cleanup action; blend/mixel candidates require manual editing')
  check(Array.isArray(indices)&&indices.length>0&&indices.length<=Math.min(n,262144),'Select 1–262144 native candidate pixels')
  const {mask}=diagnosePixelRefinement(image,opts),dedup=new Set(indices)
  for(const i of dedup)check(Number.isInteger(i)&&i>=0&&i<n&&(mask[i]&flags[action])&&
    !(mask[i]&DIAGNOSTIC_FLAGS.protected)&&!(action==='remove-isolated'&&(mask[i]&DIAGNOSTIC_FLAGS.protectedComponent)),
    'Selection includes a noncandidate, protected pixel or protected connected component')
  const data=Buffer.from(image.data),changedMask=new Uint8Array(n)
  for(const i of dedup){
    if(action==='make-opaque')data[i*4+3]=255
    else data.fill(0,i*4,i*4+4)
    changedMask[i]=1
  }
  return {image:{w:image.w,h:image.h,data},changedPixels:dedup.size,changedMask}
}
