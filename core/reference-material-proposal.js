import {createHash} from 'node:crypto'
import {sampleCandidates,sameMaterialOrigin,materialAppearanceNames,materialAppearanceFeatures,matchMaterialAppearance} from './material-samples.js'
import {target as extractionTarget} from './reference-multi-component.js'
import {groupMaterialPixels} from './material-local-groups.js'
import {bitmap,blit,bounds,check,png} from './raster.js'
import {asset,id,register,rgb,tools,z} from './registry.js'

// Prototype appearance grouping is intentionally distinct from semantic part
// segmentation. Labels come only from reviewed v2 sample records.
const supportedMaterials=materialAppearanceNames
const stamp=z.string().regex(/^[a-f0-9]{64}$/)
const method=z.enum(['appearance-v2','local-prototypes','reviewed-swatches']).default('appearance-v2')
const swatchRow=z.strictObject({material:z.enum(supportedMaterials),colors:z.array(rgb).min(1).max(64)})
const shape={...asset,layerId:id,method,materials:z.array(z.enum(supportedMaterials)).min(2).max(6),swatches:z.array(swatchRow).min(2).max(18).optional().describe('Exact source swatches explicitly reviewed by the author; include shared colors in every plausible material. Only reviewed-swatches mode.')}
const sampleShape={...asset,layerId:id}
const example={assetId:'reference',layerId:'artwork',materials:['wood','glass']}
const encode=image=>png(image).toString('base64')
const hash=value=>createHash('sha256').update(value).digest('hex')
const budget=512, minPixels=8
const steps=[[-1,0],[1,0],[0,-1],[0,1]]
function neighbors(i,w,h,visit){
 const x=i%w,y=Math.floor(i/w)
 for(const [dx,dy] of steps){const u=x+dx,v=y+dy;if(u>=0&&u<w&&v>=0&&v<h)visit(v*w+u)}
}
function sampleRows(c,source){
 return sampleCandidates(c.p,source.a,source.layer).filter(r=>r.reviewedSource==='user-confirmed'&&r.appearance?.version===2)
}
// Require distinct asset origin, layer pixel hash AND normalized crop hash.
// A pair is the classifier's minimum threshold, so verify it exactly. The
// displayed larger count is conservative (a witnessed disjoint subset).
function independentCount(rows){
 const chosen=[],pixels=new Set(),contents=new Set()
 for(const r of rows){
  if(chosen.some(e=>sameMaterialOrigin(e,r))||pixels.has(r.sourcePixels)||contents.has(r.appearance.contentHash))continue
  chosen.push(r);pixels.add(r.sourcePixels);contents.add(r.appearance.contentHash)
 }
 const pair=rows.some(a=>rows.some(b=>!sameMaterialOrigin(a,b)&&a.sourcePixels!==b.sourcePixels&&
  a.appearance.contentHash!==b.appearance.contentHash))
 return Math.max(chosen.length,pair?2:0)
}
function prototypeRows(rows){
 return rows.flatMap(r=>(r.appearanceAdjacencyPrototypes??[]).map(appearance=>({...r,appearance})))
  .filter(r=>r.appearance?.version===2&&r.appearance.contentHash)
}
function eligibility(rows,version,mode='appearance-v2'){
 const evidence=mode==='local-prototypes'?prototypeRows(rows):rows
 const uniqueRecords=rs=>new Set(rs.map(r=>r.assetId+'/'+r.id)).size
 const materials=supportedMaterials.map(material=>{
  const r=evidence.filter(x=>x.material===material),independentOrigins=independentCount(r)
  return {material,examples:uniqueRecords(r),independentOrigins,distinctOrigins:new Set(r.map(x=>x.origin)).size,
   distinctContentHashes:new Set(r.map(x=>x.appearance.contentHash)).size,eligible:independentOrigins>=2,
   ...(mode==='local-prototypes'?{prototypes:r.length}:{})}
 })
 return {method:mode,supportedMaterials,materials,eligibleExamples:uniqueRecords(evidence),negativeExamples:uniqueRecords(evidence.filter(r=>r.material==='other')),
  eligibleMaterials:materials.filter(m=>m.eligible).map(m=>m.material),reviewedVersion:version,
  ...(mode==='local-prototypes'?{eligiblePrototypes:evidence.length}:{})}
}
function allEligibility(rows,version,mode='appearance-v2'){
 const support=eligibility(rows,version,mode)
 return {...support,prototypeEligibility:eligibility(rows,version,'local-prototypes')}
}

