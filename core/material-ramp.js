import { createHash } from 'node:crypto'
import { materials } from './content.js'
import { asset, id, register, result, rgb, tools, z } from './registry.js'
import { bitmap, bounds, check, color, png, region } from './raster.js'
import { findAsset, findLayer } from './store.js'
import { materialRasterTarget } from './material-samples.js'
import { protectedRasterMask } from './protected-regions.js'
import { namedMaterialMask } from './material-mask-validation.js'

const triple=z.tuple([rgb,rgb,rgb])
const recipeShape=z.strictObject({format:z.literal('spriteforge-material-ramp'),version:z.literal(1),
  name:z.string().trim().min(1).max(64),tones:triple})
const rasterShape={...asset,layerId:id}
const quad=z.tuple([rgb,rgb,rgb,rgb])
const shape={...rasterShape,sourceColors:z.union([triple,quad]),recipe:recipeShape.optional(),
  projectMaterial:z.enum(Object.keys(materials)).optional()}
const example={assetId:'market-stall',layerId:'wood',sourceColors:['#382729','#6c4940','#986a4b'],
  recipe:{format:'spriteforge-material-ramp',version:1,name:'Warm oak',tones:['#3d2621','#875132','#bc8253']}}
const encode=image=>png(image).toString('base64')
const luma=([r,g,b])=>.2126*r+.7152*g+.0722*b
function checkOrder(swatches,label) {
  const bright=swatches.map(s=>luma(color(s)))
  check(bright.every((value,i)=>i===0||bright[i-1]<value),`${label} must be ordered darkest to lightest`)
}
function resolveRecipe(style,{recipe,projectMaterial,sourceColors}) {
  check(!!recipe!==!!projectMaterial,'Choose either a manual recipe or one named project material ramp')
  if(recipe){
    check(sourceColors.length===3,'A manual recipe requires three source colors; choose a saved project ramp for four')
    return {recipe:{...recipe,tones:recipe.tones.map(c=>c.toLowerCase())}}
  }
  const raw=style.materials&&Object.hasOwn(style.materials,projectMaterial)?style.materials[projectMaterial]:undefined
  check(raw,'No saved project ramp for '+projectMaterial+'. Save it in the Style Profile or use a manual recipe.')
  const parsed=quad.safeParse(raw)
  check(parsed.success,'The saved project '+projectMaterial+' ramp must have four valid colors')
  const tones=parsed.data.map(c=>c.toLowerCase())
  checkOrder(tones,'Project '+projectMaterial+' ramp colors')
  // Keep the legacy upper-mid mapping for three swatches; a four-swatch
  // review uses every authored slot. Never invent or sort profile tones.
  const full=sourceColors.length===4
  const slots=full?[1,2,3,4]:[1,3,4]
  return {recipe:{format:'spriteforge-material-ramp',version:full?2:1,name:'Project '+projectMaterial,tones:slots.map(n=>tones[n-1])},
    projectRamp:{material:projectMaterial,slots,tones,styleVersion:style.version}}
}

function selectedRaster({p,store},o,{wholeLayer=false,isolated=false}={}) {
  const {a,layer}=materialRasterTarget(p,o)
  check(layer.opacity===1&&layer.blend==='normal','Material ramp needs a fully opaque normal-blend layer')
  check(wholeLayer||a.selection,'Select a material area first')
  const raw=store.pixels(a,layer.pixels), {w,h}=raw
  const selection=o.materialMaskId?namedMaterialMask(store,a,o.materialMaskId).raster:wholeLayer?null:store.pixels(a,a.selection)
  const before=store.render(a)
  const without=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
  const protectedMask=protectedRasterMask(store,a)
  const visibleAt=(at,rgba)=>(!selection||selection.data[at+3]>=128)&&(rgba&255)===255&&
    (!isolated||!without.data[at+3])&&
    before.data.readUInt32BE(at)===rgba&&without.data.readUInt32BE(at)!==rgba
  return {a,layer,raw,before,protectedMask,visibleAt}
}
export function materialSourceSwatches(c,o,scope){
    const {raw,protectedMask,visibleAt}=selectedRaster(c,o,scope)
    const counts=new Map()
    for(let at=0;at<raw.data.length;at+=4){
      const rgba=raw.data.readUInt32BE(at)
      if(!visibleAt(at,rgba))continue
      if(!counts.has(rgba))counts.set(rgba,{color:'#'+(rgba>>>8).toString(16).padStart(6,'0'),pixels:0,protectedPixels:0})
      const count=counts.get(rgba)
      if(protectedMask?.data[at+3])count.protectedPixels++
      else count.pixels++
    }
    const ranked=[...counts.values()].filter(row=>row.pixels).sort((a,b)=>b.pixels-a.pixels||(a.color<b.color?-1:1))
    return {swatches:ranked.slice(0,24),uniqueColors:ranked.length,omittedColors:Math.max(0,ranked.length-24)}
}
register('material_ramp.source_swatches',
  'List up to 24 exact visible source colors in the selected material, ranked by editable pixel count. Excludes fully protected colors and does not change the project.',
  rasterShape,{assetId:example.assetId,layerId:example.layerId},(c,o)=>materialSourceSwatches(c,o),'read')
