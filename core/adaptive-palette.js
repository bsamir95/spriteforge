// Deterministic, bounded shared RGB palette in perceptual OKLab space.
// Exact medoids are source RGBs (or allowed project RGBs). No dithering,
// interpolation, alpha conversion or inferred material segmentation.
import {bitmap,check} from './raster.js'
const cap=8192
export const rgbNumber=s=>Number.parseInt(s.slice(1),16)
export const rgbHex=n=>'#'+n.toString(16).padStart(6,'0')
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}
export function oklab(rgb){
 const r=linear(rgb>>>16),g=linear((rgb>>>8)&255),b=linear(rgb&255)
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b)
 const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b)
 const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
 return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]
}
const distance=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2
const rounded=n=>Math.round(n*10000)/10000
function nearest(point,choices){
 let best=choices[0],d=Infinity
 for(const c of choices){const v=distance(point,c.lab);if(v<d-1e-15||Math.abs(v-d)<=1e-15&&c.rgb<best.rgb){best=c;d=v}}
 return {best,d}
}

export function adaptivePalette(images,{maxColors,pinnedColors=[],allowedColors,protectedMask,protectedMasks}={}){
 check(Array.isArray(images)&&images.length&&Number.isInteger(maxColors)&&maxColors>=2&&maxColors<=64,'Choose 2–64 shared palette colors')
 const w=images[0].w,h=images[0].h
 // Explicit per-image masks opt in to differently sized group artwork.
 // Existing same-size unique-frame inputs retain their exact contract.
 const mixed=protectedMasks!==undefined
 if(mixed){
  check(!protectedMask&&Array.isArray(protectedMasks)&&protectedMasks.length===images.length,'Supply one protection mask per group image')
  check(images.every(b=>Number.isInteger(b.w)&&Number.isInteger(b.h)&&b.w>0&&b.h>0&&b.data instanceof Uint8Array&&b.data.length===b.w*b.h*4)&&
   images.reduce((sum,b)=>sum+b.w*b.h,0)<=4194304,'Palette refinement exceeds the 4 megapixel group budget')
 }else{
  check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w*h*images.length<=4194304&&
   images.every(b=>b.w===w&&b.h===h&&b.data instanceof Uint8Array&&b.data.length===w*h*4),'Palette refinement exceeds the 4 megapixel unique-frame budget')
 }
 check(Array.isArray(pinnedColors)&&pinnedColors.every(c=>/^#[a-fA-F0-9]{6}$/.test(c))&&(!allowedColors||Array.isArray(allowedColors)&&allowedColors.length<=256&&allowedColors.every(c=>/^#[a-fA-F0-9]{6}$/.test(c))), 'Invalid adaptive palette RGB colors')
 if(mixed)check(protectedMasks.every((mask,i)=>!mask||(mask.w===images[i].w&&mask.h===images[i].h&&mask.data.length===mask.w*mask.h*4)),'Protected palette mask dimensions differ')
 else check(!protectedMask||(protectedMask.w===w&&protectedMask.h===h&&protectedMask.data.length===w*h*4),'Protected palette mask dimensions differ')
 const histogram=new Map(),protectedColors=new Set()
 let visiblePixels=0
 for(const [index,b] of images.entries())for(let i=0;i<b.data.length;i+=4){
  const a=b.data[i+3];if(!a)continue
  const n=b.data[i]*65536+b.data[i+1]*256+b.data[i+2]
  let item=histogram.get(n)
  if(!item){check(histogram.size<cap,'Adaptive palette supports up to 8192 distinct visible RGB colors');item={rgb:n,lab:oklab(n),pixels:0,weight:0};histogram.set(n,item)}
  item.pixels++;item.weight+=a;visiblePixels++
  if((mixed?protectedMasks[index]:protectedMask)?.data[i+3])protectedColors.add(n)
 }
 check(histogram.size,'No visible colors to refine')
 const source=[...histogram.values()].sort((a,b)=>a.rgb-b.rgb)
 const explicitPins=pinnedColors.map(rgbNumber)
 check(new Set(explicitPins).size===explicitPins.length,'Pinned colors must be distinct')
 check(explicitPins.every(n=>histogram.has(n)),'Pinned colors must occur in the source artwork')
 const pins=new Set([...explicitPins,...protectedColors])
 check(pins.size<=maxColors,'Pinned and protected colors exceed the target palette size')
 const choices=allowedColors?[...new Set(allowedColors.map(rgbNumber))].sort((a,b)=>a-b).map(rgb=>({rgb,lab:oklab(rgb)})):source
 check(choices.length>0,'Locked project palette is empty')
 const choiceByRgb=new Map(choices.map(x=>[x.rgb,x]))
 check([...pins].every(n=>choiceByRgb.has(n)),'Pinned or protected colors are outside the locked project palette')
 // When all visible colors already fit the allowed set and target, preserve
 // exact original RGB, rather than moving visually equivalent medoids.
 let centers
 if(source.length<=maxColors&&source.every(p=>choiceByRgb.has(p.rgb)))centers=source.map(p=>choiceByRgb.get(p.rgb))
 else{
  centers=[...pins].sort((a,b)=>a-b).map(n=>choiceByRgb.get(n))
  const ideal=allowedColors?source.map(p=>nearest(p.lab,choices).best):source
  if(!centers.length){
    const strongest=[...source].sort((a,b)=>b.weight-a.weight||a.rgb-b.rgb)[0]
    centers.push(allowedColors?nearest(strongest.lab,choices).best:strongest)
  }
  const bestDistances=source.map(p=>nearest(p.lab,centers).d)
  const used=new Set(centers.map(c=>c.rgb))
  while(centers.length<maxColors&&centers.length<choices.length){
   let pick=null,error=0
   for(let i=0;i<source.length;i++){
     const target=ideal[i]
     if(used.has(target.rgb))continue
     const gain=(bestDistances[i]-distance(source[i].lab,target.lab))*source[i].weight
     if(gain>error+1e-12||gain>0&&Math.abs(gain-error)<=1e-12&&(!pick||target.rgb<pick.rgb)){pick=target;error=gain}
   }
   if(!pick)break
   centers.push(pick);used.add(pick.rgb)
   for(let i=0;i<source.length;i++)bestDistances[i]=Math.min(bestDistances[i],distance(source[i].lab,pick.lab))
  }
  // Lloyd update: nearest actual RGB medoid to each weighted centroid,
  // never average into an invented color. Keep pinned centers immutable.
  const score=cs=>source.reduce((n,p)=>n+nearest(p.lab,cs).d*p.weight,0)
  for(let iteration=0;iteration<4;iteration++){
   const clusters=new Map(centers.map(c=>[c.rgb,[]]))
   for(const p of source)clusters.get(nearest(p.lab,centers).best.rgb).push(p)
   const next=[],reserved=new Set(centers.map(c=>c.rgb))
   for(const center of [...centers].sort((a,b)=>a.rgb-b.rgb)){
    const group=clusters.get(center.rgb)
    if(pins.has(center.rgb)||!group.length){next.push(center);continue}
    reserved.delete(center.rgb)
    const weighted=[0,0,0];let total=0
    for(const p of group){total+=p.weight;for(let i=0;i<3;i++)weighted[i]+=p.lab[i]*p.weight}
    const mean=weighted.map(x=>x/total)
    const eligible=(allowedColors?choices:group).filter(c=>!reserved.has(c.rgb))
    const replacement=eligible.length?nearest(mean,eligible).best:center
    reserved.add(replacement.rgb);next.push(replacement)
   }
   if(score(next)>score(centers)+1e-9)break
   if(next.map(c=>c.rgb).sort((a,b)=>a-b).join(',')===centers.map(c=>c.rgb).sort((a,b)=>a-b).join(','))break
   centers=next
  }
 }
 const mapping=new Map(),usedColors=new Set()
 let changedPixels=0,sumDelta=0,maxDelta=0;const errors=[]
 for(const p of source){
  const {best,d}=nearest(p.lab,centers),delta=Math.sqrt(d)*100
  mapping.set(p.rgb,best.rgb);usedColors.add(best.rgb)
  if(best.rgb!==p.rgb)changedPixels+=p.pixels
  sumDelta+=delta*p.pixels;maxDelta=Math.max(maxDelta,delta);errors.push([delta,p.pixels])
 }
 errors.sort(([a],[b])=>a-b)
 let accumulated=0,p95Delta=0;for(const [delta,count] of errors){accumulated+=count;p95Delta=delta;if(accumulated>=Math.ceil(visiblePixels*.95))break}
 const rows=source.filter(p=>mapping.get(p.rgb)!==p.rgb).sort((a,b)=>b.pixels-a.pixels||a.rgb-b.rgb)
 return {palette:[...usedColors].sort((a,b)=>a-b).map(rgbHex),mapping,
  mappingSummary:rows.slice(0,16).map(p=>({from:rgbHex(p.rgb),to:rgbHex(mapping.get(p.rgb)),pixels:p.pixels})),
  metrics:{sourceColors:source.length,outputColors:usedColors.size,changedSourceColors:rows.length,
    changedPixels,visiblePixels,pinnedColors:explicitPins.sort((a,b)=>a-b).map(rgbHex),
    protectedColors:[...protectedColors].sort((a,b)=>a-b).map(rgbHex),
    paletteLocked:!!allowedColors,meanDeltaE:rounded(sumDelta/visiblePixels),maxDeltaE:rounded(maxDelta),p95DeltaE:rounded(p95Delta),transparentRgbCanonicalized:true,distanceMetric:'OKLab × 100'}}
}
export function applyAdaptivePalette(image,mapping){
 const out=bitmap(image.w,image.h)
 for(let i=0;i<image.data.length;i+=4){
  const a=image.data[i+3];if(!a)continue
  const rgb=image.data[i]*65536+image.data[i+1]*256+image.data[i+2],target=mapping.get(rgb)
  check(target!==undefined,'Palette mapping is missing a visible source color')
  out.data[i]=target>>>16;out.data[i+1]=(target>>>8)&255;out.data[i+2]=target&255;out.data[i+3]=a
 }
 return out
}

// Inspect one image under a solved, shared mapping. Weight fit uses the
// solver histogram's alpha weights; visible-pixel error reporting mirrors
// the original single-asset metrics and never hides a small asset's loss.
export function adaptivePaletteImageMetrics(image,mapping,{protectedMask,pinnedColors=[]}={}){
 const histogram=new Map(),protectedColors=new Set(),usedColors=new Set()
 let visiblePixels=0,protectedVisiblePixels=0
 for(let i=0;i<image.data.length;i+=4){
  if(!image.data[i+3])continue
  const rgb=image.data[i]*65536+image.data[i+1]*256+image.data[i+2]
  histogram.set(rgb,(histogram.get(rgb)??0)+1);visiblePixels++
  if(protectedMask?.data[i+3]){protectedColors.add(rgb);protectedVisiblePixels++}
 }
 check(visiblePixels,'No visible colors to refine in this group asset')
 let changedPixels=0,changedSourceColors=0,sum=0,max=0
 const errors=[]
 for(const [rgb,count] of histogram){
  const target=mapping.get(rgb);check(target!==undefined,'Palette mapping is missing a visible source color')
  if(protectedColors.has(rgb))check(target===rgb,'Protected group palette color changed')
  usedColors.add(target)
  const delta=Math.sqrt(distance(oklab(rgb),oklab(target)))*100
  sum+=delta*count;max=Math.max(max,delta);errors.push([delta,count])
  if(target!==rgb){changedPixels+=count;changedSourceColors++}
 }
 errors.sort(([a],[b])=>a-b)
 let accumulated=0,p95=0
 for(const [delta,count] of errors){accumulated+=count;p95=delta;if(accumulated>=Math.ceil(visiblePixels*.95))break}
 const pins=pinnedColors.map(rgbNumber).filter(rgb=>histogram.has(rgb)).sort((a,b)=>a-b)
 check(pins.every(rgb=>mapping.get(rgb)===rgb),'Pinned group palette color changed')
 return {sourceColors:histogram.size,outputColors:usedColors.size,changedSourceColors,changedPixels,visiblePixels,
  protectedVisiblePixels,protectedColors:[...protectedColors].sort((a,b)=>a-b).map(rgbHex),pinnedColors:pins.map(rgbHex),
  meanDeltaE:rounded(sum/visiblePixels),p95DeltaE:rounded(p95),maxDeltaE:rounded(max)}
}