register('reference_material.eligibility',
 'Read-only counts of eligible v2 appearance examples from independent other origins and unique pixel sources. No semantic detection or legacy fallback.',
 sampleShape,{assetId:example.assetId,layerId:example.layerId},(c,o)=>allEligibility(sampleRows(c,extractionTarget(c,o)),c.row.version),'read')

function safeSource(source){
 const {w,h,raw,before,others,protection}=source
 const safe=new Uint8Array(w*h)
 const counts={sourcePixels:0,safePixels:0,protectedPixels:0,unsafePixels:0}
 for(let i=0;i<safe.length;i++){
  const at=i*4,alpha=raw.data[at+3]
  if(!alpha)continue
  counts.sourcePixels++
  if(protection?.data[at+3]){counts.protectedPixels++;continue}
  if(alpha!==255||others.data[at+3]||before.data.readUInt32BE(at)!==raw.data.readUInt32BE(at)||
    before.data.readUInt32BE(at)===others.data.readUInt32BE(at)){
   counts.unsafePixels++;continue
  }
  safe[i]=1;counts.safePixels++

 }
 return {safe,counts}
}
export function materialCandidateGroups(source){
 const {safe,counts}=safeSource(source)
 return {...groupMaterialPixels(source.raw,safe),counts}
}
function namesFor(a,labels){
 const used=new Set(a.layers.map(l=>l.name.normalize('NFC').toLowerCase()))
 return labels.map(material=>{
  const base='Material: '+material
  let name=base,n=2
  while(used.has(name.toLowerCase()))name=base+' '+n++
  used.add(name.toLowerCase())
  return name
 })
}
function contactSheet(source,groups,rest){
 const {before,w,h}=source
 const items=[{kind:'source',name:'Source',image:before},{kind:'residual',name:'Unassigned remainder',image:rest},
  ...groups.map(g=>({kind:'part',name:g.meta.name,image:g.image}))]
 const columns=Math.min(3,items.length),gap=4,rows=Math.ceil(items.length/columns)
 const atlas=bitmap(columns*w+(columns-1)*gap,rows*h+(rows-1)*gap)
 const cells=items.map(({name,kind,image},i)=>{
  const x=i%columns*(w+gap),y=Math.floor(i/columns)*(h+gap)
  blit(atlas,image,x,y)
  return {kind,name,x,y,width:w,height:h}
 })
 return {data:encode(atlas),layout:{columns,rows,gap,width:atlas.w,height:atlas.h,cells}}
}


// Exact source color evidence, not semantic segmentation. A color declared
// in multiple classes is never assigned, even when just one class is selected.
// Unknown, protected, translucent and overlapping pixels stay in remainder.
function swatchPlan(c,o){
 check(o.swatches,'Supply explicitly reviewed source swatches')
 check(new Set(o.swatches.map(r=>r.material)).size===o.swatches.length,'Choose each swatch material once')
 const declarations=new Map(o.swatches.map(r=>[r.material,new Set(r.colors.map(v=>Number.parseInt(v.slice(1)+'ff',16)))]))
 check(o.materials.every(m=>declarations.has(m)),'Supply source swatches for each selected material')
 const reverse=new Map()
 for(const [material,colors] of declarations)for(const color of colors){
  if(!reverse.has(color))reverse.set(color,[])
  reverse.get(color).push(material)
 }
 const source=extractionTarget(c,o),{raw,w,h,a,layer,sourceFingerprint}=source
 const {safe,counts:base}=safeSource(source)
 const counts={...base,classifiedPixels:0,residualPixels:base.sourcePixels,abstainedSmallPixels:0,
  abstainedUncertainPixels:0,abstainedSharedPixels:0,omittedBudgetPixels:0,excludedMaterialsPixels:0,
  groupsConsidered:0,groupsTotal:0,eligibleExamples:0}
 const names=namesFor(a,o.materials),remainder={...raw,data:Buffer.from(raw.data)}
 const collected=new Map(o.materials.map((material,i)=>[material,{mask:bitmap(w,h),image:bitmap(w,h),
  meta:{material,name:names[i],pixels:0,regions:0,evidence:'explicit-reviewed-source-swatches',samples:[]}}]))
 for(let i=0;i<safe.length;i++){
  if(!safe[i])continue
  const at=i*4,owners=reverse.get(raw.data.readUInt32BE(at))
  if(!owners){counts.abstainedUncertainPixels++;continue}
  if(owners.length!==1){counts.abstainedSharedPixels++;continue}
  const g=collected.get(owners[0])
  if(!g){counts.excludedMaterialsPixels++;continue}
  g.mask.data.writeUInt32BE(0xffffffff,at);raw.data.copy(g.image.data,at,at,at+4)
  remainder.data.fill(0,at,at+4);g.meta.pixels++
 }
 const groups=[...collected.values()].filter(g=>g.meta.pixels).map(g=>({...g,meta:{...g.meta,bounds:bounds(g.mask)}}))
 counts.classifiedPixels=groups.reduce((n,g)=>n+g.meta.pixels,0)
 counts.residualPixels=counts.sourcePixels-counts.classifiedPixels
 check(counts.classifiedPixels+counts.abstainedUncertainPixels+counts.abstainedSharedPixels+counts.excludedMaterialsPixels===counts.safePixels,'Source swatch accounting mismatch')
 const reason=groups.length<2?'fewer-than-two-materials':counts.residualPixels===0?'no-unassigned-remainder':a.layers.length+groups.length>24?'layer-limit':null
 const metadata={method:o.method,status:reason?'abstain':'ready',canApply:!reason,...(reason?{reason}:{}),groups:groups.map(g=>g.meta),
  counts,reviewedVersion:c.row.version,sourceFingerprint}
 const args={assetId:o.assetId,layerId:o.layerId,mode:'color-family',useExamples:false,expectedVersion:o.expectedVersion,
  parts:groups.map(g=>({name:g.meta.name,mask:encode(g.mask),sourceFingerprint}))}
 let inner=null,sheet
 if(!reason){
  inner=tools.get('reference_component.multi_preview').run(c,args)
  sheet={data:inner.data,layout:inner.layout}
 }else sheet=contactSheet(source,groups,c.store.render(a,0,undefined,new Map([[layer.id,remainder]])))
 const fingerprint=hash(JSON.stringify(['reviewed-swatches-v1',o.materials,o.swatches,c.row.version,metadata,groups.map(g=>hash(g.mask.data)),inner?.fingerprint]))
 return {args,inner,metadata,sheet,fingerprint}
}

