import { createHash } from 'node:crypto'
import { extract as extractMaterialRegions } from './material-regions.js'
import { target as extractionTarget, validatePixel } from './reference-multi-component.js'
import { assertDistinctReferenceMasks, refineReferenceContours } from './reference-contour-refine.js'
import { bitmap, blit, check, decode, inPolygon, png, region, resize, set } from './raster.js'
import { asset, id, int, label, register, tools, z } from './registry.js'

// These are client-supplied hints only, never learned material assignments.
const allowedMaterials=['wood','stone','metal','glass','water','fabric','foliage','leather','ceramic','roof-tile','paper','liquid','unknown']
const stamp=z.string().regex(/^[a-f0-9]{64}$/)
const mode=z.enum(['auto','connected','color-family']).default('color-family')
const packetShape={...asset,layerId:id,mode}
const edge=int(0,256),op=z.enum(['add','subtract'])
const geometry=z.discriminatedUnion('shape',[
 z.strictObject({shape:z.literal('rect'),op,x:edge,y:edge,width:int(1,256),height:int(1,256)}),
 z.strictObject({shape:z.literal('polygon'),op,points:z.array(z.tuple([edge,edge])).min(3).max(32)})
])
const part=z.strictObject({name:label,materialHint:z.enum(allowedMaterials).default('unknown'),
 regionIds:z.array(id).min(1).max(16).optional(),geometry:z.array(geometry).min(1).max(16).optional()})
const reviewShape={...packetShape,packetFingerprint:stamp,omitProtected:z.boolean().default(false),refineContours:z.boolean().default(false),parts:z.array(part).min(2).max(6)}
const example={assetId:'reference',layerId:'artwork',mode:'color-family'}
const reviewExample={...example,packetFingerprint:'0'.repeat(64),parts:[
 {name:'Canopy',materialHint:'fabric',geometry:[{op:'add',shape:'rect',x:0,y:0,width:30,height:12}]},
 {name:'Rims',materialHint:'unknown',regionIds:['region-31','region-56']}]}
const digest=value=>createHash('sha256').update(value).digest('hex')
const encode=image=>png(image).toString('base64')

function evidence(c,o){
 const source=extractionTarget(c,o)
 const extracted=extractMaterialRegions(c,{...o,useExamples:false})
 const packetFingerprint=digest(JSON.stringify(['reference-vision-v1',source.sourceFingerprint,extracted.fingerprint,c.row.version,o.mode]))
 return {source,extracted,packetFingerprint}
}
const glyphs=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001',
 '111100111001111','111100111101111','111001001001001','111101111101111','111101111001111']
