import { createHash } from 'node:crypto'
import { asset, id, register, result, tools, z } from './registry.js'
import { bitmap, bounds, check, clamp, get, nearest, png, set } from './raster.js'
import { findAsset, findLayer } from './store.js'
import { protectedRasterMask } from './protected-regions.js'

export const materialNames = ['wood', 'glass', 'metal']
export const materialLights = ['top-left', 'top-right']
const rank = {
  // Broad and warm, narrow glass sparkle, stronger metal contrast.
  wood: { diffuse: 30, warmth: [8, 1, -6], edge: 6 },
  glass: { diffuse: 20, warmth: [0, 2, 6], edge: 37 },
  metal: { diffuse: 42, warmth: [0, 0, 1], edge: 32 },
}
const shape = { ...asset, layerId: id, material: z.enum(materialNames),
  light: z.enum(materialLights).optional(), lightSource: z.enum(['manual','project']).default('manual'), strength: z.int().min(10).max(100).default(65) }
const luminance = (data, at) => 2126 * data[at] + 7152 * data[at+1] + 722 * data[at+2]
const example = { assetId: 'drawing', layerId: 'ink', material: 'glass', strength: 65 }

const profileLights=new Map([
  ['upper left','top-left'],['upper-left','top-left'],['top left','top-left'],['top-left','top-left'],
  ['upper right','top-right'],['upper-right','top-right'],['top right','top-right'],['top-right','top-right'],
])
function resolveLight(style,{light,lightSource}) {
  if(lightSource==='manual')return {light:light??'top-left',lightSource}
  check(light===undefined,'Choose manual light or use project lighting, not both')
  const styleLighting=style.lighting, effective=typeof styleLighting==='string'
    ?profileLights.get(styleLighting.trim().toLowerCase()):undefined
  check(effective,'Project lighting is not supported by Material Finish. Use Upper left, Upper right, or manual lighting.')
  return {light:effective,lightSource,styleLighting,styleVersion:style.version}
}