function plan(c,o){
 check(o.expectedVersion!==undefined,'Review material appearance at its current project version')
 check(new Set(o.materials).size===o.materials.length,'Choose distinct reviewed material labels')
 if(o.method==='reviewed-swatches')return swatchPlan(c,o)
 check(!o.swatches,'Reviewed source swatches require reviewed-swatches mode')
 const source=extractionTarget(c,o),{a,layer,w,h,raw,sourceFingerprint}=source
 const rows=sampleRows(c,source),support=allEligibility(rows,c.row.version,o.method)
 const {groups:candidates,owner,counts:base}=materialCandidateGroups(source)
 const counts={...base,classifiedPixels:0,residualPixels:base.sourcePixels,abstainedSmallPixels:0,
  abstainedUncertainPixels:0,abstainedSharedPixels:0,omittedBudgetPixels:0,excludedMaterialsPixels:0,
  groupsConsidered:0,groupsTotal:candidates.length,eligibleExamples:support.eligibleExamples,
  ...(o.method==='local-prototypes'?{eligiblePrototypes:support.eligiblePrototypes}:{})}
 const offers=new Map()
 const ranked=[...candidates].sort((a,b)=>b.queue.length-a.queue.length||a.start-b.start)
 let eligibleCount=0
 for(const candidate of ranked){
  const n=candidate.queue.length
  if(n<minPixels){counts.abstainedSmallPixels+=n;continue}
  if(eligibleCount>=budget){counts.omittedBudgetPixels+=n;continue}
  eligibleCount++;counts.groupsConsidered++
  if(support.eligibleMaterials.length<2){counts.abstainedUncertainPixels+=n;continue}
  const descriptor=materialAppearanceFeatures(raw,candidate.queue,candidate.bounds,source.before)
  const offer=matchMaterialAppearance(descriptor,rows,o.method==='local-prototypes'?{local:true,grouping:'adjacency'}:undefined)
  if(!offer||!supportedMaterials.includes(offer.material)){counts.abstainedUncertainPixels+=n;continue}
  offers.set(candidate.index,offer)
 }
 // Thin mixed-boundary ink touching confident groups of multiple material
 // classes remains unknown, regardless of its own appearance match.
 const shared=new Set()
 for(const [index,offer] of offers){
  const candidate=candidates[index]
  if(candidate.thinFraction<.60)continue
  const adjacent=new Set()
  for(const i of candidate.queue)neighbors(i,w,h,j=>{
   const picked=offers.get(owner[j]);if(owner[j]!==index&&picked)adjacent.add(picked.material)
  })
  if(adjacent.size>=2)shared.add(index)
 }
 const labels=o.materials, names=namesFor(a,labels)
 const collected=new Map(labels.map((material,i)=>[material,{mask:bitmap(w,h),image:bitmap(w,h),
  meta:{material,name:names[i],pixels:0,regions:0,evidence:'confirmed-appearance-examples'},samples:new Map()}]))
 const remainder={...raw,data:Buffer.from(raw.data)}
 for(const [index,offer] of offers){
  const candidate=candidates[index],n=candidate.queue.length
  if(shared.has(index)){counts.abstainedSharedPixels+=n;continue}
  const g=collected.get(offer.material)
  if(!g){counts.excludedMaterialsPixels+=n;continue}
  for(const i of candidate.queue){
   const at=i*4
   g.mask.data.writeUInt32BE(0xffffffff,at)
   raw.data.copy(g.image.data,at,at,at+4)
   remainder.data.fill(0,at,at+4)
  }
  g.meta.pixels+=n;g.meta.regions++
  for(const sample of offer.samples??[])if(g.samples.size<16)g.samples.set(sample.assetId+'/'+sample.exampleId,sample)
 }
 const groups=[...collected.values()].filter(g=>g.meta.pixels).map(g=>({...g,
  meta:{...g.meta,bounds:bounds(g.mask),samples:[...g.samples.values()]}}))
 counts.classifiedPixels=groups.reduce((n,g)=>n+g.meta.pixels,0)
 counts.residualPixels=counts.sourcePixels-counts.classifiedPixels
 const accounted=counts.classifiedPixels+counts.excludedMaterialsPixels+counts.abstainedSmallPixels+
  counts.abstainedUncertainPixels+counts.abstainedSharedPixels+counts.omittedBudgetPixels
 check(accounted===counts.safePixels,'Material grouping pixel accounting mismatch')
 const reason=support.eligibleMaterials.length<2?'insufficient-examples':groups.length<2?'fewer-than-two-materials':
  counts.residualPixels===0?'no-unassigned-remainder':a.layers.length+groups.length>24?'layer-limit':null
 const metadata={method:o.method,status:reason?'abstain':'ready',canApply:!reason,...(reason?{reason}:{}),groups:groups.map(g=>g.meta),
  counts,eligibility:support,reviewedVersion:c.row.version,sourceFingerprint}
 const args={assetId:o.assetId,layerId:o.layerId,mode:'color-family',useExamples:false,expectedVersion:o.expectedVersion,
  parts:groups.map(g=>({name:g.meta.name,mask:encode(g.mask),sourceFingerprint}))}
 let inner=null,sheet
 if(!reason){
  inner=tools.get('reference_component.multi_preview').run(c,args)
  sheet={data:inner.data,layout:inner.layout}
 }else{
  const rest=c.store.render(a,0,undefined,new Map([[layer.id,remainder]]))
  sheet=contactSheet(source,groups,rest)
 }
 const fingerprint=hash(JSON.stringify(['material-proposal-v1',o.materials,c.row.version,metadata,groups.map(g=>hash(g.mask.data)),inner?.fingerprint]))
 return {args,inner,metadata,sheet,fingerprint}
}

