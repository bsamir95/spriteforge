import { createHash } from 'node:crypto'
import { extract as extractMaterialRegions } from './material-regions.js'
import { materialRasterTarget } from './material-samples.js'
import { protectedRasterMask } from './protected-regions.js'
import { orderedLayers } from './layer-placement.js'
import { bitmap, blit, bounds, check, decode, png } from './raster.js'
import { asset, id, label, register, result, tools, z } from './registry.js'
import { findAsset, findLayer } from './store.js'

const stamp=z.string().regex(/^[a-f0-9]{64}$/)
const encodedMask=z.string().min(24).max(400000).regex(/^[A-Za-z0-9+/]+={0,2}$/)
const part=z.union([z.strictObject({name:label,regionIds:z.array(id).min(1).max(16)}),
  z.strictObject({name:label,mask:encodedMask,sourceFingerprint:stamp.optional()})])
const shape={...asset,layerId:id,mode:z.enum(['auto','connected','color-family']).default('auto'),
  useExamples:z.boolean().default(false),packetFingerprint:stamp.optional(),parts:z.array(part).min(2).max(6)}
const example={assetId:'reference',layerId:'artwork',mode:'color-family',packetFingerprint:'0'.repeat(64),
  parts:[{name:'Handle',regionIds:['region-31']},{name:'Panel',regionIds:['region-52','region-103']}]}

const maskDigest=image=>createHash('sha256').update(image.data).digest('hex')
const pngSignature=Buffer.from('89504e470d0a1a0a','hex')
export function target(c,o){
  const {a,layer}=materialRasterTarget(c.p,o),store=c.store
  check(layer.opacity===1&&layer.blend==='normal','Multi-part extraction requires a normal-blend layer at 100% opacity')
  const raw=store.pixels(a,layer.pixels),{w,h}=raw,before=store.render(a)
  const others=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
  const protection=protectedRasterMask(store,a)
  const hash=createHash('sha256').update(JSON.stringify([a.id,layer.id,layer.name,w,h,a.protectedRegions]))
    .update(raw.data).update(before.data).update(others.data)
  if(protection)hash.update(protection.data)
  return {a,layer,raw,w,h,before,others,protection,sourceFingerprint:hash.digest('hex')}
}
export function validatePixel({raw,before,others,protection},at){
  check(!protection?.data[at+3],'A selected region intersects saved protection; choose a different region')
  check(!others.data[at+3],'A selected region overlaps another visible layer')
  check(raw.data[at+3]===255&&before.data.readUInt32BE(at)===raw.data.readUInt32BE(at)&&
    before.data.readUInt32BE(at)!==others.data.readUInt32BE(at),
    'A selected region contains translucent, transparent, obscured or non-contributing pixels')
}
function parseMask(encoded,w,h){
  const bytes=Buffer.from(encoded,'base64')
  check(bytes.toString('base64')===encoded&&bytes.length>=33&&bytes.subarray(0,8).equals(pngSignature)&&
    bytes.toString('ascii',12,16)==='IHDR'&&bytes.readUInt32BE(16)===w&&bytes.readUInt32BE(20)===h,
    'Use a valid PNG mask with exact source canvas dimensions')
  const decoded=decode(bytes,256),mask=bitmap(w,h),queue=[]
  check(decoded.w===w&&decoded.h===h,'Mask dimensions do not match the source canvas')
  for(let i=0;i<w*h;i++){
    const a=decoded.data[i*4+3]
    check(a===0||a===255,'Mask requires binary alpha (0 or 255)')
    if(a===255){queue.push(i);mask.data.writeUInt32BE(0xffffffff,i*4)}
  }
  check(queue.length,'Each selected part needs at least one visible pixel')
  return {queue,maskSha256:maskDigest(mask)}
}

