// Source-only OKLCH ramp planning. Uses core OKLab conversion and exact,
// explicitly approved RGB swatches; never converts an ideal OKLCH point back
// to RGB (gamut clipping could create an unapproved pixel). No art score.
import {oklab,rgbNumber} from '../../core/adaptive-palette.js'
import {mergedRampEdges} from '../../core/material-ramp.js'
import {bitmap,check,hex} from '../../core/raster.js'

const round=x=>Math.round(x*1e6)/1e6
const rgb=/^#[a-f0-9]{6}$/i
const radians=Math.PI/180
const EPS=1e-7
const NEUTRAL=.018, MAX_L_DRIFT=.018, MAX_C_DRIFT=.025, MIN_GAP=.008, MAX_HUE_ERROR=5
const MAX_HUE_DELTA=30
const wrap=h=>((h%360)+360)%360
export const hueDifference=(from,to)=>((wrap(to-from+180))-180)
const dataColor=(b,i)=>hex(b.data.subarray(4*i,4*i+4))
export function oklch(hexColor){
 check(typeof hexColor==='string'&&rgb.test(hexColor),'Expected exact RGB swatch')
 const [l,a,b]=oklab(rgbNumber(hexColor))
 const c=Math.hypot(a,b)
 return {l,c,h:c>=NEUTRAL?wrap(Math.atan2(b,a)/radians):null,lab:[l,a,b]}
}
const ordered=(colors)=>colors.every((row,i)=>!i||row.l-colors[i-1].l>=MIN_GAP-EPS)
function paletteSet(p,label){
 check(Array.isArray(p)&&p.length>0&&p.length<=256&&p.every(c=>typeof c==='string'&&rgb.test(c)),label+' must contain 1–256 exact RGB colors')
 const set=new Set(p.map(c=>c.toLowerCase()))
 check(set.size===p.length,label+' must not repeat colors')
 return set
}
const copyRaster=im=>({...im,data:Buffer.from(im.data)})
const noPlan=(reason)=>({status:'abstain',reason,rows:[],newColors:[],automaticArtScore:false,reward:null})
// Policy is authored data, not free-text instructions. Each role has a finite
// requested signed hue angle. Endpoints and explicit pins are immutable.
// All proposed target RGBs must be in REVIEWED material swatches AND the
// approved project palette. A missing target for any requested role abstains.
export function planMaterialHue(policy){
 check(policy&&typeof policy==='object','Expected material hue policy')
 const {ramp,approvedPalette,materialPalette}=policy
 const allowed=paletteSet(approvedPalette,'Approved palette'),material=paletteSet(materialPalette,'Reviewed material swatches')
 check(Array.isArray(ramp)&&ramp.length>=3&&ramp.length<=12,'Material ramp needs 3–12 ordered tones')
 const seen=new Set()
 const rows=ramp.map((r,i)=>{
  check(r&&typeof r==='object'&&Object.keys(r).every(k=>['role','color','hueDelta','fixed'].includes(k))&&
   typeof r.role==='string'&&r.role.length>0&&r.role.length<=64&&!seen.has(r.role)&&
   typeof r.color==='string'&&rgb.test(r.color)&&Number.isFinite(r.hueDelta)&&Math.abs(r.hueDelta)<=MAX_HUE_DELTA&&
   (r.fixed===undefined||typeof r.fixed==='boolean'),'Invalid ramp role, RGB, or signed hue request')
  seen.add(r.role)
  const color=r.color.toLowerCase(),p=oklch(color),fixed=!!r.fixed||i===0||i===ramp.length-1||r.hueDelta===0
  check(allowed.has(color)&&material.has(color),'All source ramp colors must be approved, reviewed material swatches')
  check(!fixed||r.hueDelta===0,'Fixed endpoint or pinned role cannot request hue shift')
  return {role:r.role,color,hueDelta:r.hueDelta,fixed,...p}
 })
 check(new Set(rows.map(r=>r.color)).size===rows.length&&ordered(rows),'Source ramp must have distinct colors in strictly separated OKLab lightness order')
 if(rows.every(r=>r.fixed))return noPlan('no-hue-shift-request')
 const candidateColors=[...material].filter(c=>allowed.has(c)).sort().map(color=>({color,...oklch(color)}))
 const choices=[]
 for(const r of rows){
  if(r.fixed){choices.push([{...r,cost:0}]);continue}
  if(r.h===null)return noPlan('neutral-hue-undefined:'+r.role)
  const requested=wrap(r.h+r.hueDelta)
  const t=r.c
  const ideal=[r.l,t*Math.cos(requested*radians),t*Math.sin(requested*radians)]
  const options=candidateColors.flatMap(c=>{
   if(c.h===null)return []
   const shift=hueDifference(r.h,c.h)
   if(Math.sign(shift)!==Math.sign(r.hueDelta)||Math.abs(shift)<Math.abs(r.hueDelta)*.6||
      Math.abs(hueDifference(requested,c.h))>MAX_HUE_ERROR+EPS||
      Math.abs(c.l-r.l)>MAX_L_DRIFT+EPS||Math.abs(c.c-r.c)>MAX_C_DRIFT+EPS||c.c<r.c*.75-EPS||c.c>r.c*1.2+EPS)return []
   return [{...c,cost:c.lab.reduce((total,x,i)=>total+(x-ideal[i])**2,0)}]
  })
  if(!options.length)return noPlan('no-approved-hue-target:'+r.role)
  choices.push(options)
 }
 // Ordered global assignment (not independent nearest-neighbor picks). All
 // roles must fit, including fixed endpoints. Costs are distance to ideal hue
 // rotation in core OKLab; deterministic RGB tie-break inherited from sorting.
 let state=choices[0].map(opt=>({opt,cost:opt.cost,path:[opt]}))
 for(let i=1;i<choices.length;i++){
  const next=[]
  for(const opt of choices[i]){
   let best=null
   for(const prev of state)if(opt.l-prev.opt.l>=MIN_GAP-EPS){
    const cost=prev.cost+opt.cost
    if(best===null||cost<best.cost-1e-15)best={opt,cost,path:[...prev.path,opt]}
   }
   if(best)next.push(best)
  }
  state=next
 }
 if(!state.length)return noPlan('no-ordered-approved-ramp')
 const winner=state.reduce((best,s)=>!best||s.cost<best.cost-1e-15?s:best,null)
 return {status:'preview',reason:null,rows:rows.map((r,i)=>{
  const t=winner.path[i]
  return {role:r.role,from:r.color,to:t.color,fixed:r.fixed,requestedHueDegrees:r.hueDelta,
   achievedHueDegrees:r.fixed?0:round(hueDifference(r.h,t.h)),
   before:{l:round(r.l),c:round(r.c),h:r.h===null?null:round(r.h)},
   after:{l:round(t.l),c:round(t.c),h:t.h===null?null:round(t.h)}}
 }),newColors:[],automaticArtScore:false,reward:null}
}

