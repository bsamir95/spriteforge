// Native donor repair only. The user specifies geometry and authorizes damage
// pixels; exact surviving registered context gates copying. No generated pixels.
import {createHash} from 'node:crypto'
import {asset,id,int,register,result,tools,z} from './registry.js'
import {bitmap,bounds,check,png} from './raster.js'
import {target as extractionTarget} from './reference-multi-component.js'
import {findAsset,findLayer} from './store.js'
const coord=int(0,255),rect=z.strictObject({x:coord,y:coord,width:int(1,256),height:int(1,256)})
const fields={...asset,layerId:id,donorAssetId:id,donorLayerId:id,sourceRect:rect,
 destination:z.strictObject({x:coord,y:coord}),transform:z.enum(['translate','flipX','flipY']).default('translate')}
const example={assetId:'damaged',layerId:'artwork',donorAssetId:'damaged',donorLayerId:'artwork',
 sourceRect:{x:2,y:4,width:10,height:12},destination:{x:18,y:4}}
const minContext=8,minColors=2,minRatio=.2
const encode=b=>png(b).toString('base64')
const inside=(r,x,y)=>x>=r.x&&y>=r.y&&x<r.x+r.width&&y<r.y+r.height
const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height

function native(c,o){
 const src=extractionTarget(c,o),{a,layer}=src
 check(!a.buildingConstruction&&!a.terrainPath&&!a.modularComponent&&!a.atlasId&&!layer.nativeContour,
  'Use an unlinked native static raster for donor repair')
 return src
}
// Fully isolated opaque or genuinely transparent visible pixels. Even another
// layer with identical color is excluded; visible compositing is not a donor.
function visible(src,i){
 const at=i*4,alpha=src.raw.data[at+3]
 if(!alpha&&!src.before.data[at+3]&&!src.others.data[at+3])return 0
 if(alpha===255&&!src.others.data[at+3]&&src.raw.data.readUInt32BE(at)===src.before.data.readUInt32BE(at))
  return src.raw.data.readUInt32BE(at)
 return null
}
function plan(c,o){
 check(o.expectedVersion!==undefined,'Review the donor repair at the current project version')
 const target=native(c,o),donor=native(c,{assetId:o.donorAssetId,layerId:o.donorLayerId}),
  {a,layer,w,h,raw,before,sourceFingerprint}=target
 check(w===donor.w&&h===donor.h,'Donor and target must use the same native canvas size')
 const references=[...new Set([...(a.references??[]),a.id,donor.a.id])]
 check(references.length<=96,'Repair would exceed the editable-asset reference limit of 96')
 const sourceRect=o.sourceRect,destination={...o.destination,width:sourceRect.width,height:sourceRect.height}
 for(const r of [sourceRect,destination])check(r.x+r.width<=w&&r.y+r.height<=h,'Donor and destination rectangles must entirely fit the native canvas')
 check(a.id!==donor.a.id||!overlap(sourceRect,destination),'Donor and repair rectangles on the same asset must be disjoint')
 check(a.selection,'Select the explicitly missing transparent target pixels first')
 const selection=c.store.pixels(a,a.selection)
 let selectedPixels=0
 for(let i=0;i<w*h;i++){
  const alpha=selection.data[i*4+3]
  check(alpha===0||alpha===255,'Repair requires a binary target selection, without feathered pixels')
  if(!alpha)continue
  check(inside(destination,i%w,Math.floor(i/w)),'The entire damage selection must fit the destination rectangle')
  check(!target.protection?.data[i*4+3],'Selected damage intersects a protected pixel')
  check(visible(target,i)===0,'Selected damage must be fully transparent in the raw target and composite, without overlapping artwork')
  selectedPixels++
 }
 check(selectedPixels>0,'Select at least one missing transparent target pixel')
 const replacement={...raw,data:Buffer.from(raw.data)},changed=bitmap(w,h)
 const counts={selectedPixels,contextPixels:0,opaqueContextMatches:0,transparentContextMatches:0,contextMismatches:0,
  contextColors:0,unresolvedDonorPixels:0,addedPixels:0}
 const contextColors=new Set(),proposals=[]
 const allowed=new Set(c.p.style.palette.map(s=>Number.parseInt(s.slice(1),16)))
 let outsidePalette=0
 for(let y=0;y<sourceRect.height;y++)for(let x=0;x<sourceRect.width;x++){
  const sx=sourceRect.x+(o.transform==='flipX'?sourceRect.width-1-x:x),sy=sourceRect.y+(o.transform==='flipY'?sourceRect.height-1-y:y)
  const i=(destination.y+y)*w+destination.x+x,j=sy*w+sx,at=i*4
  const from=visible(donor,j),to=visible(target,i)
  // Context compares canonical transparent pixels, never hidden RGB.
  // Any partial alpha or layered occlusion is an unsupported donor/context.
  check(from!==null&&to!==null,'Donor or context contains partial alpha, obscured pixels or overlapping visible layers')
  if(selection.data[at+3]){
   if(from===0){counts.unresolvedDonorPixels++;continue}
   if(c.p.style.locked&&!allowed.has(from>>>8))outsidePalette++
   proposals.push([i,from]);continue
  }
  counts.contextPixels++
  if(from!==to){counts.contextMismatches++;continue}
  if(from===0)counts.transparentContextMatches++
  else{counts.opaqueContextMatches++;contextColors.add(from>>>8)}
 }
 counts.contextColors=contextColors.size
 const supportRatio=counts.opaqueContextMatches/(counts.opaqueContextMatches+proposals.length||1)
 const reason=counts.contextMismatches?'context-mismatch':counts.unresolvedDonorPixels?'unresolved-donor':
  counts.opaqueContextMatches<minContext||counts.contextColors<minColors||supportRatio<minRatio?'insufficient-context':
  outsidePalette?'outside-locked-palette':null
 if(!reason)for(const [i,rgba] of proposals){replacement.data.writeUInt32BE(rgba,i*4);changed.data.writeUInt32BE(0xffffffff,i*4);counts.addedPixels++}
 const after=reason?before:c.store.render(a,0,undefined,new Map([[layer.id,replacement]]))
 for(let i=0;i<w*h;i++){
  const at=i*4,changedHere=before.data.readUInt32BE(at)!==after.data.readUInt32BE(at)
  check(changedHere===!!changed.data[at+3],'Repair would change pixels outside explicit transparent damage')
  if(changedHere)check(after.data.readUInt32BE(at)===replacement.data.readUInt32BE(at)&&!before.data[at+3],
   'Repair would alter existing visible artwork')
 }
 const metadata={status:reason?'abstain':'ready',canApply:!reason,...(reason?{reason}:{}),counts,
  supportRatio:Math.round(supportRatio*10000)/10000,sourceRect,destination:o.destination,transform:o.transform,
  sourceFingerprint:donor.sourceFingerprint,targetFingerprint:sourceFingerprint,reviewedVersion:c.row.version,
  ...(outsidePalette?{outsidePalettePixels:outsidePalette}:{}),changedBounds:bounds(changed)}
 const fingerprint=createHash('sha256').update(JSON.stringify(['reference-repair-v1',c.p.id,c.row.version,
  a.id,layer.id,donor.a.id,donor.layer.id,a.selection,metadata,c.p.style.locked,c.p.style.palette]))
  .update(selection.data).update(changed.data).update(after.data).digest('hex')
 return {a,layer,before,after,replacement,changed,metadata,fingerprint,references}
}
register('reference_repair.preview','Review copying a manually aligned native donor rectangle (translate or mirror) only into explicitly selected empty damage pixels. All surviving registered context must match exact visible RGBA; at least 8 opaque matches, 2 colors and 20% support. No resampling, clipping, overwrite, protected edits or inferred geometry. Weak/mismatched evidence abstains. No writes.',
 fields,example,(c,o)=>{
  const r=plan(c,o)
  return {mimeType:'image/png',fileName:'reference-repair-preview.png',data:encode(r.after),before:encode(r.before),changedMask:encode(r.changed),
   ...r.metadata,fingerprint:r.fingerprint}
 },'read')
register('reference_repair.apply','Save only an explicitly approved exact donor repair as one editable duplicate and one Undo. Requires matching preview fingerprint and current version; original target and donor unchanged.',
 {...fields,fingerprint:z.string().regex(/^[a-f0-9]{64}$/),approved:z.literal(true)},{...example,approved:true},(c,o)=>{
  const r=plan(c,o)
  check(r.metadata.canApply,'No safe donor repair to apply')
  check(o.fingerprint===r.fingerprint,'Donor repair changed; preview again','CONFLICT')
  const {assetId}=tools.get('asset.duplicate').run(c,{assetId:r.a.id,name:r.a.name.slice(0,73)+' · repaired'})
  const copy=findAsset(c.p,assetId),layer=findLayer(copy,r.layer.id)
  layer.pixels=c.store.put(r.replacement)
  copy.references=r.references
  check(c.store.render(copy).data.equals(r.after.data),'Saved donor repair differs from the reviewed preview')
  return {...result(copy,[layer.id]),...r.metadata,layerId:layer.id}
 })