function digits(image,n,x,y){
 for(const [i,char] of String(n).split('').entries()){
  const g=glyphs[Number(char)]
  for(let j=0;j<15;j++)if(g[j]==='1')set(image,x+i*4+j%3,y+Math.floor(j/3),[245,243,233,255])
 }
}
function gridSheet(c,o,{source,extracted}){
 const {before,w,h,raw,others,protection}=source,max=Math.max(w,h),scale=Math.max(1,Math.min(4,Math.floor(384/max)))
 const step=max<=64?8:max<=128?16:32
 const sw=w*scale,sh=h*scale,margin=18,gap=6
 const grid=bitmap(sw+margin,sh+margin)
 for(let y=0;y<grid.h;y++)for(let x=0;x<grid.w;x++)if(x<margin||y<margin)set(grid,x,y,[35,39,49,255])
 blit(grid,resize(before,sw,sh),margin,margin)
 for(let x=0;x<w;x+=step){
  digits(grid,x,margin+x*scale,5)
  for(let y=0;y<sh;y++)set(grid,margin+x*scale,margin+y,[54,62,73,255])
 }
 for(let y=0;y<h;y+=step){
  digits(grid,y,3,margin+y*scale)
  for(let x=0;x<sw;x++)set(grid,margin+x,margin+y*scale,[54,62,73,255])
 }
 let unsafePixels=0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const at=(y*w+x)*4
  const unsafe=!!protection?.data[at+3]||!!others.data[at+3]||(raw.data[at+3]>0&&
    (raw.data[at+3]!==255||before.data.readUInt32BE(at)!==raw.data.readUInt32BE(at)))
  if(unsafe){unsafePixels++;set(grid,margin+x*scale+Math.floor(scale/2),margin+y*scale+Math.floor(scale/2),[242,85,166,255])}
 }
 const numbered=tools.get('material_regions.analysis_packet').run(c,{...o,useExamples:false})
 check(numbered.fingerprint===extracted.fingerprint,'Region evidence changed unexpectedly')
 const regionImage=decode(Buffer.from(numbered.data,'base64'),2048)
 const topHeight=Math.max(sh,grid.h),sheet=bitmap(Math.max(sw+gap+grid.w,regionImage.w),topHeight+gap+regionImage.h)
 blit(sheet,resize(before,sw,sh),0,0);blit(sheet,grid,sw+gap,0);blit(sheet,regionImage,0,topHeight+gap)
 const layout={width:sheet.w,height:sheet.h,source:{x:0,y:0,width:sw,height:sh,scale},
  grid:{x:sw+gap,y:0,width:grid.w,height:grid.h,originX:sw+gap+margin,originY:margin,scale,step},
  regions:{x:0,y:topHeight+gap,width:regionImage.w,height:regionImage.h}}
 return {sheet,layout,unsafePixels}
}
register('reference_vision.packet',
 'Local read-only evidence for a vision-capable client: source, native pixel coordinate grid, protected/unsafe pixels in magenta, and numbered region overlays in one PNG. No provider call, no artwork edits, no automatic semantic inference. Use the packet fingerprint/version for a structured review.',
 packetShape,example,(c,o)=>{
  const e=evidence(c,o),{source,extracted,packetFingerprint}=e,{sheet,layout,unsafePixels}=gridSheet(c,o,e)
  return {mimeType:'image/png',fileName:'reference-vision-packet.png',data:encode(sheet),packetFingerprint,
   sourceFingerprint:source.sourceFingerprint,reviewedVersion:c.row.version,width:source.w,height:source.h,
   regions:extracted.top.map(({id,pixels,bounds,queue},i)=>({number:i+1,id,pixels,bounds,protectedPixels:queue.reduce((n,index)=>n+(source.protection?.data[index*4+3]?1:0),0)})),allowedMaterials,layout,unsafePixels,
   regionOmittedPixels:extracted.omittedPixels,guardMeaning:'Magenta marks protected, overlapping, partial-alpha or obscured source pixels. Never include these.',
   coordinateMeaning:'Native pixel edges, top-left origin; rectangle width/height are half-open, polygon fill tests pixel centers.'}
 },'read')

