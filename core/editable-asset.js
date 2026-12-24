import { asset, coord, id, int, label, rect, register, result, unit, z } from './registry.js'
import { applyLayerMask, digest, findAsset } from './store.js'
import { orderedLayers } from './layer-placement.js'
import { bitmap, blit, check, png } from './raster.js'
import { zip } from './pack.js'
import { decodeReusableZip, metadataLimit, readPackage, reusableData, zipLimit } from './reusable-asset-import.js'
import { materialMasksSchema,validateMaterialMask } from './material-masks.js'
import { protectedRegionsSchema } from './protected-regions.js'
import { buildingConstructionSchema,validateBuildingConstruction } from './building-constructor-schema.js'
import { modularComponentSchema,normalizeModularComponent } from './modular-component-schema.js'

import {nativeContourSchema} from './native-contour.js'
import {metadataLimits} from './metadata-budget.js'

const format='spriteforge-editable-asset', version=1
const maxLayers=24, maxSide=256, maxBlobs=maxLayers*2+8+8+1, maxRaw=maxSide*maxSide*4*maxBlobs
export const editableArchiveHash=z.string().regex(/^[a-f0-9]{64}$/)
const hash=editableArchiveHash
const supportedLayer=z.strictObject({
  id,name:label,pixels:hash,mask:hash.optional(),x:coord,y:coord,visible:z.boolean(),locked:z.boolean(),
  nativeContour:nativeContourSchema.optional(),opacity:unit,blend:z.enum(['normal','multiply','screen','add']),
})
const origin=z.strictObject({
  assetId:id,projectId:id,source:z.string().max(256),provenance:z.string().max(metadataLimits.provenance),
  references:z.array(id).max(96),
})
const manifestSchema=z.strictObject({
  format:z.literal(format),version:z.literal(version),name:label,width:int(1,maxSide),height:int(1,maxSide),
  layers:z.array(supportedLayer).min(1).max(maxLayers),frame:z.strictObject({
    duration:int(10,60000),tag:z.string().max(96),layerOrder:z.array(id).max(maxLayers).optional(),
  }),
  pivot:z.tuple([unit,unit]),anchor:z.tuple([unit,unit]),description:z.string().max(8192),
  tags:z.array(label).max(96),license:z.string().max(256),origin,
  collision:z.strictObject(rect).nullable().optional(),nineSlice:z.tuple([coord,coord,coord,coord]).optional(),
  selection:hash.optional(),protectedRegions:protectedRegionsSchema.optional(),materialMasks:materialMasksSchema.optional(),modularComponent:modularComponentSchema.optional(),buildingConstruction:buildingConstructionSchema.optional(),
  blobs:z.array(hash).min(1).max(maxBlobs),compositeSha256:hash,
})
const entriesAllowed=new Map([['asset.json',metadataLimit],['pixels.rgba',maxRaw]])
export const editableAssetRawLimit=maxRaw
const noKeys=(obj,allowed)=>Object.keys(obj).every(key=>allowed.includes(key))
const assetExample={assetId:'cottage'}
const zipExample={data:'<base64 ZIP from editable_asset.export>'}
const restoredFrame=(meta)=>({...meta.frame,overrides:{}})

