import { createHash } from 'node:crypto'
import { asset, id, register, update, z } from './registry.js'
import { bitmap, check } from './raster.js'
import { editable, findAsset, findLayer, uid } from './store.js'
import { materialNames } from './material-finish.js'
import { materials } from './content.js'
import { protectedRasterMask } from './protected-regions.js'
import { family,growRegion } from './material-color-family.js'
import { groupMaterialPixels } from './material-local-groups.js'

const exampleMaterials=[...materialNames,'other']
export const materialAppearanceNames=Object.keys(materials)
const reviewedMaterials=[...new Set([...materialAppearanceNames,...exampleMaterials])]
const descriptorMode=z.enum(['legacy','appearance-v2']).default('legacy')
const classifyMode=z.enum(['legacy','appearance-v2','appearance-v2-local','appearance-v2-adjacency']).default('legacy')
const digest=z.string().regex(/^[a-f0-9]{64}$/)
const appearanceShape=z.strictObject({version:z.literal(2),vector:z.array(z.number().min(0).max(1)).length(39),contentHash:digest,context:z.array(z.number().min(0).max(1)).length(4).optional()})
const exampleSchema=z.object({
  id, layerId:id, material:z.enum(reviewedMaterials),
  sourcePixels:z.string().regex(/^[a-f0-9]{64}$/), signature:z.string().regex(/^[a-f0-9]{64}$/),
  pixels:z.int().min(8).max(65536),
  bounds:z.object({x:z.int().min(0),y:z.int().min(0),w:z.int().min(1),h:z.int().min(1)}),
  feature:z.array(z.number().min(0).max(1)).length(9),
  context:z.array(z.number().min(0).max(1)).length(4).optional(),
  appearance:appearanceShape.optional(),appearancePrototypes:z.array(appearanceShape).max(8).optional(),appearanceAdjacencyPrototypes:z.array(appearanceShape).max(8).optional(),reviewedSource:z.literal('user-confirmed').optional(),
})
const exampleData=z.array(exampleSchema).max(8)
const safeSamples=a=>exampleData.safeParse(a.materialExamples??[]).data??[]
const redact=({feature,context,signature,sourcePixels,appearance,appearancePrototypes,appearanceAdjacencyPrototypes,...visible})=>({...visible,...(appearance?{appearanceVersion:appearance.version,localPrototypeCount:appearancePrototypes?.length??0,adjacencyPrototypeCount:appearanceAdjacencyPrototypes?.length??0}:{})})
const total = p => Object.values(p.assets).reduce((n,a)=>n+safeSamples(a).length,0)

export function materialRasterTarget(p,{assetId,layerId}) {
  const a=findAsset(p,assetId),layer=findLayer(a,layerId)
  check(a.frames.length===1 && a.width<=256 && a.height<=256 && !a.skeleton &&
    !a.rigs?.length && !a.styleFamily && !a.directionSet && !a.sceneStage && !a.grid && !a.tileset &&
    !a.layers.some(l=>l.attachment) && !layer.vector && !layer.mask && !layer.locked &&
    !layer.x && !layer.y && layer.visible && layer.opacity>0 &&
    !Object.keys(a.frames[0].overrides[layer.id]??{}).length,
    'Choose a visible, unlocked static raster layer without a mask or offset, at most 256 pixels per side')
  return {a,layer}
}
const luma = (r,g,b)=>(r*.2126+g*.7152+b*.0722)
export function materialFeatures(raster,indices,box) {
  const {w,h,data}=raster, channels=[0,0,0]
  const n=indices.length, inside=new Uint8Array(w*h)
  let sat=0,sum=0,sum2=0,neutral=0,rough=0,edges=0
  for(const i of indices)inside[i]=1
  for(const i of indices){
    const at=4*i, r=data[at]/255,g=data[at+1]/255,b=data[at+2]/255
    channels[0]+=r;channels[1]+=g;channels[2]+=b
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b)
    sat+=hi?(hi-lo)/hi:0
    neutral+=hi-lo<.13?1:0
    const v=luma(r,g,b)
    sum+=v;sum2+=v*v
    const compare=j=>{
      if(!inside[j])return
      const off=4*j
      rough+=Math.abs(v-luma(data[off]/255,data[off+1]/255,data[off+2]/255))
      edges++
    }
    if(i%w+1<w)compare(i+1)
    if(i+w<w*h)compare(i+w)
  }
  return [...channels.map(c=>c/n),sat/n,Math.sqrt(Math.max(0,sum2/n-(sum/n)**2)),
    rough/(edges||1),neutral/n,n/(box.w*box.h),Math.min(box.w,box.h)/Math.max(box.w,box.h)]
    .map(x=>Math.round(x*100000)/100000)
}

