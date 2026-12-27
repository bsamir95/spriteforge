// Full-tone, explicitly assigned material-ramp adaptation. No material
// inference, geometry conversion, generated shading or source writes.
import { createHash } from 'node:crypto'
import {materials} from './content.js'
import {asset,id,label,register,result,rgb,tools,z} from './registry.js'
import {bitmap,check,png,hex} from './raster.js'
import {findAsset,findLayer,digest} from './store.js'
import {materialRasterTarget} from './material-samples.js'
import {protectedRasterMask} from './protected-regions.js'
import {namedMaterialMask} from './material-mask-validation.js'
import {mergedRampEdges} from './material-ramp.js'
import {oklab,rgbNumber,rgbHex} from './adaptive-palette.js'
import {optimizeMaterialDetail,measureInternalStrongCollapse} from './material-detail-mapping.js'

const part=z.strictObject({layerId:id,materialMaskId:id.optional().describe("Optional named material mask ID; only the reviewed canvas scope is used"),projectMaterial:z.enum(Object.keys(materials)),
 pinnedColors:z.array(rgb).max(32).default([]),outlineColors:z.array(rgb).max(16).default([]),
 mode:z.enum(['auto','absolute-lightness','relative-lightness','restore-ordered-contrast']).default('auto'),detailPalette:z.array(rgb).min(5).max(12).optional(),
 contrastPalette:z.array(rgb).min(3).max(12).optional(),preserveContacts:z.literal(true).optional()})
const fields={...asset,parts:z.array(part).min(1).max(6).refine(parts=>{
 const groups=new Map()
 for(const p of parts){
  const prior=groups.get(p.layerId)??[]
  if(prior.length&&(!p.materialMaskId||prior.some(q=>!q||q===p.materialMaskId)))return false
  prior.push(p.materialMaskId);groups.set(p.layerId,prior)
 }
 return true
},'Choose each isolated part once')}
const stamp=z.string().regex(/^[a-f0-9]{64}$/)
const example={assetId:'reference',parts:[{layerId:'wood',projectMaterial:'wood',outlineColors:['#29242b']},
 {layerId:'glass',projectMaterial:'glass',pinnedColors:['#ffffff']}]}
