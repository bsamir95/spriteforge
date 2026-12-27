import {createHash} from 'node:crypto'
import {target,validatePixel} from './reference-multi-component.js'
import {seededSegmentation} from './seeded-segmentation.js'
import {bitmap,blit,bounds,check,png} from './raster.js'
import {asset,id,int,label,register,tools,z,rgb} from './registry.js'

const point=z.strictObject({x:int(0,255),y:int(0,255)})
const candidateLimit=128
const stamp=z.string().regex(/^[a-f0-9]{64}$/)
const shape={...asset,layerId:id,parts:z.array(z.strictObject({name:label,seeds:z.array(point).min(1).max(6),allowedColors:z.array(rgb).min(1).max(32).optional()})).min(2).max(6),
 excluded:z.array(point).max(256).default([]),sharedColorPolicy:z.enum(['local','residual']).default('local'),disconnectedReview:z.strictObject({selectedIds:z.array(stamp).max(candidateLimit).optional(),sharedAssignments:z.array(z.strictObject({id:stamp,partIndex:int(0,5)})).max(candidateLimit).optional()}).optional(),includeContactSheet:z.boolean().default(false)}
const example={assetId:'reference',layerId:'artwork',expectedVersion:1,parts:[{name:'Handle',seeds:[{x:4,y:7}]},{name:'Panel',seeds:[{x:12,y:7}]}]}
const colors=['#f15b64','#30d4c4','#e9c34a','#727ffc','#d382f5','#7ad66e']
const encode=im=>png(im).toString('base64')
const hash=v=>createHash('sha256').update(v).digest('hex')
function sheet(source,groups,rest){
 const {before,w,h}=source,items=[{kind:'source',name:'Source',image:before},{kind:'residual',name:'Unassigned remainder',image:rest},
 ...groups.map(g=>({kind:'part',name:g.meta.name,image:g.image}))]
 const columns=Math.min(3,items.length),rows=Math.ceil(items.length/columns),gap=4
 const image=bitmap(columns*w+(columns-1)*gap,rows*h+(rows-1)*gap)
 const cells=items.map(({kind,name,image:im},i)=>{
  const x=(i%columns)*(w+gap),y=Math.floor(i/columns)*(h+gap);blit(image,im,x,y)
  return {kind,name,x,y,width:w,height:h}
 })
 return {contactSheet:encode(image),layout:{columns,rows,gap,width:image.w,height:image.h,cells}}
}
// Strict swatches remove color ambiguity between declared labels, not between
// known and unknown materials. Discover disconnected exact components for
// explicit individual review; their colors alone never assign them.
function reviewDisconnected({o,source,owner,allowedColors,sharedEligible,version}){
 if(o.disconnectedReview===undefined)return null
 check(o.sharedColorPolicy==='residual','Disconnected review requires shared-color residual policy')
 const {w,h,raw,sourceFingerprint}=source,n=w*h
 const requested=o.disconnectedReview.selectedIds??[],selected=new Set(requested)
 const explicitShared=o.disconnectedReview.sharedAssignments,sharedRequested=new Map((explicitShared??[]).map(({id,partIndex})=>[id,partIndex]))
 check(selected.size===requested.length&&sharedRequested.size===(explicitShared??[]).length&&!requested.some(id=>sharedRequested.has(id)),'Review each disconnected component once')
 check(selected.size+sharedRequested.size<=candidateLimit,'Review at most 128 disconnected components')
 const swatchOwners=new Map()
 for(let k=0;k<allowedColors.length;k++)for(const rgb of allowedColors[k]){
  swatchOwners.set(rgb,swatchOwners.has(rgb)?-1:k)
 }
 const label=new Int8Array(n).fill(-1)
 for(let i=0;i<n;i++)if(owner[i]===-1){
  const k=swatchOwners.get(raw.data.readUInt32BE(i*4)>>>8)
  if(k>=0)label[i]=k
 }
 const components=[]
 for(let i=0;i<n;i++)if(label[i]>=0){
  const k=label[i],queue=[i];label[i]=-1
  let minX=i%w,maxX=minX,minY=Math.floor(i/w),maxY=minY
  function add(j){if(label[j]===k){label[j]=-1;queue.push(j)}}
  for(let head=0;head<queue.length;head++){
   const j=queue[head],x=j%w,y=Math.floor(j/w)
   minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)
   if(x>0)add(j-1);if(x+1<w)add(j+1);if(y>0)add(j-w);if(y+1<h)add(j+w)
  }
  components.push({k,queue,anchor:i,bounds:{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1}})
 }
 // Shared swatches have no inferred owner. Offer exact single-RGB residual
 // islands only when requested; explicit user assignment may choose one of
 // the labels which declared that swatch. Never propagate through the island.
 if(explicitShared!==undefined){
  const seen=new Uint8Array(n)
  for(let i=0;i<n;i++)if(sharedEligible[i]&&!seen[i]){
   const rgb=raw.data.readUInt32BE(i*4)>>>8,queue=[i];seen[i]=1
   const partIndices=allowedColors.flatMap((set,k)=>set.has(rgb)?[k]:[])
   let minX=i%w,maxX=minX,minY=Math.floor(i/w),maxY=minY
   function add(j){if(sharedEligible[j]&&!seen[j]&&(raw.data.readUInt32BE(j*4)>>>8)===rgb){seen[j]=1;queue.push(j)}}
   for(let head=0;head<queue.length;head++){
    const j=queue[head],x=j%w,y=Math.floor(j/w)
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)
    if(x>0)add(j-1);if(x+1<w)add(j+1);if(y>0)add(j-w);if(y+1<h)add(j+w)
   }
   components.push({rgb,partIndices,queue,anchor:i,bounds:{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1}})
  }
 }
 // A bounded, deterministic review packet. Unlisted components remain
 // residual (even if a caller forges an otherwise valid-looking SHA).
 components.sort((a,b)=>b.queue.length-a.queue.length||a.anchor-b.anchor)
 const context=hash(JSON.stringify(['disconnected-region-v1',sourceFingerprint,version,o.parts,o.excluded,o.sharedColorPolicy]))
 const candidates=[],known=new Set(),knownShared=new Set();let selectedPixels=0,selectedSharedPixels=0
 for(const {k,rgb,partIndices,queue,anchor,bounds} of components.slice(0,candidateLimit)){
  if(partIndices){
   const componentId=hash(JSON.stringify([context,'shared-rgb-v1',rgb,queue])),chosen=sharedRequested.get(componentId)
   knownShared.add(componentId)
   const accept=sharedRequested.has(componentId)
   if(accept){
    check(partIndices.includes(chosen),'Shared component must be assigned to a part declaring its source color')
    for(const i of queue)owner[i]=chosen
    selectedPixels+=queue.length;selectedSharedPixels+=queue.length
   }
   candidates.push({id:componentId,shared:true,rgb:'#'+rgb.toString(16).padStart(6,'0'),partIndices,pixels:queue.length,bounds,
    anchor:{x:anchor%w,y:Math.floor(anchor/w)},selected:accept,...(accept?{partIndex:chosen,partName:o.parts[chosen].name}:{})})
   continue
  }
  const componentId=hash(JSON.stringify([context,k,queue]))
  const accept=selected.has(componentId);known.add(componentId)
  if(accept){for(const i of queue)owner[i]=k;selectedPixels+=queue.length}
  candidates.push({id:componentId,partIndex:k,partName:o.parts[k].name,pixels:queue.length,bounds,
   anchor:{x:anchor%w,y:Math.floor(anchor/w)},selected:accept})
 }
 check(requested.every(id=>known.has(id)),'Disconnected component review is stale or unknown; discover again','CONFLICT')
 check([...sharedRequested.keys()].every(id=>knownShared.has(id)),'Shared component review is stale or unknown; discover again','CONFLICT')
 return {candidates,totalCandidates:components.length,omittedCandidates:Math.max(0,components.length-candidateLimit),selectedPixels,...(explicitShared!==undefined?{selectedSharedPixels}:{})}
}
function plan(c,o){
 check(o.expectedVersion!==undefined,'Review seeded segmentation at its current project version')
 const source=target(c,o),{a,layer,raw,before,others,protection,w,h,sourceFingerprint}=source
 check(w<=256&&h<=256,'Seeded segmentation supports native canvases up to 256×256')
 const index=({x,y})=>{check(x<w&&y<h,'Seed and exclusion coordinates must be inside the source canvas');return y*w+x}
 const names=new Set(a.layers.map(l=>l.name.normalize('NFC').toLowerCase()))
 for(const {name} of o.parts){const key=name.normalize('NFC').toLowerCase()
  check(!names.has(key),'Part names must be unique and different from existing layer names');names.add(key)}
 const excluded=new Set(o.excluded.map(index))
 check(excluded.size===o.excluded.length,'Duplicate exclusion points')
 const allowedColors=o.parts.map(({allowedColors:list})=>{
  if(!list)return null
  const set=new Set(list.map(s=>Number.parseInt(s.slice(1),16)))
  check(set.size===list.length,'Part allowed colors must be distinct')
  return set
 })
 // Optional high-precision swatch policy: a color explicitly declared for
 // multiple labels cannot identify a unique material. Never let it bridge
 // a geodesic path from a known part into the shared/unknown boundary.
 const strictShared=o.sharedColorPolicy==='residual',sharedColors=new Set()
 if(strictShared){
  check(allowedColors.every(Boolean),'Shared-color residual policy requires explicitly reviewed colors for every part')
  const seen=new Set()
  for(const set of allowedColors)for(const rgb of set){
   if(seen.has(rgb))sharedColors.add(rgb)
   seen.add(rgb)
  }
 }
 const claimed=new Set(),seeds=o.parts.map(({seeds},k)=>seeds.map(p=>{
  const i=index(p);check(!claimed.has(i),'Seed points must be unique across all parts')
  check(!excluded.has(i),'A seed cannot be an excluded point');validatePixel(source,i*4)
  const rgb=raw.data.readUInt32BE(i*4)>>>8
  check(!allowedColors[k]||allowedColors[k].has(rgb),'Seed RGB is outside its part color restriction')
  check(!sharedColors.has(rgb),'Seed RGB is shared between declared parts; choose an unambiguous material swatch')
  claimed.add(i);return i
 }))
 const eligible=new Uint8Array(w*h),sharedEligible=new Uint8Array(w*h)
 const counts={sourcePixels:0,safePixels:0,assignedPixels:0,residualPixels:0,protectedPixels:0,overlapPixels:0,
  partialAlphaPixels:0,nonContributingPixels:0,excludedPixels:0,colorRestrictedPixels:0,unseededPixels:0,ambiguousPixels:0,...(strictShared?{sharedColorPixels:0}:{})}
 for(let i=0;i<w*h;i++){
  const at=i*4,alpha=raw.data[at+3]
  if(!alpha)continue
  counts.sourcePixels++
  if(protection?.data[at+3]){counts.protectedPixels++;continue}
  if(others.data[at+3]){counts.overlapPixels++;continue}
  if(alpha!==255){counts.partialAlphaPixels++;continue}
  if(before.data.readUInt32BE(at)!==raw.data.readUInt32BE(at)||before.data.readUInt32BE(at)===others.data.readUInt32BE(at)){
   counts.nonContributingPixels++;continue
  }
  counts.safePixels++
  if(excluded.has(i)){counts.excludedPixels++;continue}
  if(strictShared&&sharedColors.has(raw.data.readUInt32BE(at)>>>8)){counts.sharedColorPixels++;sharedEligible[i]=1;continue}
  eligible[i]=1
 }
 const owner=seededSegmentation({w,h,data:raw.data,eligible,seeds,allowedColors})
 const disconnectedReview=reviewDisconnected({o,source,owner,allowedColors,sharedEligible,version:c.row.version})
 if(disconnectedReview?.selectedSharedPixels)counts.sharedColorPixels-=disconnectedReview.selectedSharedPixels
 const remainder={...raw,data:Buffer.from(raw.data)}
 const overlay={...before,data:Buffer.from(before.data)}
 const groups=o.parts.map((p,k)=>({mask:bitmap(w,h),image:bitmap(w,h),meta:{...p,pixels:0},
  tint:Buffer.from(colors[k].slice(1),'hex')}))
 for(let i=0;i<owner.length;i++){
  const k=owner[i],at=i*4
  if(k===-4){counts.colorRestrictedPixels++;continue}if(k===-1){counts.unseededPixels++;continue}if(k===-2){counts.ambiguousPixels++;continue}if(k<0)continue
  const group=groups[k];group.mask.data.writeUInt32BE(0xffffffff,at)
  raw.data.copy(group.image.data,at,at,at+4);remainder.data.fill(0,at,at+4);group.meta.pixels++
  counts.assignedPixels++
  for(let ch=0;ch<3;ch++)overlay.data[at+ch]=Math.round((before.data[at+ch]+group.tint[ch]*2)/3)
 }
 for(const g of groups)g.meta.bounds=bounds(g.mask)
 counts.residualPixels=counts.sourcePixels-counts.assignedPixels
 check(counts.safePixels===counts.assignedPixels+counts.excludedPixels+counts.colorRestrictedPixels+counts.unseededPixels+counts.ambiguousPixels+(counts.sharedColorPixels??0),'Seeded segmentation pixel accounting mismatch')
 // Do not offer saving only explicit seeds in a wholly ambiguous flat field.
 const weakParts=groups.filter(g=>g.meta.pixels<=g.meta.seeds.length).map(g=>g.meta.name)
 const reason=counts.assignedPixels===claimed.size&&counts.ambiguousPixels>0?'insufficient-boundary-evidence':
  weakParts.length?'insufficient-part-evidence':counts.residualPixels===0?'no-unassigned-remainder':a.layers.length+groups.length>24?'layer-limit':null
 const args={assetId:o.assetId,layerId:o.layerId,expectedVersion:o.expectedVersion,
  parts:groups.map(g=>({name:g.meta.name,mask:encode(g.mask),sourceFingerprint}))}
 const inner=reason?null:tools.get('reference_component.multi_preview').run(c,args)
 const metadata={status:reason?'abstain':'ready',canApply:!reason,...(reason?{reason}:{}),...(weakParts.length?{weakParts}:{}),parts:groups.map(g=>g.meta),
  counts,...(disconnectedReview?{disconnectedReview}:{}),...(strictShared?{sharedColorPolicy:'residual',sharedColors:[...sharedColors].sort((a,b)=>a-b).map(n=>'#'+n.toString(16).padStart(6,'0'))}:{}),overlayColors:colors.slice(0,groups.length),sourceFingerprint,reviewedVersion:c.row.version}
 const fingerprint=hash(JSON.stringify(['seeded-segmentation-v1',o.parts,o.excluded,metadata,groups.map(g=>hash(g.mask.data)),inner?.fingerprint]))
 return {metadata,fingerprint,args,inner,overlay,groups,remainder,source}
}
register('reference_segmentation.preview','Conservative local segmentation using explicitly named positive seeds and optional excluded pixels and exact per-part RGB swatches. Competing 4-neighbor appearance/spatial distance; shared flat colors, unreliable boundaries, protected/nonopaque/overlapping pixels and disconnected unseeded artwork remain residual. Optional sharedColorPolicy: residual requires reviewed swatches for every part, leaves all multiply-declared RGBs as unassigned and disallows shared-color seeds. Optional disconnectedReview discovers disconnected exclusive-swatch candidates for individual review; selectedIds accept only exact current candidate pixels. Opt-in sharedAssignments: [] discovers unowned exact shared-RGB islands; explicitly assign a candidate ID to one declaring partIndex. No auto-ownership, semantic recognition or writes.',shape,example,(c,o)=>{
 const p=plan(c,o)
 const contact=o.includeContactSheet?(p.inner?{contactSheet:p.inner.data,layout:p.inner.layout}:
 sheet(p.source,p.groups,c.store.render(p.source.a,0,undefined,new Map([[p.source.layer.id,p.remainder]])))):{}
 return {mimeType:'image/png',fileName:'reference-segmentation.png',data:encode(p.overlay),...contact,...p.metadata,fingerprint:p.fingerprint}
},'read')
register('reference_segmentation.apply','After explicit review, save the exact accepted seeded masks as separate editable layers on a duplicate, preserving original composite and residual. One Undo. Requires current version, matching fingerprint, the same reviewed shared-color policy, any selected disconnected candidate IDs and approved:true. No external provider.',{...shape,fingerprint:z.string().regex(/^[a-f0-9]{64}$/),approved:z.literal(true)},{...example,approved:true},(c,o)=>{
 const p=plan(c,o)
 check(p.metadata.canApply,'No safe seeded segmentation to apply')
 check(p.fingerprint===o.fingerprint,'Seeded segmentation changed; preview again','CONFLICT')
 const saved=tools.get('reference_component.multi_apply').run(c,{...p.args,fingerprint:p.inner.fingerprint})
 return {...saved,...p.metadata,parts:p.metadata.parts.map((g,i)=>({...g,layerId:saved.parts[i].layerId}))}
})