// A narrow ring of neighboring opaque pixels separates blue glass in a wood shelf
// from equally blue pixels surrounded by stone. Transparency supplies no context.
export function surroundingColors(raster,indices) {
  const {w,h,data}=raster, seen=new Uint8Array(w*h)
  for(const i of indices) seen[i]=1
  const sums=[0,0,0,0]
  let n=0
  for(const i of indices){
    const y=Math.floor(i/w),x=i%w
    for(let v=Math.max(0,y-2);v<=Math.min(h-1,y+2);v++) for(let u=Math.max(0,x-2);u<=Math.min(w-1,x+2);u++){
      const j=v*w+u, off=j*4
      if(seen[j]||data[off+3]<128)continue
      seen[j]=1;n++
      for(let k=0;k<3;k++)sums[k]+=data[off+k]/255
      const p=data.subarray(off,off+3)
      sums[3]+=Math.max(...p)-Math.min(...p)<33?1:0
    }
  }
  if(n<8)return undefined
  return sums.map(x=>Math.round(x/n*100000)/100000)
}

// A reviewed crop is evidence from its declared source family, not necessarily
// an independent example. Follow all explicit asset references transitively:
// repaired and assembled rasters can have multiple parents, and a generated
// variant may not carry the "Duplicate" source label. A shared ancestor is
// sufficient to prevent an independence claim. Keep unresolved reference IDs
// as conservative origin keys; cycles must not fabricate distinct families.
const inputOriginFormats=new Set(['spriteforge.exact-pixel-grid.v1','spriteforge.approx-pixel-grid.v1','spriteforge.pixel-cleanup.v1','spriteforge.prepared-reference.v1'])
function originFamily(p,a) {
  const seen=new Set(),roots=new Set(),keys=new Set(),pending=[a.id]
  while(pending.length){
    const current=pending.pop()
    if(seen.has(current))continue
    seen.add(current);keys.add('asset:'+current)
    const node=p.assets[current]
    // Grid, diagnostic and prepared copies can derive directly from the same uploaded
    // bytes without an asset reference. Existing provenance records carry a
    // source SHA256 in these explicitly versioned formats.
    if(typeof node?.provenance==='string'&&node.provenance.startsWith('{')){
      let provenance
      try{provenance=JSON.parse(node.provenance)}catch{}
      if(inputOriginFormats.has(provenance?.format)&&typeof provenance.sourceSha256==='string'&&
          /^[a-f0-9]{64}$/.test(provenance.sourceSha256))keys.add('input:'+provenance.sourceSha256)
    }
    const parents=Array.isArray(node?.references)?node.references:[]
    if(!parents.length)roots.add(current)
    for(const parent of parents)pending.push(parent)
  }
  const family=[...(roots.size?roots:seen)].sort()
  return {origin:family.length===1?family[0]:JSON.stringify(family),originKeys:[...keys].sort()}
}
export function sameMaterialOrigin(a,b){
  if(a.origin===b.origin)return true
  const keys=new Set(a.originKeys??['asset:'+a.origin])
  return (b.originKeys??['asset:'+b.origin]).some(key=>keys.has(key))
}