const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function onSegment(a,b,p){
 return cross(a,b,p)===0&&p[0]>=Math.min(a[0],b[0])&&p[0]<=Math.max(a[0],b[0])&&p[1]>=Math.min(a[1],b[1])&&p[1]<=Math.max(a[1],b[1])
}
function intersects(a,b,c,d){
 const x=cross(a,b,c),y=cross(a,b,d),u=cross(c,d,a),v=cross(c,d,b)
 return (Math.sign(x)*Math.sign(y)<0&&Math.sign(u)*Math.sign(v)<0)||
  (!x&&onSegment(a,b,c))||(!y&&onSegment(a,b,d))||(!u&&onSegment(c,d,a))||(!v&&onSegment(c,d,b))
}
function polygonBounds(points,w,h){
 check(points.every(([x,y])=>x<=w&&y<=h),'Proposal polygon leaves the native canvas')
 check(new Set(points.map(p=>p.join(','))).size===points.length,'Proposal polygon has duplicate vertices')
 let area=0
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];area+=a[0]*b[1]-a[1]*b[0]
  for(let j=i+2;j<points.length;j++){
   if(i===0&&j===points.length-1)continue
   check(!intersects(a,b,points[j],points[(j+1)%points.length]),'Proposal polygon self-intersects')
  }
 }
 check(area!==0,'Proposal polygon needs positive area')
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
}
function review(c,o){
 check(o.expectedVersion!==undefined,'Review against the packet project version')
 const e=evidence(c,o),{source,extracted,packetFingerprint}=e
 check(o.packetFingerprint===packetFingerprint,'The vision packet changed; generate a new packet','CONFLICT')
 const {w,h,raw,others,protection,before,sourceFingerprint}=source
 let work=0,omittedTransparentPixels=0,omittedProtectedPixels=0
 const protectedOmissions=new Set(),masks=[],notes=[],excluded=new Uint8Array(w*h)
 for(const proposal of o.parts){
  const selected=new Uint8Array(w*h)
  check(proposal.regionIds?.length||proposal.geometry?.some(g=>g.op==='add'),'Each part requires a region or an add geometry operation')
  const ids=proposal.regionIds??[]
  check(new Set(ids).size===ids.length,'A proposed part repeats region IDs')
  for(const rid of ids){
   const region=extracted.top.find(r=>r.id===rid)
   check(region,'Unknown region ID in this packet')
   for(const i of region.queue)selected[i]=1
  }
  for(const g of proposal.geometry??[]){
   let x0,y0,x1,y1
   if(g.shape==='rect'){
    x0=g.x;y0=g.y;x1=x0+g.width;y1=y0+g.height
    check(x1<=w&&y1<=h,'Proposal rectangle leaves the native canvas')
   }else [x0,y0,x1,y1]=polygonBounds(g.points,w,h)
   work+=(x1-x0)*(y1-y0)*(g.shape==='polygon'?g.points.length:1)
   check(work<=25_000_000,'Proposal geometry exceeds local work limit; simplify it')
   const value=g.op==='add'?1:0
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)
    if(g.shape==='rect'||inPolygon(g.points,x+.5,y+.5)){
     const index=y*w+x
     selected[index]=value
     // Explicit later additions may restore a manually subtracted pixel, but
     // the optional automatic expansion must never restore it on its own.
     if(!value)excluded[index]=1
    }
  }
  const mask=bitmap(w,h)
  let clipped=0,protectedClipped=0
  for(let i=0;i<selected.length;i++)if(selected[i]){
   const at=i*4
   // Explicit opt-in subtracts saved protection only. Never use protection
   // as a way to excuse hidden, overlapping, or partial-alpha artwork.
   if(o.omitProtected&&protection?.data[at+3]){
    check(!others.data[at+3],'A selected region overlaps another visible layer')
    check(raw.data[at+3]===0||(raw.data[at+3]===255&&before.data.readUInt32BE(at)===raw.data.readUInt32BE(at)&&before.data.readUInt32BE(at)!==others.data.readUInt32BE(at)),
      'A selected protected region contains translucent, obscured or non-contributing pixels')
    protectedClipped++;protectedOmissions.add(i);continue
   }
   // Only genuine empty canvas padding may be dropped, never hidden or
   // guarded artwork. The exact number is exposed before apply.
   if(!raw.data[at+3]&&!others.data[at+3]&&!before.data[at+3]&&!protection?.data[at+3]){clipped++;continue}
   validatePixel(source,at)
   mask.data.writeUInt32BE(0xffffffff,at)
  }
  omittedTransparentPixels+=clipped;omittedProtectedPixels+=protectedClipped
  masks.push({name:proposal.name,image:mask})
  notes.push({materialHint:proposal.materialHint,omittedTransparentPixels:clipped,omittedProtectedPixels:protectedClipped})
 }
 assertDistinctReferenceMasks(masks,w,h)
 const refinement=o.refineContours?refineReferenceContours(source,masks,excluded):null
 const args={assetId:o.assetId,layerId:o.layerId,mode:o.mode,useExamples:false,expectedVersion:o.expectedVersion,
  parts:masks.map(({name,image})=>({name,mask:encode(image),sourceFingerprint}))}
 const inner=tools.get('reference_component.multi_preview').run(c,args)
 const fingerprint=digest(JSON.stringify(['reference-vision-review-v1',packetFingerprint,o.parts,o.omitProtected,inner.fingerprint,notes,...(refinement?[refinement]:[])]))
 return {source,extracted,args,inner,notes,omittedTransparentPixels,omittedProtectedPixels,uniqueOmittedProtectedPixels:protectedOmissions.size,refinement,sourceFingerprint,packetFingerprint,fingerprint}
}
register('reference_vision.review',
 'Locally validate 2–6 client-proposed named parts against the reviewed packet. Use region IDs and/or ordered native rect/polygon add/subtract operations (including holes). True empty padding is clipped and counted. An explicit omitProtected:true subtracts known saved protection only, with exact counts and unchanged remainder; other unsafe artwork or overlap still rejects the proposal. Optional refineContours:true adds only locally supported, uncontested native boundary pixels from the original mask; explicit subtractions and unsafe pixels are barriers. Material hints are unverified and never stored. Read-only contact sheet; no external provider.',
 reviewShape,reviewExample,(c,o)=>{
  const {inner,notes,omittedTransparentPixels,omittedProtectedPixels,uniqueOmittedProtectedPixels,refinement,sourceFingerprint,packetFingerprint,fingerprint}=review(c,o)
  return {...inner,parts:inner.parts.map((p,i)=>({...p,...notes[i],...(refinement?{contourAddedPixels:refinement.parts[i].addedPixels}:{})})),...(refinement?{refinement}:{}),omittedTransparentPixels,omittedProtectedPixels,uniqueOmittedProtectedPixels,omitProtected:o.omitProtected,sourceFingerprint,packetFingerprint,fingerprint}
 },'read')