function plan({ p, store }, o) {
  const a = findAsset(p, o.assetId), layer = findLayer(a, o.layerId)
  check(a.width <= 256 && a.height <= 256 && a.frames.length === 1 && !a.skeleton && !a.rigs?.length &&
    !a.directionSet && !a.styleFamily && !a.tileset && !a.grid && !a.sceneStage &&
    !a.layers.some(x => x.attachment), 'Material finish needs an unrigged static sprite, at most 256 pixels per side')
  check(!layer.vector && !layer.mask && !layer.locked && layer.visible && !layer.x && !layer.y && layer.opacity > 0 &&
    !Object.keys(a.frames[0].overrides[layer.id] ?? {}).length,
    'Choose a visible, unlocked raster layer without a mask, offset or frame edits')
  check(a.selection, 'Select the material area on the canvas first')
  const mask = store.pixels(a,a.selection)
  const base = store.pixels(a,layer.pixels)
  const protectedMask=protectedRasterMask(store,a)
  const region = bitmap(base.w,base.h)
  for(let y=0;y<base.h;y++) for(let x=0;x<base.w;x++) {
    if(mask.data[(y*base.w+x)*4+3] && base.data[(y*base.w+x)*4+3]) set(region,x,y,[255,255,255,255])
  }
  const box = bounds(region)
  check(box, 'No visible pixels on this layer in the selection')
  const pixels = { ...base, data: Buffer.from(base.data) }
  const resolvedLight=resolveLight(p.style,o)
  const settings=rank[o.material], factor=o.strength/100, flip=resolvedLight.light==='top-right'
  const snap=p.style.locked ? nearest(p.style.palette) : null
  const dx=flip?-1:1
  let changedLayerPixels=0
  const lighting={lighter:0,darker:0,sameLuminance:0,protectedPixels:0}
  for(let v=0;v<box.h;v++) for(let u=0;u<box.w;u++) {
    const x=box.x+u, y=box.y+v, at=(y*base.w+x)*4
    if(!region.data[at+3]) continue
    // Keep the pre-protection bounds so that a protected hole does not move the light.
    if(protectedMask?.data[at+3]) { lighting.protectedPixels++; continue }
    const U=box.w===1 ? .5 : (flip ? box.w-1-u : u)/(box.w-1)
    const V=box.h===1 ? .5 : v/(box.h-1)
    const edge = !get(base,x-dx,y)[3] || !get(base,x,y-1)[3]
    const gradient=1-((U+V)/2)*2
    const sparkle=edge && gradient>0.18 ? settings.edge : 0
    const ink=[0,1,2].map(k=>Math.round(clamp(base.data[at+k]+factor*
      (settings.diffuse*gradient+sparkle+settings.warmth[k]),0,255)))
    const rgba=[...ink,base.data[at+3]]
    const proposed=snap?snap(rgba):rgba
    if(proposed[0]===base.data[at] && proposed[1]===base.data[at+1] && proposed[2]===base.data[at+2]) continue
    changedLayerPixels++
    pixels.data.set(proposed,at)
  }
  const before=store.render(a)
  const after=store.render(a,0,undefined,new Map([[layer.id,pixels]]))
  let changedPixels=0
  for(let i=0;i<before.data.length;i+=4) {
    if(before.data.readUInt32BE(i)===after.data.readUInt32BE(i))continue
    changedPixels++
    const delta=luminance(after.data,i)-luminance(before.data,i)
    if(delta>0) lighting.lighter++
    else if(delta<0) lighting.darker++
    else lighting.sameLuminance++
  }
  const fingerprint=createHash('sha256').update(JSON.stringify([a.id,layer.id,a.selection,
    o.material,resolvedLight.light,o.strength,box,changedLayerPixels,changedPixels,lighting,a.protectedRegions,
    ...(resolvedLight.lightSource==='project'?[resolvedLight]:[])]))
    .update(base.data).update(pixels.data).update(before.data).update(after.data).digest('hex')
  return {a,layer,box,before,after,pixels,fingerprint,changedPixels,changedLayerPixels,lighting,resolvedLight}
}

register('material_finish.preview',
  'Read-only composite before/after for a material chosen by the user. Uses the current canvas selection on one raster layer; keeps named protected areas and alpha unchanged, and reports visibly lighter/darker pixels. Set lightSource=project to use supported project lighting (upper left or upper right); omit light. It does not infer materials or change perspective.',
  shape,example,(c,o)=>{
    const {before,after,box,fingerprint,changedPixels,changedLayerPixels,lighting,resolvedLight}=plan(c,o)
    return { mimeType:'image/png',before:png(before).toString('base64'),after:png(after).toString('base64'),
      bounds:box,fingerprint,changedPixels,changedLayerPixels,lighting,material:o.material,...resolvedLight }
  },'read')

register('material_finish.apply',
  'Save the reviewed material finish as a separate editable copy. Requires the current selection, preview fingerprint and version; original stays unchanged.',
  {...shape,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},example,(c,o)=>{
    check(o.expectedVersion!==undefined,'Preview the material finish before saving')
    const {a,layer,pixels,fingerprint,changedPixels,box,lighting,resolvedLight}=plan(c,o)
    check(o.fingerprint===fingerprint,'The reviewed material finish changed; preview it again','CONFLICT')
    check(changedPixels>0,'This finish does not visibly change the selection')
    const {assetId}=tools.get('asset.duplicate').run(c,{assetId:a.id,name:a.name.slice(0,76)+' · '+o.material+' finish'})
    const copy=findAsset(c.p,assetId)
    findLayer(copy,layer.id).pixels=c.store.put(pixels)
    copy.materialFinish={ layerId:layer.id, material:o.material, light:resolvedLight.light, strength:o.strength, bounds:box,
      ...(resolvedLight.lightSource==='project'?resolvedLight:{}) }
    return {...result(copy,[layer.id]),layerId:layer.id,changedPixels,lighting,...resolvedLight}
  })
