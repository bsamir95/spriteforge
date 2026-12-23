import { createHash } from 'node:crypto'
import { asset, id, int, register, rgb, update, z } from './registry.js'
import { bitmap, bounds, check, line, png, region } from './raster.js'
import { editable, findAsset, findLayer } from './store.js'
import { orderedLayers } from './layer-placement.js'
import { protectedRasterMask } from './protected-regions.js'
import { materialRasterTarget } from './material-samples.js'

const point=z.tuple([int(0,255),int(0,255)])
const shape={...asset,layerId:id,baseColors:z.array(rgb).min(1).max(16),
  sourceAssetId:id,sourceLayerId:id,
  sourceRect:z.strictObject({x:int(0,255),y:int(0,255),width:int(1,32),height:int(1,32)}),
  points:z.array(point).min(1).max(256),spacing:int(1,64).default(6),
  rotation:z.union([z.literal(0),z.literal(90),z.literal(180),z.literal(270)]).default(0),
  variation:z.enum(['fixed','mirror-x','mirror-xy']).default('fixed'),
  seed:int(0,2147483647).default(0),margin:int(0,3).default(1)}
const fingerprintSchema=z.string().regex(/^[a-f0-9]{64}$/)
const example={assetId:'silhouette',layerId:'material',baseColors:['#947153'],sourceAssetId:'texture',sourceLayerId:'grain',
  sourceRect:{x:0,y:0,width:7,height:5},points:[[6,9],[20,12],[27,22]],spacing:9,margin:1}
const png64=b=>png(b).toString('base64')
const rgbKey=c=>Number.parseInt(c.slice(1),16)
const hash=(seed,x,y)=>{
  let n=(seed^Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca6b))>>>0
  n=Math.imul(n^(n>>>16),0x7feb352d)
  return (n^(n>>>15))>>>0
}

// The reusable source is an explicitly authored native raster crop. Approved
// or locked source artwork can be read; it is never changed to make a brush.
export function sourceCrop({p,store},o) {
  const a=findAsset(p,o.sourceAssetId),l=findLayer(a,o.sourceLayerId)
  check(a.frames.length===1&&a.width<=256&&a.height<=256&&!a.skeleton&&!a.rigs?.length&&
    !a.styleFamily&&!a.directionSet&&!a.sceneStage&&!a.grid&&!a.tileset&&
    !a.layers.some(layer=>layer.attachment)&&!l.vector&&!l.mask&&!l.x&&!l.y&&
    l.visible&&l.opacity===1&&l.blend==='normal'&&!Object.keys(a.frames[0].overrides[l.id]??{}).length,
    'Choose a visible, native static texture layer without offsets, masks or overrides, at most 256px per side')
  const {x,y,width,height}=o.sourceRect
  check(x+width<=a.width&&y+height<=a.height,'Texture source rectangle extends outside its layer')
  const im=region(store.pixels(a,l.pixels),x,y,width,height)
  const colors=new Set()
  for(let at=0;at<im.data.length;at+=4){
    const alpha=im.data[at+3]
    check(alpha===0||alpha===255,'Texture source must use fully opaque or transparent native pixels')
    if(alpha)colors.add(im.data.readUIntBE(at,3))
  }
  check(colors.size,'Texture source rectangle has no opaque texture pixels')
  return {a,l,im,colors}
}

// Rotation is exact integer clockwise rotation, then optional reflection in
// the oriented axes. No resize, sampling interpolation or source import.
function stampPixels(im,rotation){
  const w=rotation===90||rotation===270?im.h:im.w,h=rotation===90||rotation===270?im.w:im.h,pixels=[]
  for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
    const at=(y*im.w+x)*4
    if(!im.data[at+3])continue
    let u=x,v=y
    if(rotation===90)[u,v]=[im.h-1-y,x]
    if(rotation===180)[u,v]=[im.w-1-x,im.h-1-y]
    if(rotation===270)[u,v]=[y,im.w-1-x]
    pixels.push({x:u,y:v,rgba:im.data.readUInt32BE(at)})
  }
  return {w,h,pixels}
}

