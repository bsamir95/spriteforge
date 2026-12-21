import { createHash } from 'node:crypto'
import { asset, id, register, result, rgb, tools, z } from './registry.js'
import { bitmap, bounds, check, color, png, region } from './raster.js'
import { findAsset, findLayer } from './store.js'
import { materialRasterTarget } from './material-samples.js'
import { protectedRasterMask } from './protected-regions.js'

const shape={...asset,layerId:id,from:rgb,to:rgb,threshold:z.int().min(4).max(96).default(24)}
const example={assetId:'cottage',layerId:'glass',from:'#3f3e50',to:'#698497',threshold:24}
const luma=(data,at)=>Math.round(.2126*data[at]+.7152*data[at+1]+.0722*data[at+2])
const q=(xs,p)=>xs.length?xs[Math.floor((xs.length-1)*p)]:null
function analyze(context,opts){
  const {p,store}=context
  const {a,layer}=materialRasterTarget(p,opts)
  check(layer.opacity===1&&layer.blend==='normal','Detail contrast needs a fully opaque normal-blend layer')
  check(a.selection,'Select a small detail area first')
  const from=opts.from.toLowerCase(), to=opts.to.toLowerCase()
  check(from!==to,'Choose a different replacement color.')
  check(!p.style.locked||p.style.palette.some(ink=>ink.toLowerCase()===to),
    'Choose a replacement color from the locked project palette')
  const raw=store.pixels(a,layer.pixels), selection=store.pixels(a,a.selection)
  const before=store.render(a), {w,h}=raw
  const without=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
  const replacement={...raw,data:Buffer.from(raw.data)}, mask=bitmap(w,h)
  const fromRGB=color(from), toRGB=color(to), wanted=Buffer.from(fromRGB).readUInt32BE(0)
  const matches=i=>raw.data.readUInt32BE(4*i)===wanted
  const changed=[], protectedMask=protectedRasterMask(store,a)
  let protectedPixels=0
  for(let i=0;i<w*h;i++){
    const at=4*i
    // Only pixels actually seen as this exact fully opaque swatch can be edited.
    if(selection.data[at+3]<128||!matches(i)||before.data.readUInt32BE(at)!==wanted||
      without.data.readUInt32BE(at)===wanted)continue
    if(protectedMask?.data[at+3]){protectedPixels++;continue}
    replacement.data.set(toRGB,at)
    mask.data[at+3]=255
    changed.push(i)
  }
  check(changed.length>0,protectedPixels?'All matching pixels are in protected regions':'No visible pixels of that color in the selected detail')
  const after=store.render(a,0,undefined,new Map([[layer.id,replacement]]))
  let improved=0,worsened=0,weakBefore=0,weakAfter=0,visiblePixels=0
  const gapsBefore=[],gapsAfter=[]
  for(const i of changed){
    const at=4*i, x=i%w,y=Math.floor(i/w)
    if(before.data.readUInt32BE(at)!==after.data.readUInt32BE(at))visiblePixels++
    const compare=j=>{
      const n=4*j
      // Exclude background, other changed pixels and same-swatch interior cut by the mask.
      if(before.data[n+3]!==255||mask.data[n+3]||matches(j))return
      const left=Math.abs(luma(before.data,at)-luma(before.data,n))
      const right=Math.abs(luma(after.data,at)-luma(after.data,n))
      gapsBefore.push(left);gapsAfter.push(right)
      if(left<opts.threshold)weakBefore++
      if(right<opts.threshold)weakAfter++
      if(right>left)improved++
      else if(right<left)worsened++
    }
    if(x>0)compare(i-1)
    if(x+1<w)compare(i+1)
    if(y>0)compare(i-w)
    if(y+1<h)compare(i+w)
  }
  gapsBefore.sort((a,b)=>a-b);gapsAfter.sort((a,b)=>a-b)
  const metrics={visiblePixels,edges:gapsBefore.length,weakBefore,weakAfter,improved,worsened,
    medianBefore:q(gapsBefore,.5),medianAfter:q(gapsAfter,.5),...(protectedPixels?{protectedPixels}:{})}
  const box=bounds(mask),pad=5
  const x=Math.max(0,box.x-pad),y=Math.max(0,box.y-pad)
  const crop={x,y,w:Math.min(w,box.x+box.w+pad)-x,h:Math.min(h,box.y+box.h+pad)-y}
  const fingerprint=createHash('sha256').update(JSON.stringify([a.id,a.selection,layer.id,from,to,opts.threshold,metrics,crop,a.protectedRegions]))
    .update(raw.data).update(before.data).update(after.data).digest('hex')
  return {a,layer,before,after,replacement,metrics,crop,fingerprint}
}
const encode=im=>png(im).toString('base64')
register('detail_contrast.preview',
  'Review a selected exact swatch replacement without writing. Returns native before/after PNGs, a padded detail crop and changes in luminance contrast along the visible detail boundary.',
  shape,example,(c,o)=>{
    const {before,after,metrics,crop,fingerprint}=analyze(c,o)
    return {mimeType:'image/png',before:encode(before),after:encode(after),
      detailBefore:encode(region(before,crop.x,crop.y,crop.w,crop.h)),
      detailAfter:encode(region(after,crop.x,crop.y,crop.w,crop.h)),metrics,crop,fingerprint}
  },'read')
register('detail_contrast.apply',
  'Save one reviewed detail swatch change as an editable copy without changing the original. Requires the exact preview fingerprint and version.',
  {...shape,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},example,(c,o)=>{
    check(o.expectedVersion!==undefined,'Review the detail contrast before saving')
    const {a,layer,replacement,metrics,fingerprint}=analyze(c,o)
    check(o.fingerprint===fingerprint,'The detail or selection changed; preview again','CONFLICT')
    check(metrics.visiblePixels>0,'This finish does not visibly change the selection')
    const {assetId}=tools.get('asset.duplicate').run(c,{assetId:a.id,name:a.name.slice(0,72)+' · detail contrast'})
    const copy=findAsset(c.p,assetId)
    findLayer(copy,layer.id).pixels=c.store.put(replacement)
    return {...result(copy,[layer.id]),layerId:layer.id,metrics}
  })
