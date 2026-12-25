import { createHash } from 'node:crypto'
import { asset,id,int,register,rgb,update,z } from './registry.js'
import { bitmap,bounds,check,png } from './raster.js'
import { editable,findAsset,findLayer } from './store.js'
import { orderedLayers } from './layer-placement.js'
import { materialRasterTarget } from './material-samples.js'
import { protectedRasterMask } from './protected-regions.js'
import { materials } from './content.js'
import { validateMaterialMask } from './material-mask-validation.js'

const lights={'top-left':[-1,-1],top:[0,-1],'top-right':[1,-1],left:[-1,0],right:[1,0],
  'bottom-left':[-1,1],bottom:[0,1],'bottom-right':[1,1]}
const rampSchema=z.array(rgb).min(3).max(8)
const shape={...asset,layerId:id,guideAssetId:id,guideLayerId:id,guidePlaneLayerId:id.optional(),guidePlaneMaskIds:z.array(id).min(2).max(8).optional(),baseColors:z.array(rgb).min(1).max(8),
  ramp:rampSchema.optional(),projectMaterial:z.enum(Object.keys(materials)).optional(),
  lightSource:z.enum(['manual','project']).default('manual'),light:z.enum(Object.keys(lights)).optional(),
  depth:int(1,8).default(4),radius:int(1,3).default(1),maxSteps:int(1,3).default(1),
  threshold:int(0,50).default(8)}
const fingerprintSchema=z.string().regex(/^[a-f0-9]{64}$/)
const example={assetId:'relief',layerId:'stone',guideAssetId:'height',guideLayerId:'height-data',
  baseColors:['#917d6e'],ramp:['#534c4a','#917d6e','#c6b28c'],light:'top-left',depth:4}
const rgbKey=c=>Number.parseInt(c.slice(1),16)
const luminance=c=>{const n=rgbKey(c);return 2126*(n>>>16)+7152*((n>>>8)&255)+722*(n&255)}
const png64=b=>png(b).toString('base64')
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))