register('reference_component.capture_selection',
  'Capture the current canvas selection as one reviewed binary-alpha PNG mask on this static raster layer. Selection padding on fully transparent source pixels is omitted and counted; any protected, translucent, obscured or overlapping selected artwork is rejected. No writes. Source fingerprint remains valid through selection-only edits.',
  {...asset,layerId:id},{assetId:'reference',layerId:'artwork'},(c,o)=>{
    check(o.expectedVersion!==undefined,'Capture the selection at its current project version')
    const source=target(c,o),{a,w,h,raw,sourceFingerprint}=source
    check(a.selection,'Select a component on the source canvas first')
    const selection=c.store.pixels(a,a.selection),mask=bitmap(w,h)
    let pixels=0,omittedTransparentPixels=0
    for(let i=0;i<w*h;i++){
      const at=i*4
      if(selection.data[at+3]<128)continue
      // Only genuinely empty, unprotected canvas padding may be omitted.
      // A raw-transparent pixel can still be occupied by a sibling layer or
      // covered by a saved guard; silently skipping it obscures bad captures.
      if(!raw.data[at+3]&&!source.others.data[at+3]&&!source.before.data[at+3]&&!source.protection?.data[at+3]){omittedTransparentPixels++;continue}
      validatePixel(source,at)
      mask.data.writeUInt32BE(0xffffffff,at);pixels++
    }
    check(pixels,'Select at least one visible source pixel')
    return {mimeType:'image/png',fileName:'reference-captured-selection.png',data:png(mask).toString('base64'),
      pixels,bounds:bounds(mask),omittedTransparentPixels,sourceFingerprint,maskFingerprint:maskDigest(mask),reviewedVersion:c.row.version}
  },'read')

function plan(c,o) {
  const {store,row}=c,source=target(c,o),{a,layer,raw,w,h,before,sourceFingerprint}=source
  check(o.expectedVersion!==undefined,'Review the selected parts at their current project version')
  check(a.layers.length+o.parts.length<=24,'Multi-part extraction supports at most 24 layers')
  const hasRegions=o.parts.some(p=>p.regionIds)
  check(!hasRegions||o.packetFingerprint,'Review the region packet before grouping region IDs')
  const {top=[],fingerprint:packetFingerprint}=o.packetFingerprint?extractMaterialRegions(c,o):{}
  check(!o.packetFingerprint||packetFingerprint===o.packetFingerprint,'The region packet changed; regenerate it','CONFLICT')
  const names=new Set(a.layers.map(l=>l.name.normalize('NFC').toLowerCase()))
  for(const {name} of o.parts){
    const key=name.normalize('NFC').toLowerCase()
    check(!names.has(key),'Part names must be unique and different from existing layer names')
    names.add(key)
  }

  const remainder={...raw,data:Buffer.from(raw.data)}
  const processed=new Set(),seen=new Uint8Array(w*h)
  const parts=[]
  for(const requested of o.parts){
    const image=bitmap(w,h)
    let pixels=0
    function add(i){
      const at=i*4
      check(!seen[i],'Selected part regions overlap')
      validatePixel(source,at)
      seen[i]=1; pixels++
      raw.data.copy(image.data,at,at,at+4)
      remainder.data.fill(0,at,at+4)
    }
    let identity
    if(requested.regionIds){
      for(const regionId of requested.regionIds){
        check(!processed.has(regionId),'Choose each reviewed region once')
        processed.add(regionId)
        const region=top.find(r=>r.id===regionId)
        check(region,'Choose a region from the reviewed packet')
        for(const i of region.queue)add(i)
      }
      identity={regionIds:requested.regionIds}
    }else{
      check(!requested.sourceFingerprint||requested.sourceFingerprint===sourceFingerprint,'Captured source artwork changed; capture again','CONFLICT')
      const {queue,maskSha256}=parseMask(requested.mask,w,h)
      for(const i of queue)add(i)
      identity={source:'mask',maskSha256}
    }
    check(pixels>0,'Each selected part needs at least one visible pixel')
    parts.push({image,meta:{name:requested.name,...identity,pixels,bounds:bounds(image)}})
  }
  let residualPixels=0
  for(let at=3;at<remainder.data.length;at+=4)if(remainder.data[at])residualPixels++
  check(residualPixels>0,'Leave at least one pixel in the residual source layer')
  const rest=store.render(a,0,undefined,new Map([[layer.id,remainder]]))
  // With selected pixels isolated from all other visible layers and opaque,
  // restoring them on top of the remainder must reproduce the exact composite.
  const proof={...rest,data:Buffer.from(rest.data)}
  for(const {image} of parts)blit(proof,image)
  check(proof.data.equals(before.data),'Separating these parts would alter the original composite')
  const metadata={parts:parts.map(p=>p.meta),residualPixels,selectedPixels:parts.reduce((sum,p)=>sum+p.meta.pixels,0)}
  const hash=createHash('sha256').update(JSON.stringify([a.id,layer.id,row.version,packetFingerprint,sourceFingerprint,a.protectedRegions,metadata]))
    .update(raw.data).update(before.data).update(rest.data).update(remainder.data)
  for(const {image} of parts)hash.update(image.data)
  return {a,layer,parts,before,rest,remainder,metadata,fingerprint:hash.digest('hex')}
}

