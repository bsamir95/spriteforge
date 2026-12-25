// Conservative lossy recovery of a nearly-nearest-neighbor square lattice.
// Evidence scores are heuristics, not probabilities or semantic recognition.
import {bitmap,check} from './raster.js'
import {detectNativePixelGrid} from './pixel-grid-refinement.js'

const MAX_SIDE=2048, MAX_PIXELS=4_194_304
const MIN_ALIGN=.91, MIN_LOCAL_ALIGN=.85, MIN_SCORE=.85, MAX_LOSS=.08, MAX_ALPHA_LOSS=.03
const mod=(n,k)=>((n%k)+k)%k
const round=n=>Number(n.toFixed(6))
const canonical=(data,i)=>data[i+3]===0?0:((data[i]*0x1000000+data[i+1]*0x10000+data[i+2]*0x100+data[i+3])>>>0)
function validate(image){
 check(image&&Number.isInteger(image.w)&&Number.isInteger(image.h)&&image.w>0&&image.h>0&&
 image.w<=MAX_SIDE&&image.h<=MAX_SIDE&&image.w*image.h<=MAX_PIXELS&&image.data instanceof Uint8Array&&
 image.data.length===image.w*image.h*4,'Approximate pixel grid requires one RGBA frame at most 2048×2048 (4 megapixels)')
}
function distance(a,b){
 // Alpha transitions remain strong; RGB hidden under fully transparent pixels is canonicalized.
 let d=Math.abs((a&255)-(b&255))
 if((a&255)&&(b&255))for(let s=8;s<=24;s+=8)d=Math.max(d,Math.abs(((a>>>s)&255)-((b>>>s)&255)))
 return d
}
function axis(size){return {weights:new Float64Array(size),strong:new Uint32Array(size),
 regions:Array.from({length:4},()=>new Float64Array(size)),total:0,strongTotal:0}}