function resolveRamp(style,o){
  check(Boolean(o.ramp)!==Boolean(o.projectMaterial),'Choose exactly one manual ramp or saved project material ramp')
  let ramp=o.ramp
  if(o.projectMaterial){
    const src=style.materials&&Object.hasOwn(style.materials,o.projectMaterial)?style.materials[o.projectMaterial]:undefined
    check(src,'No saved project material ramp for '+o.projectMaterial)
    const parsed=rampSchema.safeParse(src)
    check(parsed.success&&parsed.data.length===4,'Saved project material relief requires its four authored colors')
    ramp=parsed.data
  }
  ramp=ramp.map(c=>c.toLowerCase())
  const lumas=ramp.map(luminance)
  check(lumas.every((n,i)=>!i||n>lumas[i-1]),'Relief ramp must be strictly ordered darkest to lightest')
  const bases=o.baseColors.map(c=>c.toLowerCase())
  check(new Set(bases).size===bases.length&&bases.every(c=>ramp.includes(c)),
    'Relief base colors must be unique, exact members of the chosen ramp')
  if(style.locked){
    const palette=new Set(style.palette.map(c=>c.toLowerCase()))
    check(ramp.every(c=>palette.has(c)),'Every relief ramp color must exist in the locked project palette')
  }
  return {ramp,bases}
}
function resolveLight(style,o){
  if(o.lightSource==='manual')return o.light??'top-left'
  check(!o.light,'Choose explicit manual light or project light, not both')
  const raw=typeof style.lighting==='string'?style.lighting.trim().toLowerCase().replace(/\s+/g,'-'):''
  const aliases={'upper-left':'top-left','upper-right':'top-right',upper:'top',
    'lower-left':'bottom-left','lower-right':'bottom-right',lower:'bottom'}
  const light=Object.hasOwn(aliases,raw)?aliases[raw]:raw
  check(Object.hasOwn(lights,light),'Unsupported project light direction for relief; choose a canonical manual direction')
  return light
}
// Named masks are fixed author-reviewed canvas coordinates. They are not
// current semantic ownership, physical normals or hidden surface inference.
// A mask may be wider than the sparse height guide, but every authored height
// sample requires exactly one membership. Overlap is rejected even outside
// height support so ambiguous saved regions cannot silently become a plane.
export function planeMembershipFromMasks(guide,masks){
  const {w,h,data}=guide
  check(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&data.length===w*h*4,
    'Height guide dimensions are invalid')
  check(masks.length>=2&&masks.length<=8&&new Set(masks.map(m=>m.id)).size===masks.length,
    'Choose 2–8 distinct named material masks as planes')
  const ordered=[...masks].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
  const membership=new Uint8Array(w*h),labels=new Uint8Array(w*h),used=new Uint32Array(ordered.length)
  for(const [j,m] of ordered.entries()){
    const b=m.image
    check(b.w===w&&b.h===h&&b.data.length===data.length,'Plane material masks must match the height guide canvas')
    validateMaterialMask(b.data)
    for(let i=0;i<membership.length;i++)if(b.data[i*4+3]){
      check(!membership[i],'Named plane material masks overlap; explicitly separate their regions')
      membership[i]=j+1
    }
  }
  for(let i=0;i<labels.length;i++){
    const alpha=data[i*4+3]
    check(alpha===0||alpha===255,'Height guide must be fully opaque grayscale or transparent')
    if(!alpha)continue
    check(membership[i]>0,'Opaque height guide pixel has no named plane material mask')
    labels[i]=membership[i];used[labels[i]-1]++
  }
  check(used.every(n=>n>0),'Every named plane material mask must contain an opaque height sample')
  return {labels,count:ordered.length,ids:ordered.map(m=>m.id)}
}
function sourceGuide({p,store},o,a,layer){
  const source=findAsset(p,o.guideAssetId),l=findLayer(source,o.guideLayerId)
  check(source.id!==a.id||l.id!==layer.id,'Height guide cannot be the target raster layer')
  check(source.id!==a.id||!l.visible,'Hide a same-asset height guide layer before shading the artwork')
  check(source.width===a.width&&source.height===a.height,'Height guide must use the exact target canvas dimensions; no resize')
  check(source.frames.length===1&&!source.skeleton&&!source.rigs?.length&&!source.styleFamily&&!source.directionSet&&
    !source.sceneStage&&!source.tileset&&!source.grid&&!source.layers.some(x=>x.attachment)&&
    !l.vector&&!l.mask&&!l.x&&!l.y&&l.opacity===1&&l.blend==='normal'&&
    !Object.keys(source.frames[0].overrides[l.id]??{}).length,
    'Height guide requires a native static canvas-aligned raster without masks, transforms or overrides')
  const im=store.pixels(source,l.pixels)
  let opaque=0
  for(let i=0;i<im.data.length;i+=4){
    const alpha=im.data[i+3]
    check(alpha===0||alpha===255,'Height guide must be fully opaque grayscale or transparent')
    if(alpha){
      check(im.data[i]===im.data[i+1]&&im.data[i]===im.data[i+2],'Height guide must be grayscale, not a colored reference image')
      opaque++
    }
  }
  check(opaque>0,'Height guide has no opaque height pixels')
  // Optional labels are author-defined plane membership, not semantic
  // inference or a physical normal. Grayscale values 1–255 are categorical
  // IDs; their numeric magnitude has no geometric meaning. Exact matching
  // alpha coverage ensures unknown pixels cannot silently become geometry.
  let planes=null
  check(!(o.guidePlaneLayerId&&o.guidePlaneMaskIds),'Choose either a grayscale plane guide layer or named material masks, not both')
  if(o.guidePlaneLayerId){
    const pl=findLayer(source,o.guidePlaneLayerId)
    check(pl.id!==l.id&&(source.id!==a.id||pl.id!==layer.id),'Plane guide must be distinct from the height and target raster layers')
    check(source.id!==a.id||!pl.visible,'Hide a same-asset plane guide layer before shading the artwork')
    check(!pl.vector&&!pl.mask&&!pl.x&&!pl.y&&pl.opacity===1&&pl.blend==='normal'&&
      !Object.keys(source.frames[0].overrides[pl.id]??{}).length,
      'Plane guide requires a native static canvas-aligned raster without masks, transforms or overrides')
    const planeImage=store.pixels(source,pl.pixels),labels=new Uint8Array(a.width*a.height),ids=new Set()
    for(let i=0;i<labels.length;i++){
      const at=i*4,v=planeImage.data[at],alpha=planeImage.data[at+3]
      check(alpha===0||alpha===255,'Plane guide must be fully opaque grayscale or transparent')
      check(alpha===im.data[at+3],'Plane guide must match height guide alpha coverage exactly')
      if(alpha){
        check(v>0&&v===planeImage.data[at+1]&&v===planeImage.data[at+2],'Plane guide requires opaque nonzero grayscale IDs (1–255)')
        labels[i]=v;ids.add(v)
      }
    }
    planes={layer:pl,image:planeImage,labels,count:ids.size}
  }else if(o.guidePlaneMaskIds){
    const entries=o.guidePlaneMaskIds.map(id=>{
      const m=a.materialMasks?.find(x=>x.id===id)
      check(m,'Named plane material mask not found on the target asset','NOT_FOUND')
      return {...m,image:store.pixels(a,m.mask)}
    })
    const result=planeMembershipFromMasks(im,entries)
    // Bind the complete saved masks (including pixels outside the sparse
    // height support) via immutable raster hashes, not only derived labels.
    const stamps=result.ids.map(id=>{const m=entries.find(x=>x.id===id);return [m.id,m.name,m.mask]})
    planes={...result,stamps}
  }
  return {source,l,im,opaque,planes}
}

