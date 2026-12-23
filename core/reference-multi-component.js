import { createHash } from 'node:crypto'
import { extract as extractMaterialRegions } from './material-regions.js'
import { materialRasterTarget } from './material-samples.js'
import { protectedRasterMask } from './protected-regions.js'
import { orderedLayers } from './layer-placement.js'
import { bitmap, blit, bounds, check, png } from './raster.js'
import { asset, id, label, register, result, tools, z } from './registry.js'
import { findAsset, findLayer } from './store.js'

const stamp=z.string().regex(/^[a-f0-9]{64}$/)
const part=z.strictObject({name:label,regionIds:z.array(id).min(1).max(16)})
const shape={...asset,layerId:id,mode:z.enum(['auto','connected','color-family']).default('auto'),
  useExamples:z.boolean().default(false),packetFingerprint:stamp,parts:z.array(part).min(2).max(6)}
const example={assetId:'reference',layerId:'artwork',mode:'color-family',packetFingerprint:'0'.repeat(64),
  parts:[{name:'Handle',regionIds:['region-31']},{name:'Panel',regionIds:['region-52','region-103']}]}

function plan(c,o) {
  const {p,store,row}=c,{a,layer}=materialRasterTarget(p,o)
  check(o.expectedVersion!==undefined,'Review the region packet at its project version')
  check(layer.opacity===1&&layer.blend==='normal','Multi-part extraction requires a normal-blend layer at 100% opacity')
  check(a.layers.length+o.parts.length<=24,'Multi-part extraction supports at most 24 layers')
  const {top,fingerprint:packetFingerprint,composite:before}=extractMaterialRegions(c,o)
  check(packetFingerprint===o.packetFingerprint,'The region packet changed; regenerate it','CONFLICT')
  const names=new Set(a.layers.map(l=>l.name.normalize('NFC').toLowerCase()))
  for(const {name} of o.parts){
    const key=name.normalize('NFC').toLowerCase()
    check(!names.has(key),'Part names must be unique and different from existing layer names')
    names.add(key)
  }

  const raw=store.pixels(a,layer.pixels),{w,h}=raw
  const remainder={...raw,data:Buffer.from(raw.data)}
  const others=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
  const protection=protectedRasterMask(store,a), processed=new Set(),seen=new Uint8Array(w*h)
  const parts=[]
  for(const requested of o.parts){
    const image=bitmap(w,h)
    let pixels=0
    for(const regionId of requested.regionIds){
      check(!processed.has(regionId),'Choose each reviewed region once')
      processed.add(regionId)
      const region=top.find(r=>r.id===regionId)
      check(region,'Choose a region from the reviewed packet')
      for(const i of region.queue){
        const at=i*4
        check(!seen[i],'Selected part regions overlap')
        check(!protection?.data[at+3],'A selected region intersects saved protection; choose a different region')
        check(!others.data[at+3],'A selected region overlaps another visible layer')
        check(raw.data[at+3]===255&&before.data.readUInt32BE(at)===raw.data.readUInt32BE(at),
          'A selected region contains translucent or obscured pixels')
        seen[i]=1; pixels++
        raw.data.copy(image.data,at,at,at+4)
        remainder.data.fill(0,at,at+4)
      }
    }
    check(pixels>0,'Each selected part needs at least one visible pixel')
    parts.push({image,meta:{name:requested.name,regionIds:requested.regionIds,pixels,bounds:bounds(image)}})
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
  const hash=createHash('sha256').update(JSON.stringify([a.id,layer.id,row.version,packetFingerprint,o.parts,a.protectedRegions,metadata]))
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
  'Read-only review of 2–6 explicitly named groups of distinct region IDs from material_regions preview/analysis. Supply the packet fingerprint and project version. Shows source, unassigned remainder and isolated opaque parts in one contact sheet. Rejects protected, overlapping, translucent or whole-layer selections. No material inference or changes.',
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