function add(a,position,d,region){
 // Ignore tiny numerical differences in alignment evidence, but count ALL
 // canonical differences during reconstruction. Strong edges outweigh light corruption.
 if(d<8)return
 const weight=Math.min(d,96)**2
 a.weights[position]+=weight;a.regions[region][position]+=weight;a.total+=weight
 if(d>=24){a.strong[position]++;a.strongTotal++}
}
function inspect(image){
 validate(image)
 const {w,h,data}=image,pixels=new Uint32Array(w*h),xs=axis(w),ys=axis(h),colors=new Set()
 let minX=w,minY=h,maxX=-1,maxY=-1,visiblePixels=0,partialAlphaPixels=0,transparentRgbCanonicalized=0
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const v=canonical(data,i*4);pixels[i]=v
  if(v){visiblePixels++;if((v&255)!==255)partialAlphaPixels++
   minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)
   if(colors.size<1024)colors.add(v)
  }else if(data[i*4]||data[i*4+1]||data[i*4+2])transparentRgbCanonicalized++
  const region=(x>=w/2?1:0)+(y>=h/2?2:0)
  if(x&&v!==pixels[i-1])add(xs,x,distance(v,pixels[i-1]),region)
  if(y&&v!==pixels[i-w])add(ys,y,distance(v,pixels[i-w]),region)
 }
 return {pixels,xs,ys,content:visiblePixels?{minX,minY,maxX,maxY}:null,evidence:{visiblePixels,partialAlphaPixels,
  transparentRgbCanonicalized,visibleColorsAtLeast:colors.size,
  xStrongTransitions:xs.strongTotal,yStrongTransitions:ys.strongTotal}}
}
function aligned(a,k){
 if(!a.total||!a.strongTotal)return null
 const buckets=new Float64Array(k)
 for(let p=1;p<a.weights.length;p++)buckets[p%k]+=a.weights[p]
 let phase=0
 for(let p=1;p<k;p++)if(buckets[p]>buckets[phase])phase=p
 const ratio=buckets[phase]/a.total
 if(ratio<MIN_ALIGN)return null
 let runner=0,coords=0,strong=0
 for(let p=0;p<k;p++)if(p!==phase)runner=Math.max(runner,buckets[p])
 for(let p=phase||k;p<a.strong.length;p+=k)if(a.strong[p]){coords++;strong+=a.strong[p]}
 if(coords<3||strong<6||strong/a.strongTotal<MIN_ALIGN)return null
 // Independently reject a conflicting substantial region rather than letting
 // a high-detail area conceal another lattice in the aggregate score.
 let minRegional=1,regionsChecked=0
 for(const region of a.regions){
  let total=0,match=0
  for(let p=1;p<region.length;p++)if(region[p]){
   total+=region[p];if(p%k===phase)match+=region[p]
  }
  if(total<a.total*.08)continue
  regionsChecked++
  if(match/total<MIN_LOCAL_ALIGN)return null
  minRegional=Math.min(minRegional,match/total)
 }
 return {phase,weightedAlignment:round(ratio),runnerUpAlignment:round(runner/a.total),
  strongAlignedTransitions:strong,strongTransitions:a.strongTotal,distinctSupportedCoordinates:coords,
  regionalMinAlignment:round(minRegional),regionsChecked}
}
function lattice(content,k,x,y,w,h){
 const left=content.minX-mod(content.minX-x.phase,k),top=content.minY-mod(content.minY-y.phase,k)
 const right=content.maxX+1+mod(x.phase-content.maxX-1,k),bottom=content.maxY+1+mod(y.phase-content.maxY-1,k)
 // Never infer missing content outside the original frame or discard visible edge pixels.
 if(left<0||top<0||right>w||bottom>h||(right-left)/k<3||(bottom-top)/k<3)return null
 return {scale:k,phaseX:x.phase,phaseY:y.phase,crop:{x:left,y:top,width:right-left,height:bottom-top},
  nativeWidth:(right-left)/k,nativeHeight:(bottom-top)/k,
  transparentPadding:{left,top,right:w-right,bottom:h-bottom,discardedPixels:w*h-(right-left)*(bottom-top)},
  alignment:{x,y}}
}
function reconstruct(pixels,w,c,render=false){
 const k=c.scale,{x:left,y:top,width,height}=c.crop,area=k*k
 const output=render?bitmap(c.nativeWidth,c.nativeHeight):null
 const votes=new Map()
 let changedPixels=0,alphaChangedPixels=0,visibilityChangedPixels=0,visibleUnionPixels=0,rgbaAbsoluteDelta=0,alphaAbsoluteDelta=0,maxChannelDelta=0,nonUniformBlocks=0
 let n=0
 for(let y=top;y<top+height;y+=k)for(let x=left;x<left+width;x+=k,n++){
  votes.clear();let best=0,count=0
  for(let row=y;row<y+k;row++)for(let col=x;col<x+k;col++){
   const v=pixels[row*w+col],vcount=(votes.get(v)||0)+1;votes.set(v,vcount)
   if(vcount>count){best=v;count=vcount}
  }
  // Never invent a color, average pixels or choose an unresolved tie.
  if(count<=area/2)return null
  if(count!==area)nonUniformBlocks++
  if(output)output.data.writeUInt32BE(best,n*4)
  for(const [v,amount] of votes){
   if(v||best)visibleUnionPixels+=amount
   if(v===best)continue
   changedPixels+=amount
   const a=v&255,b=best&255
   if(a!==b){alphaChangedPixels+=amount;alphaAbsoluteDelta+=Math.abs(a-b)*amount}
   if((a===0)!==(b===0))visibilityChangedPixels+=amount
   for(let s=0;s<=24;s+=8){
    const d=Math.abs(((v>>>s)&255)-((best>>>s)&255))
    rgbaAbsoluteDelta+=d*amount;maxChannelDelta=Math.max(maxChannelDelta,d)
   }
  }
 }
 if(!visibleUnionPixels||changedPixels/visibleUnionPixels>MAX_LOSS||alphaChangedPixels/visibleUnionPixels>MAX_ALPHA_LOSS)return null
 const loss={changedPixels,alphaChangedPixels,visibilityChangedPixels,visibleUnionPixels,
  changedVisibleFraction:round(changedPixels/visibleUnionPixels),alphaChangedVisibleFraction:round(alphaChangedPixels/visibleUnionPixels),
  rgbaAbsoluteDelta,alphaAbsoluteDelta,maxChannelDelta,nonUniformBlocks,totalBlocks:c.nativeWidth*c.nativeHeight,
  canonicalReconstructionExact:changedPixels===0}
 return {image:output,loss}
}
function diagnose(image,{includeExactAlternatives=false}={}){
 const r=inspect(image),base={width:image.w,height:image.h,evidence:r.evidence,candidates:[]}
 if(!r.content)return {...r,result:{...base,status:'abstain',reason:'empty-image'}}
 if(r.evidence.visibleColorsAtLeast<2||r.xs.strongTotal<6||r.ys.strongTotal<6)
  return {...r,result:{...base,status:'abstain',reason:'insufficient-two-axis-evidence'}}
 const candidates=[],exact=includeExactAlternatives?detectNativePixelGrid(image).candidates:[]
 for(let k=2;k<=16;k++){
  const x=aligned(r.xs,k),y=aligned(r.ys,k)
  if(!x||!y)continue
  const c=lattice(r.content,k,x,y,image.w,image.h)
  if(!c)continue
  const recovered=reconstruct(r.pixels,image.w,c)
  if(!recovered)continue
  const loss=recovered.loss
  // Exact matches belong to the existing exact-grid workflow, never an approximate repair.
  if(loss.canonicalReconstructionExact){
   if(!includeExactAlternatives)return {...r,result:{...base,status:'abstain',reason:'exact-grid-available'}}
   continue
  }
  const score=Math.min(x.weightedAlignment,y.weightedAlignment,x.regionalMinAlignment,y.regionalMinAlignment)*(1-loss.changedVisibleFraction)
  if(score<MIN_SCORE)continue
  candidates.push({...c,loss,confidence:{score:round(score),kind:'heuristic-not-probability'}})
 }
 // Explicit opt-in can review a coarser majority recovery even when a
 // finer exact lattice exists (e.g. corruption aligned to 2×2 subcells).
 // Never hide the loss-free alternative, infer intent, or permit a competing
 // non-harmonic lattice to bypass the exact-first policy.
 if(exact.length){
  const exactGridScales=exact.map(c=>c.scale).sort((a,b)=>b-a)
  const compatible=candidates.filter(c=>exact.every(e=>c.scale>e.scale&&c.scale%e.scale===0&&
   mod(c.phaseX-e.phaseX,e.scale)===0&&mod(c.phaseY-e.phaseY,e.scale)===0))
  candidates.splice(0,candidates.length,...compatible)
  if(!candidates.length)return {...r,result:{...base,exactGridScales,status:'abstain',reason:'exact-grid-available'}}
  for(const c of candidates)c.exactAlternativeScales=exactGridScales
 }
 candidates.sort((a,b)=>b.scale-a.scale)
 for(const c of candidates)c.harmonicScales=candidates.filter(other=>other!==c&&
  (other.scale%c.scale===0||c.scale%other.scale===0)&&
  mod(other.phaseX-c.phaseX,Math.min(other.scale,c.scale))===0&&mod(other.phaseY-c.phaseY,Math.min(other.scale,c.scale))===0).map(v=>v.scale)
 return {...r,result:{...base,candidates,...(exact.length?{exactGridScales:exact.map(c=>c.scale).sort((a,b)=>b-a)}:{}),status:candidates.length===0?'abstain':exact.length?'ambiguous':candidates.length===1?'candidate':'ambiguous',
  reason:exact.length?'exact-and-approximate-grid-scales':candidates.length===0?'no-high-confidence-approximate-grid':candidates.length===1?'one-approximate-grid':'multiple-approximate-grid-scales'}}
}
export function detectApproximatePixelGrid(image,options){return diagnose(image,options).result}
export function unzoomApproximatePixelGrid(image,chosen,options){
 check(chosen&&Number.isInteger(chosen.scale)&&Number.isInteger(chosen.phaseX)&&Number.isInteger(chosen.phaseY)&&chosen.crop&&
 ['x','y','width','height'].every(k=>Number.isInteger(chosen.crop[k])),'Choose a reviewed approximate grid scale, phases and crop')
 const {pixels,result}=diagnose(image,options)
 const candidate=result.candidates.find(c=>c.scale===chosen.scale&&c.phaseX===chosen.phaseX&&c.phaseY===chosen.phaseY&&
 ['x','y','width','height'].every(k=>c.crop[k]===chosen.crop[k]))
 check(candidate,'Chosen approximate pixel grid is no longer a supported candidate')
 const out=reconstruct(pixels,image.w,candidate,true)
 check(out,'Approximate grid reconstruction failed; no output')
 return {image:out.image,candidate,evidence:result.evidence,sourceWidth:image.w,sourceHeight:image.h,loss:out.loss,
  canonicalReconstructionExact:out.loss.canonicalReconstructionExact}
}