/** Use the same visible-target invariant as native material brush: only a
 * solid target layer exposed to the final composite is eligible. A same-color
 * translucent layer above still counts as coverage, since changing the
 * hidden underlying tone would make a blended, possibly off-palette pixel.
 */
function upperCoverage(store,a,layer){
  const f=a.frames[0],layers=orderedLayers(a.layers,f.layerOrder),i=layers.findIndex(l=>l.id===layer.id)
  const out=new Uint8Array(a.width*a.height)
  for(const l of layers.slice(i+1)){
    if(!l.visible||l.opacity*(f.overrides[l.id]?.opacity??1)<=0)continue
    const im=store.render(a,0,l.id)
    for(let n=0;n<out.length;n++)if(im.data[n*4+3])out[n]=1
  }
  return out
}
function analyze(c,o){
  const {p,store}=c,{a,layer}=materialRasterTarget(p,o)
  editable(a,layer)
  check(layer.opacity===1&&layer.blend==='normal','Relief requires a fully opaque normal-blend target layer')
  check(a.selection,'Select the intended material area before applying relief')
  const {ramp,bases}=resolveRamp(p.style,o),light=resolveLight(p.style,o),guide=sourceGuide(c,o,a,layer)
  const raw=store.pixels(a,layer.pixels),{w,h}=raw,selection=store.pixels(a,a.selection),guard=protectedRasterMask(store,a),
    before=store.render(a),covered=upperCoverage(store,a,layer),replacement={w,h,data:Buffer.from(raw.data)},mask=bitmap(w,h)
  const keys=ramp.map(rgbKey),indices=new Map(keys.map((n,i)=>[n,i])),baseKeys=new Set(bases.map(rgbKey))
  const valid=new Uint8Array(w*h)
  let geometryPixels=0
  // Geometry sampling is independent of the write selection/protection. A
  // selection edge must not invent a slope. But never sample through another
  // material, hidden layer area, an alpha hole or missing height-guide pixel.
  for(let i=0;i<valid.length;i++){
    const at=i*4,rgba=raw.data.readUInt32BE(at)
    if((rgba&255)!==255||!indices.has(rgba>>>8)||!guide.im.data[at+3]||covered[i]||
      before.data.readUInt32BE(at)!==rgba)continue
    valid[i]=1;geometryPixels++
  }
  const distance=o.radius,scale=o.depth/(2*distance*255),deadzone=o.threshold/100
  const [lx,ly]=lights[light],horizontal=Math.hypot(lx,ly)
  const Lx=lx/(horizontal*Math.SQRT2),Ly=ly/(horizontal*Math.SQRT2),Lz=1/Math.SQRT2
  const heightAt=(x,y)=>guide.im.data[(y*w+x)*4]
  const validAt=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&!!valid[y*w+x]
  const labelAt=(x,y)=>guide.planes?.labels[y*w+x]
  function derivative(x,y,dx,dy){
    // Every intermediate point must be valid, not merely the endpoints.
    // Explicit plane labels forbid differences between independently
    // authored local height origins, even where materials touch.
    const own=labelAt(x,y)
    for(let d=1;d<=distance;d++){
      const ax=x-dx*d,ay=y-dy*d,bx=x+dx*d,by=y+dy*d
      if(!validAt(ax,ay)||!validAt(bx,by))return null
      if(guide.planes&&(labelAt(ax,ay)!==own||labelAt(bx,by)!==own))return NaN
    }
    return (heightAt(x+dx*distance,y+dy*distance)-heightAt(x-dx*distance,y-dy*distance))*scale
  }
  let matchingPixels=0,protectedPixels=0,coveredPixels=0,missingGuidePixels=0,boundaryPixels=0,planeBoundaryPixels=0,
    flatPixels=0,deadzonePixels=0,clampedPixels=0,changedPixels=0,lightenedPixels=0,darkenedPixels=0
  for(let i=0;i<valid.length;i++){
    const at=i*4,rgba=raw.data.readUInt32BE(at)
    if(selection.data[at+3]!==255||(rgba&255)!==255||!baseKeys.has(rgba>>>8))continue
    matchingPixels++
    if(covered[i]||before.data.readUInt32BE(at)!==rgba){coveredPixels++;continue}
    if(guard?.data[at+3]){protectedPixels++;continue}
    if(!guide.im.data[at+3]){missingGuidePixels++;continue}
    const x=i%w,y=Math.floor(i/w)
    const dx=derivative(x,y,1,0),dy=derivative(x,y,0,1)
    // NaN denotes a foreign-plane sample; null denotes another unresolved sample.
    // Neither contributes to a gradient. A nonzero gradient from the valid
    // orthogonal axis remains available, as in the legacy boundary behavior.
    if(Number.isNaN(dx)||Number.isNaN(dy))planeBoundaryPixels++
    if(!Number.isFinite(dx)||!Number.isFinite(dy))boundaryPixels++
    const gx=Number.isFinite(dx)?dx:0,gy=Number.isFinite(dy)?dy:0
    if(gx===0&&gy===0){flatPixels++;continue}
    // Height-map normal N=(-gx,-gy,1) normalized. Fixed 45° distant
    // directional light. Subtract the flat-surface response so untouched
    // planar material stays artist-authored. Quantize only signed ramp steps.
    const lambert=clamp((-gx*Lx-gy*Ly+Lz)/Math.hypot(gx,gy,1),0,1)
    const delta=lambert-Lz
    const response=delta>=0?delta/(1-Lz):delta/Lz
    const magnitude=Math.abs(response)
    if(magnitude<=deadzone||magnitude<1e-9){deadzonePixels++;continue}
    const n=Math.min(o.maxSteps,1+Math.floor((magnitude-deadzone)/(1-deadzone)*o.maxSteps))
    const index=indices.get(rgba>>>8),next=clamp(index+(delta>0?n:-n),0,keys.length-1)
    if(next===index){clampedPixels++;continue}
    replacement.data.writeUInt32BE((keys[next]*256+255)>>>0,at)
    mask.data.writeUInt32BE(0xffffffff,at);changedPixels++
    if(next>index)lightenedPixels++;else darkenedPixels++
  }
  const after=changedPixels?store.render(a,0,undefined,new Map([[layer.id,replacement]])):before
  let visibleChanged=0
  for(let i=0;i<valid.length;i++){
    const at=i*4
    if(before.data.readUInt32BE(at)===after.data.readUInt32BE(at))continue
    check(mask.data[at+3]&&after.data.readUInt32BE(at)===replacement.data.readUInt32BE(at),
      'Relief would change pixels outside the exact visible material ramp')
    visibleChanged++
  }
  check(visibleChanged===changedPixels,'Relief would change hidden pixels')
  const metrics={matchingPixels,geometryPixels,guideOpaquePixels:guide.opaque,protectedPixels,coveredPixels,
    missingGuidePixels,boundaryPixels,flatPixels,deadzonePixels,clampedPixels,changedPixels,
    lightenedPixels,darkenedPixels,changedBounds:bounds(mask),
    ...(guide.planes?{planeCount:guide.planes.count,planeBoundaryPixels}:{})}
  const recipe={assetId:a.id,layerId:layer.id,guideAssetId:guide.source.id,guideLayerId:guide.l.id,
    ...(guide.planes?.layer?{guidePlaneLayerId:guide.planes.layer.id}:{}),
    ...(guide.planes?.ids?{guidePlaneMaskIds:guide.planes.ids}:{}),baseColors:bases,...(o.projectMaterial?{projectMaterial:o.projectMaterial}:{ramp}),
    lightSource:o.lightSource,...(o.lightSource==='manual'?{light}:{}),
    depth:o.depth,radius:o.radius,maxSteps:o.maxSteps,threshold:o.threshold}
  const fingerprintData=createHash('sha256').update(JSON.stringify([recipe,ramp,light,p.style.locked,p.style.palette,
    layer.pixels,guide.l.pixels,a.selection,a.protectedRegions,metrics]))
    .update(raw.data).update(guide.im.data)
    .update(guide.planes?.image?.data??Buffer.alloc(0))
  if(guide.planes?.ids)fingerprintData.update('named-plane-masks-v1').update(JSON.stringify(guide.planes.stamps)).update(guide.planes.labels)
  const fingerprint=fingerprintData.update(before.data).update(after.data).digest('hex')
  return {a,layer,before,after,mask,replacement,recipe,metrics,ramp,light,fingerprint}
}