function centers(o,w,h,stampCount){
  check(o.points.every(([x,y])=>x<w&&y<h),'Brush path points must stay inside the canvas')
  const result=[],seen=new Set()
  // Start with the first point. Follow native Bresenham steps and require
  // the requested spacing from the most recent dab. Duplicate centers are
  // never stamped twice, including a self-crossing or retraced path.
  let last
  const emit=(x,y)=>{
    const k=y*w+x
    if(seen.has(k)||(last&&Math.hypot(x-last[0],y-last[1])<o.spacing))return
    seen.add(k);last=[x,y];result.push(last)
    check(result.length<=2048&&result.length*stampCount<=2_000_000,'Material brush exceeds native stamp work limit; shorten the path or increase spacing')
  }
  emit(...o.points[0])
  for(let i=1;i<o.points.length;i++)line(...o.points[i-1],...o.points[i],emit)
  return result
}

function visibleEligibility({a,layer,store,raw,before,baseColors,selection,guard}){
  const {w,h}=raw, covered=new Uint8Array(w*h), frame=a.frames[0], layers=orderedLayers(a.layers,frame.layerOrder)
  const targetIndex=layers.findIndex(l=>l.id===layer.id)
  // Conservatively exclude every pixel with visible overlying coverage, even
  // when the covering RGB happens to equal the base RGB. Otherwise replacing
  // the lower coat can change a blended composite into a non-palette color.
  for(const above of layers.slice(targetIndex+1)){
    if(!above.visible||above.opacity*(frame.overrides[above.id]?.opacity??1)<=0)continue
    const im=store.render(a,0,above.id)
    for(let i=0;i<covered.length;i++)if(im.data[i*4+3])covered[i]=1
  }
  const matched=new Uint8Array(w*h),eligible=new Uint8Array(w*h)
  let matchingPixels=0,protectedMaterialPixels=0,coveredMaterialPixels=0
  for(let i=0;i<matched.length;i++){
    const at=i*4,rgba=raw.data.readUInt32BE(at)
    if(selection.data[at+3]!==255||(rgba&255)!==255||!baseColors.has(rgba>>>8))continue
    matchingPixels++
    if(covered[i]||before.data.readUInt32BE(at)!==rgba){coveredMaterialPixels++;continue}
    matched[i]=1
    if(guard?.data[at+3]){protectedMaterialPixels++;continue}
    eligible[i]=1
  }
  return {matched,eligible,matchingPixels,protectedMaterialPixels,coveredMaterialPixels}
}
function erode(mask,w,h,margin){
  let current=mask
  for(let n=0;n<margin;n++){
    const next=new Uint8Array(mask.length)
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const i=y*w+x
      if(current[i]&&current[i-1]&&current[i+1]&&current[i-w]&&current[i+w])next[i]=1
    }
    current=next
  }
  return current
}
function analyze(c,o){
  const {p,store}=c,{a,layer}=materialRasterTarget(p,o)
  editable(a,layer)
  check(layer.opacity===1&&layer.blend==='normal','Material brush requires a fully opaque normal-blend target layer')
  check(a.selection,'Select the intended material region before brushing')
  const source=sourceCrop(c,o),baseColors=new Set(o.baseColors.map(rgbKey))
  check(baseColors.size===o.baseColors.length,'Base material colors must be unique')
  if(p.style.locked){
    const palette=new Set(p.style.palette.map(rgbKey))
    check([...baseColors,...source.colors].every(c=>palette.has(c)),
      'Every base and opaque texture color must exist in the locked project palette')
  }
  const stamp=stampPixels(source.im,o.rotation),raw=store.pixels(a,layer.pixels),{w,h}=raw,
    before=store.render(a),selection=store.pixels(a,a.selection),guard=protectedRasterMask(store,a)
  const scope=visibleEligibility({a,layer,store,raw,before,baseColors,selection,guard})
  const interior=erode(scope.eligible,w,h,o.margin),path=centers(o,w,h,stamp.pixels.length)
  const replacement={w,h,data:Buffer.from(raw.data)},mask=bitmap(w,h),claimed=new Uint8Array(w*h)
  let changedPixels=0,protectedHits=0,contourHits=0,outOfMaterialHits=0,outOfCanvasHits=0,overlapHits=0,addressedPixels=0
  for(const [cx,cy] of path){
    const key=hash(o.seed,cx,cy),flipX=o.variation!=='fixed'&&!!(key&1),flipY=o.variation==='mirror-xy'&&!!(key&2)
    const dx=cx-Math.floor(stamp.w/2),dy=cy-Math.floor(stamp.h/2)
    for(const px of stamp.pixels){
      const x=dx+(flipX?stamp.w-1-px.x:px.x),y=dy+(flipY?stamp.h-1-px.y:px.y)
      if(x<0||y<0||x>=w||y>=h){outOfCanvasHits++;continue}
      const i=y*w+x,at=i*4
      if(!scope.matched[i]){outOfMaterialHits++;continue}
      if(guard?.data[at+3]){protectedHits++;continue}
      if(!interior[i]){contourHits++;continue}
      if(claimed[i]){overlapHits++;continue}
      claimed[i]=1;addressedPixels++
      if(raw.data.readUInt32BE(at)===px.rgba)continue
      replacement.data.writeUInt32BE(px.rgba,at);mask.data.writeUInt32BE(0xffffffff,at);changedPixels++
    }
  }
  const after=changedPixels?store.render(a,0,undefined,new Map([[layer.id,replacement]])):before
  let visibleChanged=0
  for(let i=0;i<interior.length;i++){
    const at=i*4
    if(before.data.readUInt32BE(at)===after.data.readUInt32BE(at))continue
    check(mask.data[at+3],'Material texture would change pixels outside its exact native mask')
    check(after.data.readUInt32BE(at)===replacement.data.readUInt32BE(at),'Material brush would blend a changed pixel unexpectedly')
    visibleChanged++
  }
  check(visibleChanged===changedPixels,'Material brush would change hidden pixels')
  const metrics={dabCount:path.length,sourceWidth:stamp.w,sourceHeight:stamp.h,sourceOpaquePixels:stamp.pixels.length,
    matchingPixels:scope.matchingPixels,protectedMaterialPixels:scope.protectedMaterialPixels,
    coveredMaterialPixels:scope.coveredMaterialPixels,interiorPixels:interior.reduce((sum,v)=>sum+v,0),
    addressedPixels,changedPixels,protectedHits,contourHits,outOfMaterialHits,outOfCanvasHits,overlapHits,
    changedBounds:bounds(mask)}
  const recipe={assetId:a.id,layerId:layer.id,baseColors:o.baseColors.map(c=>c.toLowerCase()),
    sourceAssetId:source.a.id,sourceLayerId:source.l.id,sourceRect:o.sourceRect,
    points:o.points,spacing:o.spacing,rotation:o.rotation,variation:o.variation,seed:o.seed,margin:o.margin}
  const fingerprint=createHash('sha256').update(JSON.stringify([recipe,p.style.locked,p.style.palette,
    layer.pixels,source.l.pixels,a.selection,a.protectedRegions,metrics])).update(source.im.data).update(raw.data)
    .update(before.data).update(after.data).digest('hex')
  return {a,layer,before,after,mask,replacement,metrics,recipe,fingerprint}
}