export function sampleCandidates(p,asset,layer) {
  const target=originFamily(p,asset), rows=[]
  for(const source of Object.values(p.assets)) {
    const records=safeSamples(source)
    if(!records.length)continue
    const sourceFamily=originFamily(p,source)
    if(sameMaterialOrigin(sourceFamily,target)) continue
    for(const rec of records) {
      // Ignore carried snapshots whose layer was removed and exact source pixel reuse.
      if(rec.sourcePixels===layer.pixels || !source.layers.some(l=>l.id===rec.layerId)) continue
      if(rows.length>=128) return rows
      rows.push({...rec,assetId:source.id,...sourceFamily})
    }
  }
  return rows
}
const weights=[.18,.18,.18,.16,.09,.08,.06,.04,.03]
const distance=(a,b)=>a.reduce((sum,x,i)=>sum+Math.abs(x-b[i])*weights[i],0)
export function matchMaterial(feature,rows,context) {
  const ranked=[]
  for(const material of materialNames){
    const chosen=[], sourcePixels=new Set()
    const sorted=rows.filter(e=>e.material===material)
      .map(e=>({...e,d:distance(feature,e.feature)})).sort((a,b)=>a.d-b.d || a.id.localeCompare(b.id))
    for(const e of sorted){
      if(chosen.some(r=>sameMaterialOrigin(r,e))||sourcePixels.has(e.sourcePixels)) continue
      chosen.push(e);sourcePixels.add(e.sourcePixels)
      if(chosen.length===2) break
    }
    if(chosen.length) {
      const nearest=chosen
      ranked.push({material,nearest,score:nearest.reduce((s,e)=>s+e.d,0)/nearest.length})
    }
  }
  ranked.sort((a,b)=>a.score-b.score)
  const best=ranked[0], rivals=ranked.slice(1)
  if(!best || best.nearest.length<2 || !rivals.some(r=>r.nearest.length===2)
    || best.nearest[1].d>.11 || rivals.some(r=>r.nearest[0].d-best.score<.05)) return null
  // An explicitly reviewed counterexample can veto a similar-looking positive.
  // It never becomes a material label on new art.
  if(rows.some(r=>r.material==='other'&&distance(feature,r.feature)<=Math.min(.09,best.score+.015)&&
    (!context||!r.context||context.reduce((d,x,i)=>d+Math.abs(x-r.context[i])*(i===3?.16:.28),0)<=.13))) return null
  return {material:best.material,evidence:'confirmed-examples',
    samples:best.nearest.map(e=>({assetId:e.assetId,exampleId:e.id}))}
}
const refs={...asset,layerId:id}
const example={assetId:'drawing',layerId:'ink',material:'wood',confirmed:true}
register('material_samples.list',
  'List confirmed material examples on this asset and count all examples in this project. Read-only.',
  asset,{assetId:'drawing'},({p},o)=>{const all=Object.values(p.assets).flatMap(safeSamples);return {examples:safeSamples(findAsset(p,o.assetId)).map(redact),total:total(p),
    appearanceExamples:appearanceRows(all).length,legacyOnlyExamples:all.length-appearanceRows(all).length,localAppearanceExamples:appearanceRows(all).filter(r=>r.appearancePrototypes?.length).length,adjacencyAppearanceExamples:appearanceRows(all).filter(r=>r.appearanceAdjacencyPrototypes?.length).length}},'read')
register('material_samples.add',
  'Record a user-reviewed selection as a local appearance example. Set confirmed only for material labels a user actually reviewed. Opt into appearance-v2 for richer descriptors and strict isolated opaque pixels; legacy remains compatible. Does not edit pixels.',
  {...refs,material:z.enum(reviewedMaterials),confirmed:z.literal(true),descriptor:descriptorMode},example,({p,store},o)=>{
    const {a,layer}=materialRasterTarget(p,o)
    editable(a)
    check(o.expectedVersion!==undefined,'Review the current selection before saving an example')
    check(o.descriptor==='appearance-v2'||exampleMaterials.includes(o.material),'This material requires a reviewed appearance-v2 example')
    check(a.selection,'Select the material area on the canvas first')
    const raster=store.pixels(a,layer.pixels),mask=store.pixels(a,a.selection)
    const {w,h,data}=raster,indices=[]
    let x0=w,y0=h,x1=0,y1=0
    for(let i=0;i<w*h;i++)if(data[4*i+3]>=128 && mask.data[4*i+3]>=128){
      const x=i%w,y=(i-x)/w
      indices.push(i); x0=Math.min(x,x0); y0=Math.min(y,y0); x1=Math.max(x,x1);y1=Math.max(y,y1)
    }
    check(indices.length>=8,'Select at least eight visible pixels for a material example')
    const box={x:x0,y:y0,w:x1-x0+1,h:y1-y0+1}
    const strict=o.descriptor==='appearance-v2'?strictSelection({p,store},o):null
    const signature=createHash('sha256').update(layer.pixels).update(JSON.stringify(indices)).digest('hex')
    const samples=safeSamples(a),existing=samples.find(e=>e.signature===signature)
    check(existing||samples.length<8,'This asset already has eight material examples')
    check(existing||total(p)<128,'This project already has 128 material examples')
    const record={id:existing?.id??uid(),layerId:layer.id,material:o.material,sourcePixels:layer.pixels,
      signature, pixels:indices.length,bounds:box,feature:materialFeatures(raster,indices,box),context:surroundingColors(raster,indices),
      ...(strict?{appearance:materialAppearanceFeatures(strict.raster,strict.indices,strict.box,strict.composite),appearancePrototypes:materialAppearancePrototypes(strict.raster,strict.indices,strict.composite),appearanceAdjacencyPrototypes:materialAppearancePrototypes(strict.raster,strict.indices,strict.composite,'adjacency'),reviewedSource:'user-confirmed'}:{})}
    a.materialExamples=[...samples.filter(e=>e.id!==record.id),record]
    return {...update(a,[]),example:redact(record)}
  })
