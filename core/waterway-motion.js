import {bitmap,blit,check,color} from './raster.js'
import {waterway} from './waterway-art.js'

export const WATER_FRAMES=6
export const WATER_FRAME_MS=120
const baseTone=color('#2c586b')
const rippleTone=color('#326474')
const brightTone=color('#487b85')
const refinedBase=['#305f70','#326474','#346879'].map(color)
const refinedRipple=color('#487b85'),refinedBright=color('#5e9295')
const hash=(x,y,seed)=>{
  let n=Math.imul(x+1,374761393)^Math.imul(y+1,668265263)^seed
  n=Math.imul(n^(n>>>13),1274126177)
  return (n^(n>>>16))>>>0
}
const same=(data,i,c)=>data[i]===c[0]&&data[i+1]===c[1]&&data[i+2]===c[2]&&data[i+3]===255

// Legacy wavelets are horizontal and require eight contiguous eligible
// pixels. A legal narrow stream may have deep water but not eight pixels
// across. When legacy selection produced none (or mixed flow is requested), use short, sparse pulses
// travelling along the dominant cardinal direction of the nearest authored
// river segment. No undeclared flow for tiny lakes; never relax eligibility.
function shortFlowRipples(recipe,eligible,{wideRipples=[],narrowOnly=false}={}){
 const {width:w,height:h,seed}=recipe
 const segments=recipe.rivers.flatMap(path=>path.slice(1).map((end,i)=>{
  const a=path[i],dx=end[0]-a[0],dy=end[1]-a[1],len2=dx*dx+dy*dy
  return {a,end,dx,dy,len2,step:Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)]}
 }))
 const direction=(x,y)=>{
  let best=null,distance=Infinity
  for(const s of segments){
   if(!s.len2)continue
   const t=Math.max(0,Math.min(1,((x+.5-s.a[0])*s.dx+(y+.5-s.a[1])*s.dy)/s.len2))
   const d=Math.hypot(x+.5-s.a[0]-s.dx*t,y+.5-s.a[1]-s.dy*t)
   const radius=(s.a[2]+(s.end[2]-s.a[2])*t)/2
   if(d<=radius&&d<distance){distance=d;best=narrowOnly&&radius>10?null:s.step}
  }
  return best
 }
 const used=new Set(),result=[]
 // In mixed mode keep the existing wide ripples and their immediate
 // surroundings quiet. No new pulse may touch any of their trajectories.
 for(const r of wideRipples)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=8;dx++){
   const x=r.x+dx,y=r.y+dy
   if(x>=0&&x<w&&y>=0&&y<h)used.add(y*w+x)
 }
 for(let by=0;by<h;by+=16)for(let bx=0;bx<w;bx+=16){
  let choice=null,rank=Infinity
  for(let y=Math.max(3,by);y<Math.min(h-3,by+16);y++)for(let x=Math.max(3,bx);x<Math.min(w-3,bx+16);x++){
   const n=y*w+x
   if(!eligible[n]||used.has(n))continue
   const step=direction(x,y)
   if(!step)continue
   const cells=[]
   for(let i=0;i<4;i++){
    const xx=x+step[0]*i,yy=y+step[1]*i,k=yy*w+xx
    if(xx<bx||xx>=Math.min(w,bx+16)||yy<by||yy>=Math.min(h,by+16)||!eligible[k]||used.has(k))break
    cells.push(k)
   }
   if(cells.length!==4)continue
   const score=hash(x,y,seed+97)
   if(score<rank){rank=score;choice={kind:'short-flow',x,y,cells,step,offset:(score>>>13)%WATER_FRAMES}}
  }
  if(choice){result.push(choice);choice.cells.forEach(n=>used.add(n))}
 }
 return result
}
export const waterRippleCandidates=(r,w)=>r.kind==='short-flow'?r.cells:Array.from({length:7},(_,i)=>r.y*w+r.x+i)
export const shortFlowRippleCount=p=>p.ripples.filter(r=>r.kind==='short-flow').length
export const waterMotionProfileMetadata=p=>{
 const short=shortFlowRippleCount(p)
 return {...(short?{shortFlowRippleCount:short}:{}),...(p.motionProfile?{motionProfile:p.motionProfile}:short?{motionProfile:'narrow-flow-fallback-v1'}:{})}
}