function validMask(mask,n,label){
 check(mask instanceof Uint8Array&&mask.length===n&&mask.every(v=>v===0||v===1),label+' must be an exact binary native mask')
}
// Recompute policy (never trust a caller-provided mapping). Preview only the
// reviewed region, excluding protection and translucent pixels. Reject the
// entire alternative if it merges distinct native contacts or reverses or
// perceptually collapses a strong existing boundary; no dithering/blur.
export function previewMaterialHue(im,policy,{reviewedMask,protectedMask}){
 check(im&&Number.isInteger(im.w)&&Number.isInteger(im.h)&&im.w>0&&im.h>0&&im.w<=256&&im.h<=256&&im.data instanceof Uint8Array&&im.data.length===im.w*im.h*4,'Expected exact native raster up to 256 × 256')
 const n=im.w*im.h
 validMask(reviewedMask,n,'Reviewed mask')
 validMask(protectedMask,n,'Protected mask')
 const plan=planMaterialHue(policy),after=copyRaster(im),changeMask=bitmap(im.w,im.h)
 const counts={reviewedPixels:0,protectedPixels:0,fixedPixels:0,unmappedPixels:0,partialAlphaPixels:0,changedPixels:0}
 const byColor=new Map(plan.rows.map(r=>[r.from,r]))
 const finish=(reason)=>({status:'abstain',reason,plan,after:copyRaster(im),changeMask:bitmap(im.w,im.h),metrics:{...counts,changedPixels:0},automaticArtScore:false,reward:null})
 if(plan.status!=='preview')return finish(plan.reason)
 for(let i=0;i<n;i++)if(reviewedMask[i]){
  counts.reviewedPixels++
  if(protectedMask[i]){counts.protectedPixels++;continue}
  if(im.data[4*i+3]!==255){counts.partialAlphaPixels++;continue}
  const row=byColor.get(dataColor(im,i))
  if(!row){counts.unmappedPixels++;continue}
  if(row.fixed||row.from===row.to){counts.fixedPixels++;continue}
  after.data.set(Buffer.from(row.to.slice(1),'hex'),4*i)
  changeMask.data[4*i+3]=255;counts.changedPixels++
 }
 if(!counts.changedPixels)return finish('no-eligible-visible-role-pixels')
 if(mergedRampEdges(im,after,changeMask))return finish('merged-native-contact')
 const cache=new Map()
 const l=c=>{if(!cache.has(c))cache.set(c,oklch(c).l);return cache.get(c)}
 for(let i=0;i<n;i++){
  const x=i%im.w,y=Math.floor(i/im.w)
  for(const j of [x+1<im.w?i+1:-1,y+1<im.h?i+im.w:-1])if(j>=0&&(changeMask.data[4*i+3]||changeMask.data[4*j+3])&&im.data[4*i+3]===255&&im.data[4*j+3]===255){
   const original=l(dataColor(im,i))-l(dataColor(im,j))
   const revised=l(dataColor(after,i))-l(dataColor(after,j))
   if(Math.abs(original)>=.025&&(original*revised<=0||Math.abs(revised)<.005))
    return finish('strong-lightness-contact-regressed')
  }
 }
 return {status:'preview',reason:null,plan,after,changeMask,metrics:counts,automaticArtScore:false,reward:null}
}