export function analyzeMaterialRamp({p,store},o,scope) {
  const {a,layer,raw,before,protectedMask,visibleAt}=selectedRaster({p,store},o,scope)
  const {w,h}=raw
  const source=o.sourceColors.map(c=>c.toLowerCase())
  const {recipe,projectRamp}=resolveRecipe(p.style,o)
  checkOrder(source,'Source colors')
  checkOrder(recipe.tones,'Recipe tones')
  const locked=p.style.locked?new Set(p.style.palette.map(c=>c.toLowerCase())):null
  check(!locked||recipe.tones.every(c=>locked.has(c)),projectRamp?(projectRamp.slots.length===4?'All four project ramp slots must be in the locked project palette':'The project ramp slots 1, 3 and 4 must be in the locked project palette'):'Choose recipe tones from the locked project palette')
  const replacement={...raw,data:Buffer.from(raw.data)},mask=bitmap(w,h), changed=[]
  const inn=source.map(c=>Buffer.from(color(c)).readUInt32BE(0))
  const out=recipe.tones.map(color)
  const lookup=new Map(inn.map((key,index)=>[key,index]))
  const tones=source.map((from,i)=>({from,to:recipe.tones[i],changed:0,protected:0}))
  let protectedPixels=0
  for(let at=0;at<raw.data.length;at+=4){
    const rgba=raw.data.readUInt32BE(at), i=lookup.get(rgba)
    if(i===undefined||recipe.tones[i]===source[i]||
      !visibleAt(at,rgba))continue
    if(protectedMask?.data[at+3]){tones[i].protected++;protectedPixels++;continue}
    replacement.data.set(out[i],at)
    changed.push([at,i])
  }
  check(changed.length>0,protectedPixels?'All matching pixels are in protected regions':'No visible pixels would change in the selected material')
  const after=store.render(a,0,undefined,new Map([[layer.id,replacement]]))
  let changedPixels=0
  for(const [at,i] of changed) {
    if(before.data.readUInt32BE(at)===after.data.readUInt32BE(at)) {
      // Do not leave changes under an overlay which would fully erase the visible effect.
      replacement.data.set(raw.data.subarray(at,at+4),at)
      continue
    }
    mask.data[at+3]=255
    tones[i].changed++;changedPixels++
  }
  check(changedPixels>0,'No visible pixels would change in the selected material')
  const metrics={changedPixels,protectedPixels,tones}
  const box=bounds(mask),pad=5
  const x=Math.max(0,box.x-pad),y=Math.max(0,box.y-pad)
  const crop={x,y,w:Math.min(w,box.x+box.w+pad)-x,h:Math.min(h,box.y+box.h+pad)-y}
  const fingerprint=createHash('sha256').update(JSON.stringify([a.id,a.selection,layer.id,recipe,metrics,crop,a.protectedRegions,
    ...(projectRamp?[projectRamp]:[])]))
    .update(raw.data).update(before.data).update(after.data).digest('hex')
  return {a,layer,before,after,replacement,metrics,crop,fingerprint,recipe,projectRamp,mask}
}
export function mergedRampEdges(before,after,changed){
  const {w,h}=after
  let count=0
  const samples=[]
  const edge=(x,y,u,v)=>{
    const a=(y*w+x)*4,b=(v*w+u)*4
    if(!changed.data[a+3]&&!changed.data[b+3])return
    if(before.data[a+3]!==255||before.data[b+3]!==255||after.data[a+3]!==255||after.data[b+3]!==255)return
    if(after.data.readUInt32BE(a)!==after.data.readUInt32BE(b)||before.data.readUInt32BE(a)===before.data.readUInt32BE(b))return
    count++
    if(samples.length<12)samples.push({a:[x,y],b:[u,v]})
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(x+1<w)edge(x,y,x+1,y)
    if(y+1<h)edge(x,y,x,y+1)
  }
  return count?{count,samples,omitted:count-samples.length}:null
}

register('material_ramp.preview',
  'Preview an exact tone mapping in the current selection, skipping saved protected areas. Use a manual three-tone recipe or a saved projectMaterial ramp. Three project swatches use slots 1, 3 and 4; four project swatches use all four slots and return a project-only v2 recipe description. No material inference or mask transfer.',
  shape,example,(c,o)=>{
    const {before,after,metrics,crop,fingerprint,recipe,projectRamp,mask}=analyzeMaterialRamp(c,o)
    const mergedEdges=mergedRampEdges(before,after,mask)
    return {mimeType:'image/png',before:encode(before),after:encode(after),
      detailBefore:encode(region(before,crop.x,crop.y,crop.w,crop.h)),
      detailAfter:encode(region(after,crop.x,crop.y,crop.w,crop.h)),metrics,crop,fingerprint,recipe,...(projectRamp?{projectRamp}:{}),...(mergedEdges?{mergedEdges}:{})}
  },'read')
register('material_ramp.apply',
  'Apply the exact reviewed tonal preview to an editable copy in one Undo. Requires preview fingerprint and project version; preserves the source and its protection.',
  {...shape,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},example,(c,o)=>{
    check(o.expectedVersion!==undefined,'Review the material ramp before saving')
    const {a,layer,replacement,metrics,fingerprint,recipe,projectRamp}=analyzeMaterialRamp(c,o)
    check(o.fingerprint===fingerprint,'The material ramp or selection changed; preview again','CONFLICT')
    const {assetId}=tools.get('asset.duplicate').run(c,{assetId:a.id,name:a.name.slice(0,72)+' · material ramp'})
    const copy=findAsset(c.p,assetId)
    findLayer(copy,layer.id).pixels=c.store.put(replacement)
    if(projectRamp)copy.materialRamp={layerId:layer.id,recipe,projectRamp}
    else delete copy.materialRamp
    return {...result(copy,[layer.id]),layerId:layer.id,metrics,...(projectRamp?{recipe,projectRamp}:{})}
  })