const encode=image=>png(image).toString('base64')
const L=n=>oklab(n)[0]
const rounded=n=>Math.round(n*10000)/10000
function nearest(value,positions){
 let best=0
 for(let i=1;i<positions.length;i++)if(Math.abs(value-positions[i])<Math.abs(value-positions[best]))best=i
 return best
}
function uniquePins(p){
 const list=[...p.pinnedColors,...p.outlineColors].map(rgbNumber)
 check(new Set(list).size===list.length,'Pinned and outline swatches must be distinct')
 return new Set(list)
}
// Luminance order is guaranteed across remapped tones. A low-contrast or
// single-tone source does not automatically get stretched across the ramp.
export function planToneMapping(colors,ramp,requestedMode='auto'){
 check(Array.isArray(colors)&&colors.length<=1024&&colors.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffff)&&new Set(colors).size===colors.length,
  'Material part supports at most 1024 distinct editable source RGB colors')
 check(Array.isArray(ramp)&&ramp.length===4&&ramp.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffff),
  'Project material requires four RGB tones')
 const ls=ramp.map(L)
 check(ls.every((v,i)=>!i||v>ls[i-1]+1e-7),'Project material ramp must be ordered darkest to lightest in OKLab')
 const rows=colors.map(n=>({n,l:L(n)})).sort((a,b)=>a.l-b.l||a.n-b.n)
 const range=rows.length?rows.at(-1).l-rows[0].l:0
 const broad=range>=.08&&rows.length>=2
 check(requestedMode!=='relative-lightness'||broad,'Relative adaptation needs at least two tones and a distinct source lightness range')
 const mode=requestedMode==='auto'?(broad?'relative-lightness':'absolute-lightness'):requestedMode
 const targetPositions=mode==='relative-lightness'?ls.map(v=>(v-ls[0])/(ls[3]-ls[0])):ls
 const mapping=new Map(rows.map(({n,l})=>[n,ramp[nearest(mode==='relative-lightness'?(l-rows[0].l)/range:l,targetPositions)]]))
 return {mapping,mode,sourceLightnessSpan:rounded(range)}
}
// A narrow ordered source still contains spatial tone identities. Restore
// only explicitly chosen target ranks; flat/noisy/ambiguous data abstains.
function orderedContrast(raw,eligible,counts,colors){
 const rows=[...counts].map(([n,pixels])=>({n,pixels,l:L(n)})).sort((a,b)=>a.l-b.l||a.n-b.n)
 const target=colors.map(rgbNumber),ls=target.map(L)
 check(rows.length===target.length,'Ordered contrast requires the exact same number of editable source and target tones')
 check(ls.every((v,i)=>!i||v>ls[i-1]+1e-7),'Contrast palette must be strictly ordered darkest to lightest')
 const span=rows.at(-1).l-rows[0].l,targetSpan=ls.at(-1)-ls[0]
 check(span>=.008&&span<.08,'Ordered contrast needs a narrow but distinct source lightness span (0.008 to below 0.08)')
 const minGap=Math.min(...rows.slice(1).map((v,i)=>v.l-rows[i].l))
 check(minGap>=.002,'Source tones are too close or ambiguous for ordered contrast restoration')
 check(targetSpan>=.08&&targetSpan>span,'Contrast palette must expand the source lightness range')
 const adjoining=new Set()
 for(let i=0;i<eligible.length;i++)if(eligible[i]){
  const n=raw.data.readUIntBE(i*4,3),x=i%raw.w,y=Math.floor(i/raw.w)
  for(const j of [x+1<raw.w?i+1:-1,y+1<raw.h?i+raw.w:-1])if(j>=0&&eligible[j]&&raw.data.readUIntBE(j*4,3)===n)adjoining.add(n)
 }
 check(rows.every(r=>r.pixels>=3&&adjoining.has(r.n)),'Every source tone needs at least three eligible pixels and a same-tone neighboring pair')
 return {mapping:new Map(rows.map((r,i)=>[r.n,target[i]])),mode:'restore-ordered-contrast',sourceLightnessSpan:rounded(span),
  restoration:{sourceLightnessSpan:rounded(span),targetLightnessSpan:rounded(targetSpan),sourceToneCount:rows.length,
   targetToneCount:target.length,minSourceLightnessGap:rounded(minGap),collapsedEligibleTones:0}}
}
function materialRamp(style,name){
 const raw=style.materials&&Object.hasOwn(style.materials,name)?style.materials[name]:undefined
 check(Array.isArray(raw)&&raw.length===4&&raw.every(v=>rgb.safeParse(v).success),'Save a four-tone project '+name+' ramp first')
 const tones=raw.map(v=>v.toLowerCase()),allowed=new Set(style.palette.map(c=>c.toLowerCase()))
 check(!style.locked||tones.every(c=>allowed.has(c)),'All project material tones must belong to the locked project palette')
 return tones
}
// Build exact fixed-contact constraints only from visible opaque composite
// neighbors outside the one eligible layer mask. Never infer translucent art.
function fixedContacts(before,eligible){
 const {w,h,data}=before,limits=new Map(),pairs=[],cache=new Map()
 let skippedPartialContacts=0
 const light=n=>{if(!cache.has(n))cache.set(n,L(n));return cache.get(n)}
 for(let i=0;i<eligible.length;i++)if(eligible[i]){
  const x=i%w,y=Math.floor(i/w),n=data.readUIntBE(i*4,3),a=light(n)
  for(const j of [x>0?i-1:-1,x+1<w?i+1:-1,y>0?i-w:-1,y+1<h?i+w:-1])if(j>=0&&!eligible[j]){
   const alpha=data[j*4+3];if(alpha!==255){if(alpha)skippedPartialContacts++;continue}
   const b=light(data.readUIntBE(j*4,3)),old=a-b
   if(Math.abs(old)<.005)continue
   const strong=Math.abs(old)>=.025
   pairs.push({n,b,old,strong})
   if(strong){
    const range=limits.get(n)??[-Infinity,Infinity]
    if(old>0)range[0]=Math.max(range[0],b+.005)
    else range[1]=Math.min(range[1],b-.005)
    limits.set(n,range)
   }
  }
 }
 function metrics(mapping){
  let strongEdges=0,reversedEdges=0,reversedStrongEdges=0,collapsedStrongEdges=0
  for(const {n,b,old,strong} of pairs){
   const next=light(mapping.get(n))-b,reversed=Math.abs(next)>=.005&&old*next<0
   if(reversed)reversedEdges++
   if(strong){strongEdges++;if(Math.abs(next)<.005)collapsedStrongEdges++;if(reversed)reversedStrongEdges++}
  }
  return {edges:pairs.length,strongEdges,reversedEdges,reversedStrongEdges,collapsedStrongEdges,skippedPartialContacts}
 }
 return {limits,metrics}
}
function buildPart(c,a,p,before,protection,scope){
 const {layer}=materialRasterTarget(c.p,{assetId:a.id,layerId:p.layerId})
 check(layer.opacity===1&&layer.blend==='normal'&&!layer.nativeContour,
  'Adaptation needs an isolated normal-blend raster layer without linked contour')
 const raw=c.store.pixels(a,layer.pixels),{w,h}=raw
 const without=c.store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
 const ramp=materialRamp(c.p.style,p.projectMaterial),pins=uniquePins(p)
 const seen=new Set(),counts=new Map(),eligible=new Uint8Array(w*h)
 const metrics={visibleRawPixels:0,editablePixels:0,changedPixels:0,pinnedPixels:0,protectedPixels:0,
  partialAlphaPixels:0,nonIsolatedPixels:0,unmappedPixels:0,retainedOutsidePalettePixels:0}
 const allowed=new Set(c.p.style.palette.map(rgbNumber))
 for(let i=0;i<w*h;i++){
  const at=i*4,alpha=raw.data[at+3];if(!alpha||scope&&!scope.raster.data[at+3])continue
  metrics.visibleRawPixels++
  const n=raw.data.readUIntBE(at,3),rgba=raw.data.readUInt32BE(at);seen.add(n)
  if(protection?.data[at+3])metrics.protectedPixels++
  else if(alpha!==255)metrics.partialAlphaPixels++
  else if(without.data[at+3]||before.data.readUInt32BE(at)!==rgba)metrics.nonIsolatedPixels++
  else if(pins.has(n))metrics.pinnedPixels++
  else{
   eligible[i]=1;metrics.editablePixels++
   counts.set(n,(counts.get(n)||0)+1)
  }
 }
 check([...pins].every(n=>seen.has(n)),'Pinned and outline swatches must occur in the named source layer')
 check(metrics.editablePixels||metrics.pinnedPixels||metrics.protectedPixels,'No safe visible isolated material pixels; choose another part')
 const restoring=p.mode==='restore-ordered-contrast'
 check(restoring===!!p.contrastPalette,'Choose ordered contrast restoration together with an explicit contrast palette')
 check(!restoring||!p.detailPalette,'Ordered contrast restoration cannot be combined with a detail palette')
 let contrastPalette
 if(restoring){
  contrastPalette=p.contrastPalette.map(c=>c.toLowerCase())
  check(contrastPalette.every(c=>allowed.has(rgbNumber(c))),'Every contrast palette color must already belong to the project palette')
 }
 const m=restoring?orderedContrast(raw,eligible,counts,contrastPalette):planToneMapping([...counts.keys()],ramp.map(rgbNumber),p.mode)
 let detailPalette,detailContrast,contactContrast
 if(p.detailPalette){
  detailPalette=p.detailPalette.map(c=>c.toLowerCase())
  check(detailPalette.every(c=>allowed.has(rgbNumber(c))),'Every detail palette color must already belong to the project palette')
  let refined=optimizeMaterialDetail(raw,eligible,ramp.map(rgbNumber),detailPalette.map(rgbNumber),m.mapping,m.mode)
  if(p.preserveContacts){
   const contact=fixedContacts(before,eligible),strict=optimizeMaterialDetail(raw,eligible,ramp.map(rgbNumber),detailPalette.map(rgbNumber),m.mapping,m.mode,contact.limits)
   contactContrast={baseline:{...contact.metrics(refined.mapping),internalNearCollapsedStrongEdges:measureInternalStrongCollapse(raw,eligible,refined.mapping)},proposed:{...contact.metrics(strict.mapping),internalNearCollapsedStrongEdges:measureInternalStrongCollapse(raw,eligible,strict.mapping)}}
   check(!contactContrast.proposed.reversedStrongEdges&&!contactContrast.proposed.collapsedStrongEdges,
    'The detail palette could not safely preserve strong fixed contacts')
   check(contactContrast.proposed.reversedEdges<=contactContrast.baseline.reversedEdges&&
    contactContrast.proposed.internalNearCollapsedStrongEdges<=contactContrast.baseline.internalNearCollapsedStrongEdges&&
    strict.contrast.proposed.collapsedStrongEdges<=refined.contrast.proposed.collapsedStrongEdges&&
    strict.contrast.proposed.reversedStrongEdges<=refined.contrast.proposed.reversedStrongEdges,
    'Preserving fixed contacts would regress other reviewed neighboring details')
   refined=strict
  }
  m.mapping=refined.mapping;detailContrast=refined.contrast
 }
 const replacement={...raw,data:Buffer.from(raw.data)},changed=bitmap(w,h)
 const rows=[]
 for(const [n,to] of m.mapping)rows.push({from:rgbHex(n),to:rgbHex(to),pixels:counts.get(n)})
 for(let i=0;i<w*h;i++){
  const at=i*4
  if(!raw.data[at+3]||scope&&!scope.raster.data[at+3])continue
  const n=raw.data.readUIntBE(at,3)
  if(eligible[i]){
   const to=m.mapping.get(n)
   if(to!==n){replacement.data.writeUIntBE(to,at,3);changed.data[at+3]=255;metrics.changedPixels++}
  }
  if(c.p.style.locked&&!allowed.has(replacement.data.readUIntBE(at,3)))metrics.retainedOutsidePalettePixels++
 }
 metrics.unmappedPixels=metrics.visibleRawPixels-metrics.editablePixels
  const errors=rows.map(r=>({delta:Math.abs(L(rgbNumber(r.from))-L(rgbNumber(r.to))),pixels:r.pixels})).sort((a,b)=>a.delta-b.delta)
 let accumulated=0,p95=0
 for(const r of errors){accumulated+=r.pixels;p95=r.delta;if(accumulated>=Math.ceil(metrics.editablePixels*.95))break}
 metrics.lightnessP95Delta=rounded(p95)
 metrics.lightnessMeanDelta=rounded(errors.reduce((sum,r)=>sum+r.delta*r.pixels,0)/(metrics.editablePixels||1))
 const ordered=rows.sort((a,b)=>b.pixels-a.pixels||a.from.localeCompare(b.from))
 return {layer,replacement,changed,meta:{layerId:layer.id,layerName:layer.name,projectMaterial:p.projectMaterial,
   ...(scope?{materialMaskId:scope.meta.id,materialMaskName:scope.meta.name,materialMaskPixels:scope.pixels,materialMaskSha256:scope.meta.mask}:{}),
   projectRamp:ramp,sourceColors:seen.size,mappedColors:counts.size,usedRampColors:[...new Set(m.mapping.values())].map(rgbHex).sort(),
   pinnedColors:p.pinnedColors.map(c=>c.toLowerCase()),outlineColors:p.outlineColors.map(c=>c.toLowerCase()),
   requestedMode:p.mode,mappingMode:m.mode,sourceLightnessSpan:m.sourceLightnessSpan,mappingSummary:ordered.slice(0,24),
   mappingOmitted:Math.max(0,rows.length-24),metrics,
   ...(detailPalette?{detailPalette,detailContrast,detailOptimization:'monotonic-edge-aware'}:{}),
   ...(contrastPalette?{contrastPalette,contrastRestoration:m.restoration}:{}),...(contactContrast?{contactContrast,preserveContacts:true}:{})}}
}
function reverseEdges(before,after,changed){
 const {w,h}=before,cache=new Map()
 const light=n=>{if(!cache.has(n))cache.set(n,L(n));return cache.get(n)}
 let count=0,distinctEdges=0
 const samples=[]
 const edge=(x,y,u,v)=>{
  const a=(y*w+x)*4,b=(v*w+u)*4
  if((!changed.data[a+3]&&!changed.data[b+3])||before.data[a+3]!==255||before.data[b+3]!==255)return
  if(before.data.readUInt32BE(a)!==before.data.readUInt32BE(b))distinctEdges++
  const old=light(before.data.readUIntBE(a,3))-light(before.data.readUIntBE(b,3))
  const next=light(after.data.readUIntBE(a,3))-light(after.data.readUIntBE(b,3))
  if(Math.abs(old)>=.005&&Math.abs(next)>=.005&&old*next<0){count++;if(samples.length<12)samples.push({a:[x,y],b:[u,v]})}
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(x+1<w)edge(x,y,x+1,y);if(y+1<h)edge(x,y,x,y+1)}
 return {count,samples,omitted:Math.max(0,count-samples.length),distinctEdges}
}
function plan(c,o){
 check(o.expectedVersion!==undefined,'Review full-tone material adaptation at its current project version')
 const {a}=materialRasterTarget(c.p,{assetId:o.assetId,layerId:o.parts[0].layerId})
 check(a.layers.length<=24&&!a.buildingConstruction&&!a.terrainPath&&!a.modularComponent&&!a.atlasId,
  'Choose standalone editable raster parts, not linked building or terrain geometry')
 const before=c.store.render(a),protection=protectedRasterMask(c.store,a),changed=bitmap(a.width,a.height)
 check(!o.parts.some(p=>p.preserveContacts)||(o.parts.length===1&&!!o.parts[0].detailPalette),
  'Fixed contact preservation requires one explicit isolated material part with a detail palette')
 // Named material roles are explicit, fixed canvas masks. Reject ambiguous
 // overlaps even if those pixels happen to be protected or transparent now.
 const occupied=new Uint8Array(a.width*a.height)
 const scopes=o.parts.map(p=>{
  if(!p.materialMaskId)return undefined
  const scope=namedMaterialMask(c.store,a,p.materialMaskId)
  for(let i=0;i<occupied.length;i++)if(scope.raster.data[i*4+3]){
   check(!occupied[i],'Named material masks overlap; choose disjoint roles')
   occupied[i]=1
  }
  return scope
 })
 const parts=o.parts.map((p,i)=>buildPart(c,a,p,before,protection,scopes[i]))
 const replacements=new Map()
 for(const part of parts){
  // For an ordinary layer keep the exact legacy replacement object. Multiple
  // reviewed disjoint scopes on one layer combine only their changed pixels.
  const prior=replacements.get(part.layer.id)
  if(!prior)replacements.set(part.layer.id,part.replacement)
  for(let at=3;at<changed.data.length;at+=4)if(part.changed.data[at]){
   check(!changed.data[at],'Reviewed visible part pixels overlap');changed.data[at]=255
   if(prior)part.replacement.data.copy(prior.data,at-3,at-3,at+1)
  }
 }
 const after=c.store.render(a,0,undefined,replacements)
 const allowed=new Set(c.p.style.palette.map(s=>s.toLowerCase()))
 let total=0,outsideProjectPalettePixels=0
 for(let at=0;at<before.data.length;at+=4){
  check(before.data[at+3]===after.data[at+3],'Material adaptation must preserve visible alpha')
  if(after.data[at+3]&&!allowed.has(hex(after.data.subarray(at,at+3))))outsideProjectPalettePixels++
  const differs=before.data.readUInt32BE(at)!==after.data.readUInt32BE(at)
  check(differs===!!changed.data[at+3],'Adaptation changed pixels outside reviewed isolated layers')
  if(differs){check(!protection?.data[at+3],'Adaptation changed a protected pixel')
   check(!c.p.style.locked||allowed.has(hex(after.data.subarray(at,at+3))),'Adaptation introduced a color outside the locked palette');total++}
 }
 check(total===parts.reduce((n,p)=>n+p.meta.metrics.changedPixels,0),'Material adaptation changed pixel accounting mismatch')
 const reversedEdges=reverseEdges(before,after,changed)
 const collapsedEdges=mergedRampEdges(before,after,changed)??{count:0,samples:[],omitted:0}
 const collapseFraction=rounded(collapsedEdges.count/(reversedEdges.distinctEdges||1))
 const warnings=[...(parts.some(p=>p.meta.detailContrast&&p.meta.detailContrast.proposed.collapsedStrongEdges>=p.meta.detailContrast.baseline.collapsedStrongEdges&&p.meta.detailContrast.baseline.strongEdges>0)?['detail-palette-no-strong-edge-improvement']:[]),...(collapseFraction>=.25?['high-adjacent-contrast-collapse']:[]),
   ...(reversedEdges.count?['adjacent-lightness-reversal']:[]),
   ...(c.p.style.locked&&outsideProjectPalettePixels?['retained-colors-outside-locked-palette']:[])]
 const metadata={parts:parts.map(p=>p.meta),changedPixels:total,canApply:total>0,
  paletteLocked:c.p.style.locked,paletteConforming:outsideProjectPalettePixels===0,outsideProjectPalettePixels,
  styleVersion:c.p.style.version,collapsedEdges,reversedEdges,collapseFraction,warnings}
 const fingerprint=createHash('sha256').update(JSON.stringify(['reference-style-adapt-v1',a.id,c.row.version,o.parts,metadata,a.protectedRegions,c.p.style.palette]))
  .update(before.data).update(after.data).update(changed.data)
 for(const [layerId,raster] of replacements)fingerprint.update(layerId).update(raster.data)
 return {a,before,after,changed,replacements,metadata,fingerprint:fingerprint.digest('hex')}
}
register('reference_style.adapt_preview',
 'Review complete eligible tone mappings for 1–6 explicitly assigned isolated static material layers. Uses the named four-tone project ramps in perceptual lightness order, with exact pinned and outline swatches, protected/partial/non-isolated pixels untouched. Optional approved 5–12 project palette tones preserve detail using monotonic edge-aware optimization and report a same-mask four-tone comparison. One explicit detail part may also preserve strong contacts to fixed visible opaque neighbors; rejects infeasible or regressive assignments. Explicit ordered contrast mode can expand a narrow but distinct, spatially supported source tone set to the same number of reviewed project colors; ambiguous or flat data is rejected. Reports collapsed or reversed neighboring contrasts. No material or lighting inference, no project write.',
 fields,example,(c,o)=>{
  const r=plan(c,o)
  return {mimeType:'image/png',before:encode(r.before),after:encode(r.after),changedMask:encode(r.changed),
   ...r.metadata,fingerprint:r.fingerprint,reviewedVersion:c.row.version,outputSha256:digest(r.after.data)}
 },'read')
register('reference_style.adapt_apply',
 'Save a reviewed complete material-tone adaptation to one editable duplicate; existing source and geometry metadata remain unchanged. Current version and matching fingerprint required. No-op rejected.',
 {...fields,name:label.optional(),fingerprint:stamp,approved:z.literal(true)},{...example,approved:true},(c,o)=>{
  const r=plan(c,o)
  check(r.fingerprint===o.fingerprint,'Material adaptation review changed; preview again','CONFLICT')
  check(r.metadata.canApply,'No visible isolated pixels would change')
  const {assetId}=tools.get('asset.duplicate').run(c,{assetId:r.a.id,name:o.name??r.a.name.slice(0,72)+' · adapted style'})
  const copy=findAsset(c.p,assetId)
  for(const [layerId,image] of r.replacements)findLayer(copy,layerId).pixels=c.store.put(image)
  delete copy.materialRamp
  check(c.store.render(copy).data.equals(r.after.data),'Saved material adaptation differs from reviewed image')
  return {...result(copy,[...r.replacements.keys()]),...r.metadata,outputSha256:digest(r.after.data)}
 })