export function summarizeEditableAsset(meta){
  const {format,version,name,width,height,pivot,anchor,origin,compositeSha256}=meta
  return {format,version,name,width,height,pivot,anchor,origin,compositeSha256,layerCount:meta.layers.length,
    protectedRegionCount:meta.protectedRegions?.length??0,...(meta.materialMasks?.length?{materialMaskCount:meta.materialMasks.length}:{}),hasSelection:!!meta.selection,
    ...(meta.modularComponent?{modularComponent:meta.modularComponent}:{}),
    ...(meta.buildingConstruction?{buildingConstruction:meta.buildingConstruction}:{})}
}
function needed(meta){
  return new Set([...meta.layers.flatMap(l=>[l.pixels,l.mask]),meta.selection,
    ...(meta.protectedRegions??[]).map(r=>r.mask),...(meta.materialMasks??[]).map(r=>r.mask)].filter(Boolean))
}
function validateManifest(raw){
  const parsed=manifestSchema.safeParse(raw)
  check(parsed.success,'Invalid or unsupported editable asset manifest')
  const meta=parsed.data
  if(meta.modularComponent)meta.modularComponent=normalizeModularComponent(meta.modularComponent,meta.width,meta.height)
  if(meta.buildingConstruction)meta.buildingConstruction=validateBuildingConstruction(meta.buildingConstruction)
  const ids=new Set(meta.layers.map(l=>l.id)),order=meta.frame.layerOrder??[]
  check(ids.size===meta.layers.length&&new Set(order).size===order.length&&order.every(id=>ids.has(id)),
    'Invalid layer ID or frame order')
  const lookup=needed(meta)
  check(new Set(meta.blobs).size===meta.blobs.length&&lookup.size===meta.blobs.length&&
    meta.blobs.every(key=>lookup.has(key)), 'Archive has an invalid pixel reference')
  return meta
}
function compose(meta,lookup){
  for(const m of meta.materialMasks??[])validateMaterialMask(lookup.get(m.mask))
  const image=bitmap(meta.width,meta.height), get=key=>({w:meta.width,h:meta.height,data:lookup.get(key)})
  for(const l of orderedLayers(meta.layers,meta.frame.layerOrder)){
    if(!l.visible||l.opacity===0)continue
    const raw=get(l.pixels)
    const raster=l.mask?applyLayerMask({...raw,data:Buffer.from(raw.data)},get(l.mask)):raw
    blit(image,raster,l.x,l.y,l.opacity,l.blend)
  }
  check(digest(image.data)===meta.compositeSha256,'Archive composite does not match the exact RGBA pixels')
  return image
}
export function serializeEditableAsset(a,store){
  const f=a.frames[0]
  check(a.frames.length===1&&a.width<=maxSide&&a.height<=maxSide&&a.layers.length<=maxLayers&&
    !a.clips?.length&&!a.rigs?.length&&!a.skeleton&&!a.poseLibrary?.length&&!a.gameSockets?.length&&!a.styleFamily&&
    !a.directionSet&&!a.direction&&!a.sceneStage&&!a.tileset&&!a.grid&&!a.atlasId&&
    !Object.keys(f.overrides??{}).length&&noKeys(f,['duration','tag','overrides','layerOrder'])&&
    a.layers.every(l=>noKeys(l,['id','name','pixels','mask','x','y','visible','locked','opacity','blend','nativeContour'])),
    'Editable archive requires a standalone static raster asset up to 256 px per side and 24 layers; animation, cels, rigs, vector and linked assets are unsupported')
  const meta={
    format,version,name:a.name,width:a.width,height:a.height,layers:a.layers,
    frame:{duration:f.duration,tag:f.tag,layerOrder:f.layerOrder},pivot:a.pivot,anchor:a.anchor,
    description:a.description??'',tags:a.tags??[],license:a.license??'Unspecified',
    origin:a.editableAssetOrigin??{assetId:a.id,projectId:a.projectId,source:a.source??'Drawing',
      provenance:a.provenance??'',references:a.references??[]},
    collision:a.collision,nineSlice:a.nineSlice,selection:a.selection,protectedRegions:a.protectedRegions,materialMasks:a.materialMasks,modularComponent:a.modularComponent,buildingConstruction:a.buildingConstruction,
    compositeSha256:digest(store.render(a).data),
  }
  const validated=validateManifest({...meta,blobs:[...needed(meta)].sort()})
  const pixels=new Map(validated.blobs.map(key=>[key,store.pixels(a,key).data]))
  for(const [key,bytes] of pixels)check(digest(bytes)===key,'Source pixel data does not match its hash')
  compose(validated,pixels)
  return {meta:validated,manifest:Buffer.from(JSON.stringify(validated)),rawPixels:Buffer.concat([...pixels.values()])}
}
export function validateEditableAssetFiles(manifest,packed){
  let raw
  try{raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(manifest))}
  catch{check(false,'Invalid editable asset JSON')}
  const meta=validateManifest(raw), pixels=new Map()
  const stride=meta.width*meta.height*4
  check(packed.length===stride*meta.blobs.length,'Pixel blob length does not match the editable canvas')
  for(const [i,key] of meta.blobs.entries()){
    const blob=packed.subarray(i*stride,(i+1)*stride)
    check(digest(blob)===key,'Archive pixel hash mismatch')
    pixels.set(key,blob)
  }
  const image=compose(meta,pixels)
  return {meta,pixels,image}
}

