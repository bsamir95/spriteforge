import { createHash } from 'node:crypto'
import { asset,id,point,rgb,register,update,z } from './registry.js'
import { bitmap,bounds,check,png } from './raster.js'
import { editable,findAsset,uid } from './store.js'
import { materialRasterTarget } from './material-samples.js'
import { protectedRasterMask } from './protected-regions.js'
import { orderedLayers } from './layer-placement.js'

const name=z.string().trim().min(1).max(64)
const hash=z.string().regex(/^[a-f0-9]{64}$/)
export const materialMasksSchema=z.array(z.strictObject({id,name,mask:hash})).max(8).superRefine((rs,ctx)=>{
  if(new Set(rs.map(r=>r.id)).size!==rs.length||new Set(rs.map(r=>r.name.toLowerCase())).size!==rs.length)
    ctx.addIssue({code:'custom',message:'Duplicate named material mask'})
})
const recipe={...asset,layerIds:z.array(id).min(1).max(8),colors:z.array(rgb).min(1).max(256),
  seeds:z.array(point).min(1).max(16).optional(),ownership:z.enum(['contribution','topmost']).default('contribution'),combine:z.enum(['replace','add','subtract','intersect']).default('replace')}
const example={assetId:'drawing',layerIds:['ink'],colors:['#664432','#aa7755'],seeds:[[10,10]]}
function target(p,assetId){
  const a=findAsset(p,assetId)
  check(a.width<=256&&a.height<=256&&a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&
    !a.styleFamily&&!a.directionSet&&!a.sceneStage&&!a.grid&&!a.tileset&&!a.atlasId&&!a.layers.some(l=>l.vector||l.attachment),
  'Named material masks require a standalone static raster asset at most 256 pixels per side')
  return a
}
export function validateMaterialMask(bytes){
  let count=0
  for(let i=0;i<bytes.length;i+=4){
    const v=bytes.readUInt32BE(i)
    check(v===0||v===0xffffffff,'Invalid named material mask')
    if(v)count++
  }
  check(count>0,'Empty named material mask')
  return count
}
function listMasks(store,a){
  return (a.materialMasks??[]).map(r=>{
    const b=store.pixels(a,r.mask)
    return {id:r.id,name:r.name,pixels:validateMaterialMask(b.data),bounds:bounds(b)}
  })
}
// Explicit topmost ownership, not color/material recognition. A selected
// aligned opaque layer owns its visible exact pixel even if the underlying
// RGB is identical. Never attribute blended/overlaid pixels to that layer.
// Respect effective frame order, visibility, opacity, raster placement/masks
// when detecting overlying coverage, just as the material brush does.
function topmostEligibility(store,a,layers,raws,composite,colors,protectedMask){
  const n=a.width*a.height,covered=new Uint8Array(n),owned=new Uint8Array(n)
  const chosen=new Map(layers.map((l,i)=>[l.id,raws[i]]))
  const frame=a.frames[0]
  let remaining=chosen.size
  for(const layer of [...orderedLayers(a.layers,frame.layerOrder)].reverse()){
    const raw=chosen.get(layer.id)
    if(!layer.visible||layer.opacity*(frame.overrides[layer.id]?.opacity??1)<=0)continue
    const pixels=raw??store.render(a,0,layer.id)
    for(let i=0;i<n;i++){
      if(covered[i])continue
      const at=4*i
      if(!pixels.data[at+3])continue
      covered[i]=1
      if(raw&&!protectedMask?.[at+3]){
        const rgba=raw.data.readUInt32BE(at)
        if(colors.has(rgba)&&rgba===composite.data.readUInt32BE(at))owned[i]=1
      }
    }
    if(raw&&--remaining===0)break
  }
  return owned
}