register('material_relief.preview',
  'Preview directional native pixel relief using an explicitly authored same-size grayscale height guide and ordered material ramp. Central differences with valid opposed samples, Lambertian normal at fixed 45° light, quantized signed ramp shifts; flat height unchanged. Current selected opaque exact base colors only, optional guidePlaneLayerId uses opaque nonzero grayscale IDs with exact height-guide alpha support, or guidePlaneMaskIds uses 2–8 distinct nonoverlapping named target material masks covering every opaque height sample. Derivative samples never cross labelled plane boundaries. No guide resizing, noise/material recognition. Protected, covered and unrelated pixels untouched. Never writes.',
  shape,example,(c,o)=>{
    const {before,after,mask,recipe,metrics,ramp,light,fingerprint}=analyze(c,o)
    return {mimeType:'image/png',before:png64(before),after:png64(after),changedMask:png64(mask),
      recipe,metrics,resolvedRamp:ramp,effectiveLight:light,fingerprint,changed:metrics.changedPixels>0}
  },'read')
register('material_relief.apply',
  'Apply the exact reviewed native height-guide relief to the chosen editable raster layer in one Undo. Requires preview fingerprint and expectedVersion. Guide, source silhouette, alpha, protected areas, and other layers are unchanged.',
  {...shape,fingerprint:fingerprintSchema},{...example,fingerprint:'0'.repeat(64)},(c,o)=>{
    check(o.expectedVersion!==undefined,'Review material relief before applying')
    const {a,layer,replacement,recipe,metrics,ramp,light,fingerprint}=analyze(c,o)
    check(o.fingerprint===fingerprint,'Height guide, selection, light or ramp changed; preview again','CONFLICT')
    check(metrics.changedPixels>0,'No selected relief pixels would change')
    layer.pixels=c.store.put(replacement)
    return {...update(a,[layer.id]),layerId:layer.id,recipe,metrics,resolvedRamp:ramp,effectiveLight:light}
  })