register('material_brush.preview',
  'Preview a user-authored native texture crop stamped along a canvas path within the selected exact opaque material colors only. Integer rotation and seeded optional mirror variants, fixed spacing, optional native contour margin. Skips saved protection, unrelated colors, holes and overlapping upper layers; never resizes or infers materials. No writes.',
  shape,example,(c,o)=>{
    const {before,after,mask,metrics,recipe,fingerprint}=analyze(c,o)
    return {mimeType:'image/png',before:png64(before),after:png64(after),changedMask:png64(mask),metrics,recipe,fingerprint,changed:metrics.changedPixels>0}
  },'read')
register('material_brush.apply',
  'Apply the exact reviewed native material-brush path to the selected editable target layer as one Undo. Requires the preview fingerprint and project version. Transparent source pixels skip, and all changed target pixels remain opaque exact native colors. No other layer or separate source asset changes.',
  {...shape,fingerprint:fingerprintSchema},{...example,fingerprint:'0'.repeat(64)},(c,o)=>{
    check(o.expectedVersion!==undefined,'Review the material brush before applying')
    const {a,layer,replacement,metrics,recipe,fingerprint}=analyze(c,o)
    check(fingerprint===o.fingerprint,'Material brush source, selection or recipe changed; preview again','CONFLICT')
    check(metrics.changedPixels>0,'No selected interior material pixels would change')
    layer.pixels=c.store.put(replacement)
    return {...update(a,[layer.id]),layerId:layer.id,metrics,recipe}
  })
