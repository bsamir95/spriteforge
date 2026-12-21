import { createHash } from 'node:crypto'
import { asset, id, register, result, rgb, tools, z } from './registry.js'
import { bitmap, bounds, check, color, png, region } from './raster.js'
import { findAsset, findLayer } from './store.js'
import { materialRasterTarget } from './material-samples.js'
import { protectedRasterMask } from './protected-regions.js'

const triple=z.tuple([rgb,rgb,rgb])
const recipeShape=z.strictObject({format:z.literal('spriteforge-material-ramp'),version:z.literal(1),
  name:z.string().trim().min(1).max(64),tones:triple})
const rasterShape={...asset,layerId:id}
const shape={...rasterShape,sourceColors:triple,recipe:recipeShape}
const example={assetId:'market-stall',layerId:'wood',sourceColors:['#382729','#6c4940','#986a4b'],
  recipe:{format:'spriteforge-material-ramp',version:1,name:'Warm oak',tones:['#3d2621','#875132','#bc8253']}}
const encode=image=>png(image).toString('base64')
const luma=([r,g,b])=>.2126*r+.7152*g+.0722*b
function checkOrder(swatches,label) {
  const [dark,mid,light]=swatches.map(s=>luma(color(s)))
  check(dark<mid&&mid<light,`${label} must be ordered darkest to lightest`)
}
function selectedRaster({p,store},o) {
  const {a,layer}=materialRasterTarget(p,o)
  check(layer.opacity===1&&layer.blend==='normal','Material ramp needs a fully opaque normal-blend layer')
  check(a.selection,'Select a material area first')
  const raw=store.pixels(a,layer.pixels), {w,h}=raw
  const selection=store.pixels(a,a.selection)
  const before=store.render(a)
  const without=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
  const protectedMask=protectedRasterMask(store,a)
  const visibleAt=(at,rgba)=>selection.data[at+3]>=128&&(rgba&255)===255&&
    before.data.readUInt32BE(at)===rgba&&without.data.readUInt32BE(at)!==rgba
  return {a,layer,raw,before,protectedMask,visibleAt}
}
register('material_ramp.source_swatches',
  'List up to 24 exact visible source colors in the selected material, ranked by editable pixel count. Excludes fully protected colors and does not change the project.',
  rasterShape,{assetId:example.assetId,layerId:example.layerId},(c,o)=>{
    const {raw,protectedMask,visibleAt}=selectedRaster(c,o)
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
  },'read')
function analyze({p,store},o) {
  const {a,layer,raw,before,protectedMask,visibleAt}=selectedRaster({p,store},o)
  const {w,h}=raw
  const source=o.sourceColors.map(c=>c.toLowerCase())
  const recipe={...o.recipe,tones:o.recipe.tones.map(c=>c.toLowerCase())}
  checkOrder(source,'Source colors')
  checkOrder(recipe.tones,'Recipe tones')
  const locked=p.style.locked?new Set(p.style.palette.map(c=>c.toLowerCase())):null
  check(!locked||recipe.tones.every(c=>locked.has(c)),'Choose recipe tones from the locked project palette')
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
  const fingerprint=createHash('sha256').update(JSON.stringify([a.id,a.selection,layer.id,recipe,metrics,crop,a.protectedRegions]))
    .update(raw.data).update(before.data).update(after.data).digest('hex')
  return {a,layer,before,after,replacement,metrics,crop,fingerprint,recipe}
}
register('material_ramp.preview',
  'Preview one three-tone palette recipe against the explicitly matched dark, mid and light source swatches in the current selection. Leaves saved protected areas unchanged. Recipe contains only target colors and transfers no mask.',
  shape,example,(c,o)=>{
    const {before,after,metrics,crop,fingerprint,recipe}=analyze(c,o)
    return {mimeType:'image/png',before:encode(before),after:encode(after),
      detailBefore:encode(region(before,crop.x,crop.y,crop.w,crop.h)),
      detailAfter:encode(region(after,crop.x,crop.y,crop.w,crop.h)),metrics,crop,fingerprint,recipe}
  },'read')
register('material_ramp.apply',
  'Apply the exact reviewed three-tone preview to an editable copy in one Undo. Requires preview fingerprint and project version; preserves the source and its protection.',
  {...shape,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},example,(c,o)=>{
    check(o.expectedVersion!==undefined,'Review the material ramp before saving')
    const {a,layer,replacement,metrics,fingerprint}=analyze(c,o)
    check(o.fingerprint===fingerprint,'The material ramp or selection changed; preview again','CONFLICT')
    const {assetId}=tools.get('asset.duplicate').run(c,{assetId:a.id,name:a.name.slice(0,72)+' · material ramp'})
    const copy=findAsset(c.p,assetId)
    findLayer(copy,layer.id).pixels=c.store.put(replacement)
    return {...result(copy,[layer.id]),layerId:layer.id,metrics}
  })
