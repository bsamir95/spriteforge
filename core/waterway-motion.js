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
  return {...world,ripples,eligible,refined}
}
export function waterMotionFrame(prepared,phase){
  check(Number.isSafeInteger(phase),'Water motion phase must be integer')
  const frame=bitmap(prepared.image.w,prepared.image.h)
  prepared.image.data.copy(frame.data)
  const position=[0,1,2,3,2,1],length=[2,3,4,3,2,2]
  for(const r of prepared.ripples){
    const p=((phase+r.offset)%WATER_FRAMES+WATER_FRAMES)%WATER_FRAMES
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