// A small, temporally coherent pulse changes only existing deep-water base ink.
// Never alter static shallow bands, original ripples, land, bridge or cast shadow.
export function prepareWaterMotion(recipe) {
  const world=waterway(recipe),{image,mask,deckMask}=world,{w,h}=image
  const eligible=new Uint8Array(w*h),refined=recipe.artRevision===2
  const safe=(x,y)=>{
    if(x<3||x>=w-3||y<3||y>=h-3)return false
    const i=(y*w+x)*4
    if(!(refined?refinedBase.some(c=>same(image.data,i,c)):same(image.data,i,baseTone))||mask.data[i]!==255)return false
    for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
      const n=((y+dy)*w+x+dx)*4
      if(mask.data[n]!==255||deckMask?.data[n]===255)return false
    }
    return true
  }
  for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++)if(safe(x,y))eligible[y*w+x]=1
  const ripples=[]
  // Jittered stratification prevents visual rows of identical wavelets.
  for(let by=0;by<h;by+=13)for(let bx=0;bx<w;bx+=19){
    const k=hash(bx,by,recipe.seed)
    const x=bx+3+k%10,y=by+2+(k>>>8)%7
    if(x+7>=w||y>=h)continue
    if(!Array.from({length:8},(_,p)=>eligible[y*w+x+p]).every(Boolean))continue
    if((k>>>20)%5===0)continue
    ripples.push({x,y,offset:(k>>>13)%WATER_FRAMES,bright:((k>>>28)&3)===0})
  }
  const mixed=recipe.motionProfile==='mixed-flow-v1'
  // Legacy fallback is deliberately unchanged. Opt-in mixed terrain adds
  // sparse flow only on authored narrow river segments (16–20px wide),
  // retaining every existing pond/wide ripple and static water pixel.
  const selected=ripples.length
    ? mixed?[...ripples,...shortFlowRipples(recipe,eligible,{wideRipples:ripples,narrowOnly:true})]:ripples
    : shortFlowRipples(recipe,eligible)
  return {...world,ripples:selected,eligible,refined,...(mixed?{motionProfile:'mixed-flow-v1'}:{})}
}
export function waterMotionFrame(prepared,phase){
  check(Number.isSafeInteger(phase),'Water motion phase must be integer')
  const frame=bitmap(prepared.image.w,prepared.image.h)
  prepared.image.data.copy(frame.data)
  const position=[0,1,2,3,2,1],length=[2,3,4,3,2,2]
  for(const r of prepared.ripples){
    const p=((phase+r.offset)%WATER_FRAMES+WATER_FRAMES)%WATER_FRAMES
    if(r.kind==='short-flow'){
      // Grow, traverse four pixels, dissolve, then reappear on the next loop.
      // Unlike a color pulse, this changes the occupied ripple coordinates.
      const phases=[[0],[0,1],[1,2],[2,3],[3],[]]
      for(const n of phases[p])frame.data.set(prepared.refined?refinedRipple:rippleTone,r.cells[n]*4)
      continue
    }
    for(let n=0;n<length[p];n++){
      const i=(r.y*frame.w+r.x+position[p]+n)*4
      frame.data.set(prepared.refined?(r.bright&&p===2&&n===1?refinedBright:refinedRipple):(r.bright&&p===2&&n===1?brightTone:rippleTone),i)
    }
  }
  return frame
}
export function waterMotionAtlas(prepared){
  const frames=Array.from({length:WATER_FRAMES},(_,i)=>waterMotionFrame(prepared,i))
  const {w,h}=prepared.image
  const atlas=bitmap(3*w,2*h)
  frames.forEach((frame,i)=>blit(atlas,frame,(i%3)*w,Math.floor(i/3)*h))
  return {atlas,frames}
}