function plan(c,o){
  const {store,p}=c,a=target(p,o.assetId)
  check(new Set(o.layerIds).size===o.layerIds.length,'Choose distinct material layers')
  const layers=o.layerIds.map(layerId=>materialRasterTarget(p,{assetId:a.id,layerId}).layer)
  check(layers.every(l=>l.opacity===1&&l.blend==='normal'),'Choose normal-blend raster layers at 100% opacity')
  check(o.combine==='replace'||a.selection,'Create a selection before combining masks')
  const {width:w,height:h}=a, composite=store.render(a), raws=layers.map(l=>store.pixels(a,l.pixels))
  const without=store.render(a,0,undefined,new Map(layers.map(l=>[l.id,bitmap(w,h)])))
  const colors=new Set(o.colors.map(s=>Number.parseInt(s.slice(1)+'ff',16)))
  const protectedMask=protectedRasterMask(store,a)?.data,old=a.selection?store.pixels(a,a.selection).data:null
  const topmost=o.ownership==='topmost'
  const allowed=topmost?topmostEligibility(store,a,layers,raws,composite,colors,protectedMask):new Uint8Array(w*h)
  let protectedPixels=0
  for(let i=0;i<allowed.length;i++){
    const at=i*4,shown=composite.data.readUInt32BE(at)
    if(protectedMask?.[at+3]){protectedPixels++;continue}
    if(!topmost&&colors.has(shown)&&shown!==without.data.readUInt32BE(at)&&raws.some(r=>r.data.readUInt32BE(at)===shown))
      allowed[i]=1
  }
  const candidate=new Uint8Array(w*h)
  if(o.seeds){
    const queue=[]
    for(const [x,y] of o.seeds){
      check(x>=0&&x<w&&y>=0&&y<h&&allowed[y*w+x],'Material seed must be an eligible visible, unprotected matching pixel')
      const i=y*w+x
      if(!candidate[i]){candidate[i]=1;queue.push(i)}
    }
    const visit=i=>{if(allowed[i]&&!candidate[i]){candidate[i]=1;queue.push(i)}}
    for(let j=0;j<queue.length;j++){
      const i=queue[j],x=i%w
      if(x>0)visit(i-1);if(x+1<w)visit(i+1)
      if(i>=w)visit(i-w);if(i+w<candidate.length)visit(i+w)
    }
  }else candidate.set(allowed)
  const mask=bitmap(w,h)
  let candidatePixels=0,selectedPixels=0
  for(let i=0;i<candidate.length;i++){
    if(candidate[i])candidatePixels++
    const at=i*4,prior=!!(old&&old[at+3]>=128),match=!!candidate[i]
    const selected=o.combine==='replace'?match:o.combine==='add'?prior||match:o.combine==='subtract'?prior&&!match:prior&&match
    if(selected&&!protectedMask?.[at+3]){mask.data.writeUInt32BE(0xffffffff,at);selectedPixels++}
  }
  // Preserve the original contribution hash; explicitly pin a new policy
  // and its exact eligibility in topmost mode to prevent cross-mode replay.
  const digest=createHash('sha256').update(JSON.stringify([a.id,w,h,[...o.layerIds].sort(),[...colors].sort(),o.seeds,o.combine]))
    .update(composite.data).update(without.data).update(old??Buffer.alloc(0)).update(protectedMask??Buffer.alloc(0)).update(mask.data)
  if(topmost)digest.update('topmost-v1').update(allowed)
  const fingerprint=digest.digest('hex')
  return {a,mask,composite,fingerprint,selectedPixels,candidatePixels,protectedPixels,...(topmost?{ownership:'topmost'}:{})}
}
function metrics(r){return {fingerprint:r.fingerprint,selectedPixels:r.selectedPixels,candidatePixels:r.candidatePixels,protectedPixels:r.protectedPixels,...(r.ownership?{ownership:r.ownership}:{})}}
register('material_masks.preview','Preview a positive editable canvas mask using up to 256 exact visible opaque RGB colors contributed by the chosen aligned layers. Optional four-connected seeds, selection boolean operations, protected pixels excluded. Default contribution omits identical underneath pixels. Optional ownership: topmost selects exact opaque visible pixels of the named topmost layer even if underneath RGB matches, excluding overlying coverage. Neither mode infers semantic materials or edits art.',recipe,example,(c,o)=>{
  const r=plan(c,o), overlay={...r.composite,data:Buffer.from(r.composite.data)}
  for(let i=0;i<overlay.data.length;i+=4)if(r.mask.data[i+3]){
    const visible=overlay.data[i+3]>0
    for(const [k,v] of [61,225,192].entries())overlay.data[i+k]=visible?Math.round(overlay.data[i+k]*.35+v*.65):v
    if(!visible)overlay.data[i+3]=170
  }
  return {mimeType:'image/png',data:png(overlay).toString('base64'),mask:png(r.mask).toString('base64'),...metrics(r)}
},'read')
register('material_masks.save','Save a reviewed named canvas-space material mask, independent of pixels and current selection. One Undo. Coordinate mask stays fixed during recolor; remove masks before resizing. Requires preview and expectedVersion. Use the same explicit ownership mode as preview.',{...recipe,name,fingerprint:hash},{...example,name:'Wood',fingerprint:'0'.repeat(64)},(c,o)=>{
  check(o.expectedVersion!==undefined,'Pin the reviewed material mask version')
  const r=plan(c,o),a=r.a
  editable(a);check(r.fingerprint===o.fingerprint,'Material mask preview changed; preview again','CONFLICT')
  check(r.selectedPixels>0,'Cannot save an empty named material mask')
  const entries=a.materialMasks??[]
  check(entries.length<8,'An asset can have at most eight named material masks')
  check(!entries.some(m=>m.name.toLowerCase()===o.name.toLowerCase()),'Material mask name is already in use')
  const maskId=uid()
  a.materialMasks=[...entries,{id:maskId,name:o.name,mask:c.store.put(r.mask)}]
  return {...update(a,[]),maskId,masks:listMasks(c.store,a),...metrics(r)}
})
register('material_masks.list','List named canvas-space material masks; no pixel or selection changes.',asset,example,({p,store},o)=>({masks:listMasks(store,target(p,o.assetId))}),'read')
register('material_masks.activate','Load a named material mask as current editable selection, excluding currently protected pixels; one Undo. Stored canvas coordinates are fixed, not live semantic classification.',{...asset,maskId:id},{assetId:'drawing',maskId:'saved-mask'},({p,store},o)=>{
  const a=target(p,o.assetId);editable(a)
  const entry=a.materialMasks?.find(m=>m.id===o.maskId)
  check(entry,'Named material mask not found','NOT_FOUND')
  const source=store.pixels(a,entry.mask),protect=protectedRasterMask(store,a),mask=bitmap(a.width,a.height)
  validateMaterialMask(source.data)
  for(let i=0;i<source.data.length;i+=4)if(source.data[i+3]&&!protect?.data[i+3])mask.data.writeUInt32BE(0xffffffff,i)
  check(bounds(mask),'Named material mask is fully protected')
  a.selection=store.put(mask)
  return {...update(a,[]),maskId:o.maskId,selectedPixels:validateMaterialMask(mask.data)}
})
register('material_masks.remove','Remove named material mask only; current selection and artwork are unchanged.',{...asset,maskId:id},{assetId:'drawing',maskId:'saved-mask'},({p,store},o)=>{
  const a=findAsset(p,o.assetId);editable(a)
  check(a.materialMasks?.some(m=>m.id===o.maskId),'Named material mask not found','NOT_FOUND')
  a.materialMasks=a.materialMasks.filter(m=>m.id!==o.maskId)
  if(!a.materialMasks.length)delete a.materialMasks
  return {...update(a,[]),masks:listMasks(store,a)}
})