function contactSheet({before,rest,parts}){
  const items=[{kind:'source',name:'Source',image:before},{kind:'residual',name:'Unassigned remainder',image:rest},
    ...parts.map(({image,meta})=>({kind:'part',name:meta.name,image}))]
  const {w,h}=before,cols=Math.min(3,items.length),gap=4,rows=Math.ceil(items.length/cols)
  const sheet=bitmap(cols*w+(cols-1)*gap,rows*h+(rows-1)*gap)
  const cells=items.map(({kind,name,image},i)=>{
    const x=(i%cols)*(w+gap),y=Math.floor(i/cols)*(h+gap)
    blit(sheet,image,x,y)
    return {kind,name,x,y,width:w,height:h}
  })
  return {image:sheet,layout:{columns:cols,rows,gap,width:sheet.w,height:sheet.h,cells}}
}

register('reference_component.multi_preview',
  'Read-only review of 2–6 explicitly named parts, each a distinct region-ID group or a user-provided binary-alpha PNG mask of exact canvas dimensions. Region groups require packet fingerprint; captured masks may supply sourceFingerprint from capture_selection. Supply current project version. Shows source, unassigned remainder and isolated opaque parts in one contact sheet. Rejects protected, overlapping, translucent or whole-layer selections. No material inference or changes.',
  shape,example,(c,o)=>{
    const reviewed=plan(c,o),sheet=contactSheet(reviewed)
    return {mimeType:'image/png',fileName:'reference-multi-parts.png',data:png(sheet.image).toString('base64'),
      ...reviewed.metadata,layout:sheet.layout,fingerprint:reviewed.fingerprint,reviewedVersion:c.row.version}
  },'read')

register('reference_component.multi_apply',
  'Save a matching reviewed multi-part extraction as one editable duplicate with separately named raster layers and an unassigned residual layer. Source, protection, metadata and exact composite remain unchanged; one Undo. No material attribution.',
  {...shape,fingerprint:stamp},example,(c,o)=>{
    const review=plan(c,o)
    check(review.fingerprint===o.fingerprint,'The multi-part review changed; preview again','CONFLICT')
    const {a,layer,before,remainder,parts,metadata}=review
    const {assetId}=tools.get('asset.duplicate').run(c,{assetId:a.id,name:a.name.slice(0,72)+' · separated parts'})
    const copy=findAsset(c.p,assetId),base=findLayer(copy,layer.id)
    const frame=copy.frames[0]
    const order=frame.layerOrder?orderedLayers(copy.layers,frame.layerOrder).map(l=>l.id):null
    base.pixels=c.store.put(remainder)
    const layers=parts.map(({image,meta})=>c.store.layer(meta.name,image))
    copy.layers.splice(copy.layers.indexOf(base)+1,0,...layers)
    if(order){order.splice(order.indexOf(base.id)+1,0,...layers.map(l=>l.id));frame.layerOrder=order}
    check(c.store.render(copy).data.equals(before.data),'Saving these separated layers would change the original composite')
    return {...result(copy,[base.id,...layers.map(l=>l.id)]),...metadata,
      parts:metadata.parts.map((p,i)=>({...p,layerId:layers[i].id})),residualLayerId:base.id}
  })