function readAsset(data){
  const bytes=decodeReusableZip(data)
  const files=readPackage(bytes,()=>entriesAllowed,maxRaw+metadataLimit)
  return {...validateEditableAssetFiles(files['asset.json'],files['pixels.rgba']),fingerprint:digest(bytes)}
}

export function restoreEditableAsset(p,store,{meta,pixels,image}){
  const raster=key=>({w:meta.width,h:meta.height,data:pixels.get(key)})
  for(const key of pixels.keys())check(store.put(raster(key))===key,'Restored pixel hash mismatch')
  const a=store.add(p,meta.name,'Imports',[{name:meta.layers[0].name,image:raster(meta.layers[0].pixels)}],{
    description:meta.description,tags:meta.tags,license:meta.license,source:'Import',provenance:meta.origin.provenance,
    editableAssetOrigin:meta.origin,pivot:meta.pivot,anchor:meta.anchor,layers:meta.layers,frames:[restoredFrame(meta)],
    ...(meta.selection?{selection:meta.selection}:{}),
    ...(meta.protectedRegions?.length?{protectedRegions:meta.protectedRegions}:{}),
    ...(meta.materialMasks?.length?{materialMasks:meta.materialMasks}:{}),
    ...(meta.modularComponent?{modularComponent:meta.modularComponent}:{}),
    ...(meta.buildingConstruction?{buildingConstruction:meta.buildingConstruction}:{}),
    ...(meta.collision?{collision:meta.collision}:{}),...(meta.nineSlice?{nineSlice:meta.nineSlice}:{}),
  })
  check(store.render(a).data.equals(image.data),'Restored native composite does not match the archive')
  return a
}

register('editable_asset.export',
  'Export one static native raster sprite as an editable .sfasset.zip with layers, masks, pivot, provenance and protection; not a whole project or a flattened reusable pack.',
  asset,assetExample,({p,store},o)=>{
    const {meta,manifest,rawPixels}=serializeEditableAsset(findAsset(p,o.assetId),store)
    const bytes=zip({'asset.json':manifest,'pixels.rgba':rawPixels},{mtime:new Date(2000,0,1)})
    check(bytes.length<=zipLimit,'Editable ZIP exceeds 18 MB')
    const name=meta.name.replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'')||'sprite'
    return {assetId:o.assetId,mimeType:'application/zip',data:bytes.toString('base64'),
      fileName:name+'.sfasset.zip',archiveSha256:digest(bytes),metadata:summarizeEditableAsset(meta)}
  },'read')
register('editable_asset.preview',
  'Validate a static editable asset ZIP and return the exact native PNG composite, metadata and archive fingerprint. No project changes.',
  {data:reusableData},zipExample,(_,o)=>{
    const {meta,image,fingerprint}=readAsset(o.data)
    return {mimeType:'image/png',data:png(image).toString('base64'),metadata:summarizeEditableAsset(meta),fingerprint}
  },'read')
register('editable_asset.restore',
  'Restore a reviewed editable sprite as a new draft, never overwriting assets or changing the project palette. Requires preview fingerprint and current project version; one Undo.',
  {data:reusableData,fingerprint:hash},zipExample,({p,store},o)=>{
    check(o.expectedVersion!==undefined,'Preview this editable asset archive before restoring')
    const verified=readAsset(o.data)
    check(verified.fingerprint===o.fingerprint,'The editable asset archive changed; preview again','CONFLICT')
    return {...result(restoreEditableAsset(p,store,verified)),metadata:summarizeEditableAsset(verified.meta)}
  })