// A manually refined selection is a separate draft, not a semantic/material
// classifier. Replace only the reviewed saved mask; protected coordinates keep
// their old membership so activating a mask after adding protection cannot
// silently delete its original geometry.
const updateShape={...asset,maskId:id}
const updateExample={assetId:'drawing',maskId:'saved-mask'}
function planUpdate(c,o){
  check(o.expectedVersion!==undefined,'Pin the project version before reviewing a material mask update')
  const {p,store}=c,a=target(p,o.assetId)
  editable(a)
  const entry=a.materialMasks?.find(m=>m.id===o.maskId)
  check(entry,'Named material mask not found','NOT_FOUND')
  check(a.selection,'Activate or create a selection before reviewing a material mask update')
  const old=store.pixels(a,entry.mask),selection=store.pixels(a,a.selection),protect=protectedRasterMask(store,a)
  validateMaterialMask(old.data)
  const mask=bitmap(a.width,a.height),composite=store.render(a)
  const overlay={...composite,data:Buffer.from(composite.data)}
  let selectedPixels=0,addedPixels=0,removedPixels=0,retainedPixels=0,blockedPixels=0,protectedRetainedPixels=0
  for(let i=0;i<old.data.length;i+=4){
    const was=old.data.readUInt32BE(i)===0xffffffff,chosen=selection.data.readUInt32BE(i)
    check(chosen===0||chosen===0xffffffff,'Material mask update needs a binary selection (opaque white or transparent black)')
    const want=chosen===0xffffffff,guarded=!!protect?.data[i+3]
    const next=guarded?was:want
    let tint
    if(next){mask.data.writeUInt32BE(0xffffffff,i);selectedPixels++}
    if(!was&&next){addedPixels++;tint=[61,225,192]}
    else if(was&&!next){removedPixels++;tint=[255,165,82]}
    else if(was&&next){retainedPixels++;tint=[122,150,146]}
    if(guarded){
      if(was)protectedRetainedPixels++
      if(was!==want){blockedPixels++;tint=[181,139,248]}
    }
    if(tint){
      const visible=overlay.data[i+3]>0
      for(let k=0;k<3;k++)overlay.data[i+k]=visible?Math.round(overlay.data[i+k]*.35+tint[k]*.65):tint[k]
      if(!visible)overlay.data[i+3]=170
    }
  }
  check(selectedPixels>0,'Cannot replace a named material mask with an empty mask')
  const metrics={maskId:entry.id,selectedPixels,addedPixels,removedPixels,retainedPixels,blockedPixels,protectedRetainedPixels}
  const fingerprint=createHash('sha256').update(JSON.stringify(['material-mask-edit-v1',a.id,a.width,a.height,c.row.version,entry.id,entry.name,entry.mask,metrics]))
    .update(old.data).update(selection.data).update(protect?.data??Buffer.alloc(0)).update(composite.data).update(mask.data).digest('hex')
  return {a,entry,mask,overlay,metrics,fingerprint}
}
register('material_masks.update_preview',
  'Review changing one stored material mask from the current binary canvas selection. Teal added, orange removed, muted retained, violet protected differences ignored. Existing protected membership stays fixed; activation still excludes protected pixels. No artwork, selection or saved mask changes.',
  updateShape,updateExample,(c,o)=>{
    const r=planUpdate(c,o)
    return {mimeType:'image/png',data:png(r.overlay).toString('base64'),mask:png(r.mask).toString('base64'),...r.metrics,fingerprint:r.fingerprint}
  },'read')
register('material_masks.update_apply',
  'Apply the exact reviewed manual selection to the same named material mask ID, preserving its name, other masks, active selection and artwork. Protected membership stays fixed; one Undo. Preview/version/fingerprint required.',
  {...updateShape,fingerprint:hash},{...updateExample,fingerprint:'0'.repeat(64)},(c,o)=>{
    const r=planUpdate(c,o)
    check(o.fingerprint===r.fingerprint,'Material mask update changed; preview again','CONFLICT')
    check(r.metrics.addedPixels+r.metrics.removedPixels>0,'No unprotected material mask pixels would change')
    r.entry.mask=c.store.put(r.mask)
    return {...update(r.a,[]),masks:listMasks(c.store,r.a),...r.metrics,fingerprint:r.fingerprint}
  })