register('reference_material.preview',
 'Experimental local material appearance proposal from confirmed v2 examples only. Optional local-prototypes method uses independently reviewed adjacency-scale prototypes, never whole-record fallback. Groups safe source pixels by bounded local continuity, classifies with reviewed examples and abstains on uncertain or shared boundary ink. Shows exact source, unknown remainder and selected material groups. No semantic part claim, no external call or write. Optional reviewed-swatches method uses explicit exact source color ownership, leaves shared and unknown colors unassigned, without trained examples.',
 shape,example,(c,o)=>{
  const p=plan(c,o)
  return {mimeType:'image/png',fileName:'reference-material-proposal.png',...p.sheet,...p.metadata,fingerprint:p.fingerprint}
 },'read')

register('reference_material.apply',
 'Only after explicit human review, save the exact accepted material masks as one editable duplicate and one Undo. Requires matching fingerprint, current project version and approved:true. No semantic labels or learning records are attached. Reviewed-swatches mode requires the same source color declarations as preview.',
 {...shape,fingerprint:stamp,approved:z.literal(true)}, {...example,approved:true},(c,o)=>{
  const p=plan(c,o)
  check(p.metadata.canApply,'No safe multi-material proposal to apply')
  check(p.fingerprint===o.fingerprint,'Material appearance proposal changed; preview again','CONFLICT')
  const saved=tools.get('reference_component.multi_apply').run(c,{...p.args,fingerprint:p.inner.fingerprint})
  return {...saved,...p.metadata,groups:p.metadata.groups.map((g,i)=>({...g,layerId:saved.parts[i].layerId}))}
 })