register('material_samples.remove',
  'Remove a confirmed local material example from this asset. Does not edit pixels.',
  {...asset,exampleId:id},{assetId:'drawing',exampleId:'example'},({p},o)=>{
    const a=findAsset(p,o.assetId)
    editable(a)
    const rows=safeSamples(a)
    check(rows.some(e=>e.id===o.exampleId),'Material example not found')
    a.materialExamples=rows.filter(e=>e.id!==o.exampleId)
    return update(a,[])
  })

// Versioned local appearance, not a learned material detector. Histogram bins
// softly interpolate adjacent tones to reduce arbitrary color-bin boundaries.
// Geometry contributes only two legacy features; no named shape/prop templates.
export function materialAppearanceFeatures(raster,indices,box,contextRaster=raster){
 const {w,h,data}=raster
 check(indices.length>=8&&indices.length<=w*h&&box.w>0&&box.h>0,'Need at least eight pixels for appearance evidence')
 const membership=new Uint8Array(w*h),normalized=Buffer.alloc(box.w*box.h*4)
 const hues=new Float64Array(9),tones=new Float64Array(8),values=[],counts=new Map()
 const addLinear=(bins,pos,weight=1)=>{
   const left=Math.floor(pos),right=Math.min(bins.length-1,left+1),f=pos-left
   bins[left]+=weight*(1-f);bins[right]+=weight*f
 }
 for(const i of indices){
   check(Number.isInteger(i)&&i>=0&&i<w*h&&!membership[i]&&data[i*4+3]===255,'Appearance evidence needs unique opaque source pixels')
   const x=i%w,y=Math.floor(i/w)
   check(x>=box.x&&x<box.x+box.w&&y>=box.y&&y<box.y+box.h,'Appearance evidence is outside its bounds')
   membership[i]=1
   const at=i*4, r=data[at]/255,g=data[at+1]/255,b=data[at+2]/255
   const key=data.readUInt32BE(at);counts.set(key,(counts.get(key)??0)+1)
   data.copy(normalized,((y-box.y)*box.w+x-box.x)*4,at,at+4)
   const high=Math.max(r,g,b),low=Math.min(r,g,b),chroma=high-low,v=luma(r,g,b)
   values.push(v);addLinear(tones,v*7)
   // Gradually move low-chroma pixels to a neutral bin. Circular soft
   // chroma-weighted hue avoids an arbitrary jump across red's wrap point.
   const chromatic=Math.min(1,chroma/.20)
   hues[8]+=1-chromatic
   if(chromatic){
     const hue=((high===r?(g-b)/chroma:high===g?2+(b-r)/chroma:4+(r-g)/chroma)+6)%6*8/6
     const a=Math.floor(hue)%8,f=hue-Math.floor(hue)
     hues[a]+=chromatic*(1-f);hues[(a+1)%8]+=chromatic*f
   }
 }
 const edges=[{sum:0,strong:0,same:0,color:0,n:0},{sum:0,strong:0,same:0,color:0,n:0}]
 for(const i of indices){
  const at=i*4
  for(const [axis,j] of [[0,i+1],[1,i+w]]){
   if(j>=w*h||(axis===0&&i%w===w-1)||!membership[j])continue
   const off=j*4,edge=edges[axis],a=luma(data[at]/255,data[at+1]/255,data[at+2]/255),b=luma(data[off]/255,data[off+1]/255,data[off+2]/255)
   const d=Math.abs(a-b)
   edge.n++;edge.sum+=d;edge.strong+=d>.12?1:0;edge.same+=data.readUInt32BE(at)===data.readUInt32BE(off)?1:0
   edge.color+=(Math.abs(data[at]-data[off])+Math.abs(data[at+1]-data[off+1])+Math.abs(data[at+2]-data[off+2]))/(3*255)
  }
 }
 values.sort((a,b)=>a-b)
 const n=indices.length,quantiles=[.1,.5,.9].map(q=>values[Math.floor((n-1)*q)])
 const texture=['sum','strong','same','color'].flatMap(key=>edges.map(e=>e[key]/(e.n||1)))
 const vector=[...materialFeatures(raster,indices,box),...Array.from(hues,v=>v/n),...Array.from(tones,v=>v/n),
  ...quantiles,...texture,Math.min(counts.size/16,1),Math.max(...counts.values())/n].map(v=>Math.round(v*100000)/100000)
 const context=surroundingColors(contextRaster,indices)
 return {version:2,vector,contentHash:createHash('sha256').update(JSON.stringify([box.w,box.h])).update(normalized).digest('hex'),
  ...(context?{context}:{})}
}
// Match inference granularity without pseudo-labeling: every prototype is a
// subregion of the explicitly reviewed source mask. The exact existing family
// bins and orthogonal connectivity are reused. No prototypes cross mask edges.
export function materialAppearancePrototypes(raster,indices,contextRaster=raster,grouping='family'){
 const {w,h,data}=raster,keys=new Int8Array(w*h).fill(-1),seen=new Uint8Array(w*h),regions=[]
 if(grouping==='adjacency'){
  const safe=new Uint8Array(w*h);for(const i of indices)safe[i]=1
  regions.push(...groupMaterialPixels(raster,safe).groups.filter(g=>g.queue.length>=8))
 }else{
 for(const i of indices)keys[i]=family(data.subarray(i*4,i*4+3))
 for(const i of indices){
  if(seen[i])continue
  const r=growRegion(keys,seen,w,h,i)
  if(r.queue.length>=8)regions.push(r)
 }
 }
 regions.sort((a,b)=>b.queue.length-a.queue.length||a.queue[0]-b.queue[0])
 return regions.slice(0,8).map(r=>materialAppearanceFeatures(raster,r.queue,r.bounds,contextRaster))
}
function appearanceDistance(a,b){
 const l1=(start,end)=>a.vector.slice(start,end).reduce((sum,v,i)=>sum+Math.abs(v-b.vector[start+i]),0)
 // Fixed descriptor weights; separate distribution groups from the scalar
 // feature groups to avoid overweighting any group simply for having more bins.
 const d=.16*l1(0,9)/9+.27*l1(9,18)/2+.20*l1(18,26)/2+
   .12*l1(26,29)/3+.18*l1(29,37)/8+.07*l1(37,39)/2
 if(!a.context||!b.context)return d
 const context=a.context.reduce((sum,v,i)=>sum+Math.abs(v-b.context[i]),0)/4
 return .9*d+.1*context
}
function appearanceRows(rows){
 return rows.filter(row=>row.reviewedSource==='user-confirmed'&&appearanceShape.safeParse(row.appearance).success)
}
export function materialAppearanceEvidence(rows){
 const v2=appearanceRows(rows)
 return {eligibleAppearanceExamples:v2.length,legacyOnlyExamples:rows.length-v2.length,
   appearanceOrigins:new Set(v2.map(r=>r.origin)).size,eligibleLocalExamples:v2.filter(r=>r.appearancePrototypes?.length).length,eligibleAdjacencyExamples:v2.filter(r=>r.appearanceAdjacencyPrototypes?.length).length,
   v2WithoutLocalExamples:v2.filter(r=>!r.appearancePrototypes?.length).length}
}
export function matchMaterialAppearance(descriptor,rows,{local=false,grouping='family'}={}){
 const parsed=appearanceShape.safeParse(descriptor)
 if(!parsed.success)return null
 const reviewed=appearanceRows(rows).flatMap(row=>local?((grouping==='adjacency'?row.appearanceAdjacencyPrototypes:row.appearancePrototypes)??[]).map(appearance=>({...row,appearance})):row),ranked=[]
 const d=e=>appearanceDistance(descriptor,e.appearance)
 for(const material of materialAppearanceNames){
  const chosen=[],pixels=new Set(),contents=new Set()
  const sorted=reviewed.filter(e=>e.material===material&&e.appearance.contentHash!==descriptor.contentHash)
   .map(e=>({...e,d:d(e)})).sort((a,b)=>a.d-b.d||a.id.localeCompare(b.id))
  for(const e of sorted){
   if(chosen.some(r=>sameMaterialOrigin(r,e))||pixels.has(e.sourcePixels)||contents.has(e.appearance.contentHash))continue
   chosen.push(e);pixels.add(e.sourcePixels);contents.add(e.appearance.contentHash)
   if(chosen.length===2)break
  }
  if(chosen.length)ranked.push({material,nearest:chosen,score:chosen.reduce((s,e)=>s+e.d,0)/chosen.length})
 }
 ranked.sort((a,b)=>a.score-b.score||a.material.localeCompare(b.material))
 const best=ranked[0],rivals=ranked.slice(1)
 // At least two independently originated reviewed examples and a real rival
 // class are needed. Near rivals (even one example) veto a confident label.
 if(!best||best.nearest.length<2||!rivals.some(r=>r.nearest.length===2)||
    best.nearest[1].d>.16||rivals.some(r=>r.nearest[0].d-best.score<.045))return null
 // Identical or nearby explicit counterexamples never become positive labels.
 if(reviewed.some(e=>e.material==='other'&&d(e)<=Math.min(.14,best.score+.015)))return null
 // Any positive class with exactly the same reviewed cropped evidence as the
 // query makes generalization untestable, including conflicting labels.
 if(reviewed.some(e=>e.material!=='other'&&e.appearance.contentHash===descriptor.contentHash))return null
 return {material:best.material,evidence:'confirmed-appearance-examples',
   samples:best.nearest.map(e=>({assetId:e.assetId,exampleId:e.id}))}
}
function strictSelection({p,store},o){
 const {a,layer}=materialRasterTarget(p,o)
 check(layer.opacity===1&&layer.blend==='normal','Appearance examples require a normal-blend layer at 100% opacity')
 check(a.selection,'Select a material area on the canvas first')
 const raster=store.pixels(a,layer.pixels),mask=store.pixels(a,a.selection),composite=store.render(a)
 const {w,h,data}=raster,others=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]])),protection=protectedRasterMask(store,a)
 let x0=w,y0=h,x1=0,y1=0
 const indices=[]
 for(let i=0;i<w*h;i++)if(mask.data[i*4+3]>=128){
  const at=i*4
  // Only genuinely empty unprotected padding can be omitted.
  if(!data[at+3]&&!others.data[at+3]&&!composite.data[at+3]&&!protection?.data[at+3])continue
  check(!protection?.data[at+3],'Appearance evidence intersects saved protection')
  check(!others.data[at+3]&&data[at+3]===255&&data.readUInt32BE(at)===composite.data.readUInt32BE(at)&&
    composite.data.readUInt32BE(at)!==others.data.readUInt32BE(at),'Appearance evidence contains overlapping, translucent or obscured pixels')
  const x=i%w,y=(i-x)/w
  indices.push(i);x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
 }
 check(indices.length>=8,'Select at least eight visible opaque pixels for appearance evidence')
 return {a,layer,raster,composite,indices,box:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1}}
}
register('material_samples.classify',
 'Read-only comparison of an explicitly selected visible isolated material area against independent user-reviewed local examples. Opt into appearance-v2 for richer descriptors; legacy records do not provide v2 evidence. Unknown is returned when insufficient, ambiguous, outside known appearance, or counterexamples disagree. No semantic inference or artwork changes.',
 {...refs,descriptor:classifyMode},{assetId:example.assetId,layerId:example.layerId,descriptor:'appearance-v2'},(c,o)=>{
  const {a,layer,raster,composite,indices,box}=strictSelection(c,o)
  const rows=sampleCandidates(c.p,a,layer)
  const appearance=o.descriptor!=='legacy'
  const found=appearance?matchMaterialAppearance(materialAppearanceFeatures(raster,indices,box,composite),rows,{local:o.descriptor==='appearance-v2-local'||o.descriptor==='appearance-v2-adjacency',grouping:o.descriptor==='appearance-v2-adjacency'?'adjacency':'family'}):
    matchMaterial(materialFeatures(raster,indices,box),rows,surroundingColors(raster,indices))
  return {descriptor:o.descriptor,material:found?.material??'unknown',evidence:found?.evidence??'none',samples:found?.samples??[],
    pixels:indices.length,bounds:box,eligibleExamples:rows.length,...materialAppearanceEvidence(rows)}
 },'read')