// A correction packet is an observation about the exact accepted review,
// never a second independent proposal or semantic classification.
const correctionLegend={
 guarded:'#f255a6',overlappingLayer:'#ffae47',uncertain:'#a98bff',
 unassignedSafe:'#5de4d3',selectedMask:'#ffffff'
}
const correctionPrompt='Perform ONE bounded second-pass geometry correction of the reviewed parts. Use the native source, unassigned remainder, coordinate grid, and per-part masks. Do not invent missing pixels or infer material certainty. Magenta is saved protection; amber is another visible layer; violet is partial-alpha or otherwise non-contributing source; never add these pixels. Cyan marks safe unassigned source pixels, not an automatic instruction to select them. Keep uncertain or unrelated pixels unassigned. Preserve the complete 2–6 named part list and use only existing region IDs or ordered native rect/polygon add/subtract geometry. Rectangle edges are half-open and polygons test pixel centers. Keep each part distinct, in bounds and nonempty; leave residual source pixels. Return exactly one JSON object { "packetFingerprint": "<same packetFingerprint>", "reviewFingerprint": "<same reviewFingerprint>", "parts": [<complete revised proposal>] } without prose or markdown. Do not apply or approve anything; the caller must locally review the revised parts again.'
function correctionPacket(c,o){
 const r=review(c,o)
 check(r.fingerprint===o.fingerprint,'The proposed vision review changed; review again','CONFLICT')
 const {source,inner,args,notes}=r,{w,h,raw,before,others,protection}=source
 const reviewImage=decode(Buffer.from(inner.data,'base64'),2048)
 const res=inner.layout.cells.find(cell=>cell.kind==='residual')
 const residual=region(reviewImage,res.x,res.y,res.width,res.height)
 const masks=args.parts.map(p=>decode(Buffer.from(p.mask,'base64'),256))
 const taken=new Uint8Array(w*h),guarded=new Uint8Array(w*h)
 const diagnosis={guardedPixels:0,otherLayerPixels:0,overlappingLayerPixels:0,uncertainPixels:0,unsafePixels:0,unassignedSafePixels:0,
  unassignedUnsafeSourcePixels:0,visibleResidualPixels:0,overlapBetweenPartsPixels:0,selectedPixels:inner.selectedPixels,
  residualPixels:inner.residualPixels,omittedProtectedPixels:r.omittedProtectedPixels,omittedTransparentPixels:r.omittedTransparentPixels}
 for(const mask of masks)for(let j=0;j<taken.length;j++)if(mask.data[j*4+3]){
  if(taken[j])diagnosis.overlapBetweenPartsPixels++
  taken[j]=1
 }
 const max=Math.max(w,h),scale=Math.max(1,Math.min(4,Math.floor(384/max))),step=max<=64?8:max<=128?16:32
 const sw=w*scale,sh=h*scale,margin=18,gap=6
 const grid=bitmap(sw+margin,sh+margin)
 for(let y=0;y<grid.h;y++)for(let x=0;x<grid.w;x++)if(x<margin||y<margin)set(grid,x,y,[35,39,49,255])
 blit(grid,resize(before,sw,sh),margin,margin)
 for(let x=0;x<w;x+=step){
  digits(grid,x,margin+x*scale,5)
  for(let y=0;y<sh;y++)set(grid,margin+x*scale,margin+y,[54,62,73,255])
 }
 for(let y=0;y<h;y+=step){
  digits(grid,y,3,margin+y*scale)
  for(let x=0;x<sw;x++)set(grid,margin+x,margin+y*scale,[54,62,73,255])
 }
 for(let i=0;i<w*h;i++){
  const at=i*4,hasGuard=!!protection?.data[at+3],overlap=!!others.data[at+3],hasSource=!!raw.data[at+3]
  const uncertain=hasSource&&(raw.data[at+3]!==255||before.data.readUInt32BE(at)!==raw.data.readUInt32BE(at)||before.data.readUInt32BE(at)===others.data.readUInt32BE(at))
  if(hasGuard)diagnosis.guardedPixels++
  if(overlap){diagnosis.otherLayerPixels++;if(hasSource)diagnosis.overlappingLayerPixels++}
  if(uncertain)diagnosis.uncertainPixels++
  if(residual.data[at+3])diagnosis.visibleResidualPixels++
  const unsafe=hasGuard||overlap||uncertain
  if(unsafe)diagnosis.unsafePixels++
  if(!taken[i]&&hasSource&&unsafe)diagnosis.unassignedUnsafeSourcePixels++
  const safeRemainder=!taken[i]&&hasSource&&!unsafe
  if(safeRemainder)diagnosis.unassignedSafePixels++
  guarded[i]=hasGuard?1:overlap?2:uncertain?3:safeRemainder?4:0
  // Every native position is represented (1:1 at scale=1); larger grids
  // mark each pixel centre to retain some original context.
  const ink=[[0,0,0,0],[242,85,166,255],[255,174,71,255],[169,139,255,255],[93,228,211,255]][guarded[i]]
  if(guarded[i])set(grid,margin+(i%w)*scale+Math.floor(scale/2),margin+Math.floor(i/w)*scale+Math.floor(scale/2),ink)
 }
 // Source, remainder, and all masks are native PNG subimages. The sole
 // diagnostic grid has coordinate labels; the layout includes every origin.
 const items=[{kind:'source',name:'Native source',image:before},{kind:'residual',name:'Unassigned remainder',image:residual},
  {kind:'grid',name:'Native coordinate diagnostics',image:grid,scale,step},
  ...masks.map((image,i)=>({kind:'mask',name:args.parts[i].name,image}))]
 const columns=3,rows=Math.ceil((items.length-1)/columns),nativeWidth=columns*w+(columns-1)*gap
 const sheet=bitmap(nativeWidth+gap+grid.w,Math.max(rows*h+(rows-1)*gap,grid.h))
 let nativeIndex=0
 const cells=items.map(({kind,name,image,scale=1,step})=>{
  const isGrid=kind==='grid',idx=isGrid?-1:nativeIndex++
  const x=isGrid?nativeWidth+gap:(idx%columns)*(w+gap),y=isGrid?0:Math.floor(idx/columns)*(h+gap)
  blit(sheet,image,x,y)
  return {kind,name,x,y,width:image.w,height:image.h,originX:x+(isGrid?margin:0),originY:y+(isGrid?margin:0),scale,...(step?{step}:{})}
 })
 return {mimeType:'image/png',fileName:'reference-vision-correction-packet.png',data:encode(sheet),
  width:w,height:h,layout:{width:sheet.w,height:sheet.h,columns,rows,gap,cells},
  reviewFingerprint:r.fingerprint,fingerprint:r.fingerprint,packetFingerprint:r.packetFingerprint,sourceFingerprint:r.sourceFingerprint,
  reviewedVersion:c.row.version,parts:inner.parts.map((p,i)=>({...p,...notes[i],...(r.refinement?{contourAddedPixels:r.refinement.parts[i].addedPixels}:{})})),
  proposal:o.parts,regions:r.extracted.top.map(({id,pixels,bounds})=>({id,pixels,bounds})),omitProtected:o.omitProtected,refineContours:o.refineContours,diagnosis,legend:correctionLegend,
  ...(r.refinement?{refinement:r.refinement}:{}),allowedMaterials,
  coordinateMeaning:'Native pixel edges, top-left origin. Source, residual and masks are 1:1; the grid is nearest-neighbor with labeled coordinates. Diagnostic classes may overlap; colors prioritize guard, overlap, uncertainty, then safe unassigned source. A safe residual pixel is not a semantic assignment.',
  prompt:correctionPrompt}
}
register('reference_vision.correction_packet',
 'Read-only evidence for one bounded second-pass correction of an exact, current review. Supply the same review args and fingerprint. Returns native source and residual, per-part binary masks, coordinate diagnostic grid, guard/overlap/uncertain counts and a provider-neutral prompt. No external call, semantic decisions, approval or project writes.',
 {...reviewShape,fingerprint:stamp},{...reviewExample,fingerprint:'0'.repeat(64)},correctionPacket,'read')
register('reference_vision.apply',
 'Only after explicit user approval, save the exact validated vision review as one editable duplicate with one Undo. Requires current packet/review fingerprint, version and approved:true. No material hint is written to the project.',
 {...reviewShape,fingerprint:stamp,approved:z.literal(true)}, {...reviewExample,approved:true},(c,o)=>{
  const r=review(c,o)
  check(r.fingerprint===o.fingerprint,'The proposed vision review changed; review again','CONFLICT')
  const saved=tools.get('reference_component.multi_apply').run(c,{...r.args,fingerprint:r.inner.fingerprint})
  return {...saved,parts:saved.parts.map((p,i)=>({...p,omittedProtectedPixels:r.notes[i].omittedProtectedPixels,omittedTransparentPixels:r.notes[i].omittedTransparentPixels,...(r.refinement?{contourAddedPixels:r.refinement.parts[i].addedPixels}:{})})),...(r.refinement?{refinement:r.refinement}:{}),
    omitProtected:o.omitProtected,omittedProtectedPixels:r.omittedProtectedPixels,uniqueOmittedProtectedPixels:r.uniqueOmittedProtectedPixels,omittedTransparentPixels:r.omittedTransparentPixels}
 })
