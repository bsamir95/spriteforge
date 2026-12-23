import { createHash } from 'node:crypto'
import { asset, coord, id, point, register, rgb, update, z } from './registry.js'
import { bitmap, blit, bounds as pixelBounds, check, decode, hex, inPolygon, line, png, resize, set } from './raster.js'
import { editable } from './store.js'
import { nativeLayerMaterial } from './native-material.js'
import { protectedRasterMask } from './protected-regions.js'
import { materialFeatures, materialRasterTarget, matchMaterial, sampleCandidates, surroundingColors } from './material-samples.js'

const mode = z.enum(['auto','connected','color-family']).default('auto')
const input = { ...asset, layerId:id, mode,useExamples:z.boolean().default(false) }
const example = { assetId:'drawing',layerId:'ink',mode:'auto' }
const overlays = [[61,225,192],[255,165,82],[126,176,255],[254,131,214],[231,218,104],[184,149,255]]
const hues = ['red','orange','yellow','green','cyan','blue','violet','magenta']
const materialPrefixes = new Map([
  ['wood','wood'],['taxta','wood'],['дерево','wood'],
  ['glass','glass'],['şüşə','glass'],['стекло','glass'],
  ['metal','metal'],['металл','metal'],
])
function suggestedMaterial(name) {
  const label=name.split('|')[0].trim().toLowerCase()
  return materialPrefixes.get(label) ?? 'unknown'
}
function family([r,g,b]) {
  const hi=Math.max(r,g,b), lo=Math.min(r,g,b), chroma=hi-lo
  // Blue-gray stone should not join saturated blue water just because their hues match.
  if (chroma<20 || chroma<hi*.34) return 8+Math.min(2,Math.floor(hi/86))
  const angle=(hi===r ? (g-b)/chroma : hi===g ? 2+(b-r)/chroma : 4+(r-g)/chroma)*60
  const hue=(angle+360)%360
  const band=hue<15 || hue>=345 ? 0 : hue<43 ? 1 : hue<70 ? 2 :
    hue<155 ? 3 : hue<200 ? 4 : hue<256 ? 5 : hue<300 ? 6 : 7
  return hi<88 ? 12+band : band
}
function rasterKeys({ p,store },o) {
  const {a,layer}=materialRasterTarget(p,o)
  if(o.strictAnchor)check(layer.opacity===1&&layer.blend==='normal','Choose a normal-blend layer at 100% opacity for an anchored part')
  const raster=store.pixels(a,layer.pixels), composite=store.render(a,0,undefined,o.strictAnchor?new Map():undefined)
  const {w,h,data}=raster
  const producerKind=nativeLayerMaterial(a,layer)
  const material=producerKind ? (['unassigned','mixed'].includes(producerKind)?'unknown':producerKind) :
    (layer.nativeMaterial?'unknown':suggestedMaterial(layer.name))
  const evidence=material==='unknown'?'none':producerKind?'generator-material':'layer-name'
  const activeMode=o.mode==='auto' ? (material==='unknown'?'color-family':'connected') : o.mode
  // An occluded pixel, or one exactly matching what's underneath, contributes
  // nothing to the shown sprite; don't highlight the unrelated top-layer art.
  const without=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
  const keys=new Int8Array(w*h).fill(-1), unsafe=o.strictAnchor?new Int8Array(w*h).fill(-1):null
  let visiblePixels=0,nonContributingPixels=0
  for(let i=0;i<keys.length;i++) {
    const at=4*i
    if(o.strictAnchor?!data[at+3]:data[at+3]<128)continue
    const shown=composite.data.readUInt32BE(at)
    if(shown===without.data.readUInt32BE(at)){nonContributingPixels++;continue}
    const key=activeMode==='connected' ? 0 : family(data.subarray(at,at+3))
    if(unsafe&&(data[at+3]!==255||shown!==data.readUInt32BE(at))){unsafe[i]=key;continue}
    keys[i]=key
    visiblePixels++
  }
  return {a,layer,raster,composite,without,keys,unsafe,material,evidence,activeMode,producerKind,visiblePixels,nonContributingPixels}
}

function growRegion(keys,seen,w,h,start) {
  const key=keys[start],queue=[start]
  seen[start]=1
  let x0=w,y0=h,x1=0,y1=0
  const visit=n=>{
    if(!seen[n]&&keys[n]===key){seen[n]=1;queue.push(n)}
  }
  for(let j=0;j<queue.length;j++){
    const n=queue[j],x=n%w,y=(n-x)/w
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
    if(x>0)visit(n-1)
    if(x+1<w)visit(n+1)
    if(y>0)visit(n-w)
    if(y+1<h)visit(n+w)
  }
  return {queue,bounds:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1}}
}
const colorFamily=key=>key>=12?'muted-'+hues[key-12]:hues[key]??['dark-neutral','mid-neutral','light-neutral'][key-8]

export function extract({p,store},o) {
  const {a,layer,raster,composite,keys,material,evidence,activeMode,producerKind,visiblePixels,nonContributingPixels}=
    rasterKeys({p,store},o)
  const {w,h,data}=raster
  const seen=new Uint8Array(keys.length), regions=[]
  let total=0, smallPixels=0
  for(let i=0;i<keys.length;i++){
    if(seen[i]||keys[i]<0) continue
    const key=keys[i],{queue,bounds}=growRegion(keys,seen,w,h,i)
    total++
    if(queue.length<3){smallPixels+=queue.length;continue}
    regions.push({id:'region-'+i,queue,pixels:queue.length,material,evidence,
      colorFamily:activeMode==='connected'?null:colorFamily(key),sampleColor:hex(data.subarray(i*4,i*4+3)),bounds})
  }
  regions.sort((a,b)=>b.pixels-a.pixels||a.queue[0]-b.queue[0])
  const top=regions.slice(0,16)
  const examples=o.useExamples && material==='unknown' ? sampleCandidates(p,a,layer) : []
  const protection=examples.length ? protectedRasterMask(store,a)?.data : null
  const offers=examples.length ? top.map(r=>{
    const found=r.pixels>=8 ? matchMaterial(materialFeatures(raster,r.queue,r.bounds),examples,surroundingColors(raster,r.queue)) : null
    // Appearance alone cannot assign a mask spanning a user-marked do-not-edit boundary.
    // Keep the mask available for manual refinement instead of guessing its material.
    if(found&&protection){
      const startsProtected=Boolean(protection[r.queue[0]*4+3])
      if(r.queue.some(i=>Boolean(protection[i*4+3])!==startsProtected))
        return {...r,suggestionBlocked:'protected-boundary'}
    }
    return found ? {...r,...found} : r
  }) : top
  const fingerprint=createHash('sha256').update(JSON.stringify([a.id,layer.id,layer.name,activeMode,w,h,o.useExamples,producerKind,nonContributingPixels,
    offers.map(({material,evidence,samples,suggestionBlocked})=>suggestionBlocked?[material,evidence,samples,suggestionBlocked]:[material,evidence,samples])]))
    .update(raster.data).update(composite.data).digest('hex')
  return {a,composite,top:offers,activeMode,total,visiblePixels,smallPixels,fingerprint,nonContributingPixels,eligibleExamples:examples.length,
    omittedPixels:visiblePixels-top.reduce((n,r)=>n+r.pixels,0)}
}

function renderOverlay(image, top, regionId, colors) {
  const selected = regionId ? top.filter(r=>r.id===regionId) : top
  check(!regionId || selected.length===1,'Choose one of the proposed regions')
  const data=Buffer.from(image.data)
  if(regionId) {
    for(let offset=0;offset<data.length;offset+=4) for(let k=0;k<3;k++) data[offset+k]=Math.round(data[offset+k]*.57)
  }
  for(const r of selected){
    const ink=colors?.get(r.id)??(regionId?overlays[0]:overlays[top.indexOf(r)%overlays.length])
    const opacity=!regionId && r.pixels>image.w*image.h*.35 ? .23 : .67
    for(const i of r.queue) {
      const offset=i*4
      for(let k=0;k<3;k++) data[offset+k]=Math.round(image.data[offset+k]*(1-opacity)+ink[k]*opacity)
    }
  }
  return png({...image,data}).toString('base64')
}

register('material_regions.preview',
  'Read-only region suggestions. An explicit layer label is a hint. Optionally compare against confirmed local material examples; uncertain regions or example matches crossing a protected boundary stay unknown. Never changes art.',
  {...input,regionId:id.optional()},example,(c,o)=>{
    const {a,composite,top,activeMode,total,visiblePixels,smallPixels,fingerprint,omittedPixels,eligibleExamples,nonContributingPixels}=extract(c,o)
    return {mimeType:'image/png',fileName:'material-region-preview.png',data:renderOverlay(composite,top,o.regionId),
      regions:top.map(({queue,...meta},i)=>({...meta,color:overlays[i%overlays.length]})),
      activeMode,totalComponents:total,visiblePixels,omittedPixels,smallPixels,fingerprint,eligibleExamples,nonContributingPixels,width:a.width,height:a.height }
  },'read')
register('material_regions.select',
  'Replace the canvas selection or add a reviewed region to it. Requires the preview version and fingerprint. Does not edit sprite pixels or apply a material.',
  {...input,regionId:id,fingerprint:z.string().regex(/^[a-f0-9]{64}$/), combine:z.enum(['replace','add']).default('replace')},
  {...example,regionId:'region-21'},(c,o)=>{
    check(o.expectedVersion!==undefined,'Preview the proposed region before selecting it')
    const {a,top,fingerprint}=extract(c,o)
    editable(a)
    check(o.fingerprint===fingerprint,'The proposed regions changed; preview again','CONFLICT')
    const r=top.find(x=>x.id===o.regionId)
    check(r,'Choose one of the proposed regions')
    const mask=o.combine==='add'&&a.selection ? c.store.pixels(a,a.selection) : bitmap(a.width,a.height)
    for(const i of r.queue) mask.data.writeUInt32BE(0xffffffff,i*4)
    a.selection=c.store.put(mask)
    const {queue,...selection}=r
    return {...update(a,[]),region:selection,layerId:o.layerId}
  })

const supportedVisionMaterials=['wood','stone','metal','glass','water','fabric','foliage','leather','ceramic','roof-tile','paper','liquid','unknown']
// A single boundary edge between two substantial areas is weak evidence for one
// editable part. Do not guess where to cut a support, adjoining prop, or trim.
function narrowJoin(queue, membership, w, h) {
  const cols=new Uint32Array(w), rows=new Uint32Array(h), xEdges=new Uint32Array(w), yEdges=new Uint32Array(h)
  for (const i of queue) {
    const x=i%w,y=(i-x)/w
    cols[x]++;rows[y]++
    if(x+1<w&&membership[i+1])xEdges[x]++
    if(y+1<h&&membership[i+w])yEdges[y]++
  }
  const substantial=Math.max(5,Math.ceil(queue.length*.15))
  const suspect=(axis,edges)=>{
    let first=0
    return axis.some((count,i)=>{
      first+=count
      return edges[i]===1&&first>=substantial&&queue.length-first>=substantial
    })
  }
  return suspect(cols,xEdges)||suspect(rows,yEdges)
}

const anchor={...asset,layerId:id,x:coord,y:coord,useExamples:z.boolean().default(false),
  withinSelection:z.boolean().default(false),exclude:point.optional(),boundary:z.array(point).min(2).max(32).optional(),
  additionalAnchors:z.array(point).max(5).optional(),addColors:z.array(rgb).max(8).optional(),brushCorrections:z.array(z.strictObject({mode:z.enum(['add','subtract']),points:z.array(point).min(1).max(64)})).max(8).optional(),corrections:z.array(z.strictObject({mode:z.enum(['add','subtract']),points:z.array(point).min(3).max(64)})).max(8).optional()}
const anchorExample={assetId:'drawing',layerId:'ink',x:13,y:7}
function guidedRegion(keys,w,h,start,negative,boundary) {
  const seen=new Uint8Array(keys.length)
  const before=growRegion(keys,seen,w,h,start)
  if(!boundary) return seen[negative]?{reason:'excluded-reachable'}:{...before,seen}
  // A separator must do work the negative seed and optional existing mask did
  // not already do. Never accept a trace drawn on either seed or off-canvas.
  if(negative===undefined||!seen[negative])return {reason:'invalid-boundary'}
  const marks=new Uint8Array(keys.length), vertices=new Set()
  for(const [i,[x,y]] of boundary.entries()){
    const vertex=y*w+x
    const closes=i===boundary.length-1&&i>=3&&x===boundary[0][0]&&y===boundary[0][1]
    if(x<0||y<0||x>=w||y>=h||(vertices.has(vertex)&&!closes))return {reason:'invalid-boundary'}
    vertices.add(vertex)
  }
  for(let i=1;i<boundary.length;i++){
    let [a,b]=[boundary[i-1],boundary[i]]
    // Canonical endpoint order removes direction-dependent Bresenham tie breaks.
    if(a[0]>b[0]||(a[0]===b[0]&&a[1]>b[1]))[a,b]=[b,a]
    line(...a,...b,(x,y)=>{marks[y*w+x]=1})
  }
  if(marks[start]||marks[negative]||!before.queue.some(i=>marks[i]))return {reason:'invalid-boundary'}
  const masked=Int8Array.from(keys,(value,i)=>marks[i]?-1:value)
  const afterSeen=new Uint8Array(keys.length), after=growRegion(masked,afterSeen,w,h,start)
  if(afterSeen[negative])return {reason:'excluded-reachable'}
  return {...after,seen:afterSeen,barrier:marks}
}

function refinementScope(keys,w,h,start,negative,barrier,protection,without) {
  // Check the guide against all eligible colors, not only the initial seed's
  // family: a different-color bypass must not allow Add onto the rejected side.
  const open=Int8Array.from(keys,(key,i)=>key>=0&&!barrier?.[i]?0:-1)
  if(negative!==undefined&&open[negative]>=0){
    const reached=new Uint8Array(keys.length)
    growRegion(open,reached,w,h,start)
    if(reached[negative])return new Uint8Array(keys.length)
  }
  for(let i=0;i<open.length;i++){
    if(i===negative||protection?.data[i*4+3]||without.data[i*4+3])open[i]=-1
  }
  const allowed=new Uint8Array(keys.length)
  if(open[start]>=0)growRegion(open,allowed,w,h,start)
  return allowed
}

function refinePart(initial,operations,scope,brush=false,colorDraft=null) {
  const {w,h}=initial
  const mask={w,h,data:Buffer.from(initial.data)},blocked=new Set()
  if(colorDraft)for(const [i,allowed] of colorDraft){
    if(mask.data[i*4+3])continue
    if(allowed)mask.data.writeUInt32BE(0xffffffff,i*4)
    else blocked.add(i)
  }
  for(const {mode,points} of operations){
    let covered=0
    const apply=(x,y)=>{
      covered++
      const i=y*w+x, at=i*4
      if(mode==='subtract')mask.data.writeUInt32BE(0,at)
      else if(!mask.data[at+3]){
        if(scope[i])mask.data.writeUInt32BE(0xffffffff,at)
        else blocked.add(i)
      }
    }
    if(brush){
      if(points.some(([x,y])=>x<0||y<0||x>=w||y>=h))return {reason:'invalid-correction'}
      apply(...points[0])
      for(let i=1;i<points.length;i++)line(...points[i-1],...points[i],apply)
    }else{
      if(new Set(points.map(v=>v.join(','))).size<3||points.some(([x,y])=>x<0||y<0||x>w||y>h))
        return {reason:'invalid-correction'}
      const x0=Math.min(...points.map(p=>p[0])),x1=Math.max(...points.map(p=>p[0]))
      const y0=Math.min(...points.map(p=>p[1])),y1=Math.max(...points.map(p=>p[1]))
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(inPolygon(points,x+.5,y+.5))apply(x,y)
    }
    if(!covered)return {reason:'invalid-correction'}
  }
  let addedPixels=0,removedPixels=0
  const queue=[]
  for(let i=0;i<w*h;i++){
    const at=i*4
    if(mask.data[at+3]){
      queue.push(i)
      if(!initial.data[at+3])addedPixels++
    }else if(initial.data[at+3])removedPixels++
  }
  const refinement={operations:operations.length+(colorDraft?1:0),addedPixels,removedPixels,blockedPixels:blocked.size}
  if(!queue.length)return {reason:'empty-refinement',refinement}
  return {mask,queue,refinement,bounds:pixelBounds(mask)}
}

function singleAnchor(c,o,prepared,needScope=false){
  const {p,store}=c
  const {a,layer,raster,composite,without,keys:rawKeys,unsafe:rawUnsafe,material,evidence,visiblePixels}=
    prepared??rasterKeys(c,{...o,mode:'color-family',strictAnchor:true})
  const keys=prepared?rawKeys.slice():rawKeys,unsafe=prepared?rawUnsafe.slice():rawUnsafe
  const {w,h,data}=raster
  const protection=protectedRasterMask(store,a)
  const [nx,ny]=o.exclude??[]
  const negative=o.exclude&&nx>=0&&nx<w&&ny>=0&&ny<h?ny*w+nx:undefined
  const invalidExclude=o.exclude&&(negative===undefined||keys[negative]<0||(nx===o.x&&ny===o.y))
  const limit=o.withinSelection&&a.selection?store.pixels(a,a.selection):null
  if(limit)for(let i=0;i<keys.length;i++)if(limit.data[i*4+3]<128){
    keys[i]=-1;unsafe[i]=-1
  }
  let candidate,mask,region,reason,refinement,brushScope
  if(o.x<0||o.x>=w||o.y<0||o.y>=h)reason='outside-canvas'
  else{
    const start=o.y*w+o.x,key=keys[start]
    if(invalidExclude)reason='invalid-exclude'
    else if(o.boundary&&!o.exclude)reason='invalid-boundary'
    else if(o.withinSelection&&(!limit||limit.data[start*4+3]<128))reason='outside-selection'
    else if(key<0)reason=unsafe[start]>=0?'ambiguous-neighbor':'background'
    else{
      const {queue,bounds,seen,barrier,reason:guideReason}=guidedRegion(keys,w,h,start,negative,o.boundary)
      if(guideReason)reason=guideReason
      else if(protection&&queue.some(i=>protection.data[i*4+3]))reason='protected-boundary'
      else if(queue.length<3)reason='too-small'
      else if(queue.length===visiblePixels||queue.length>Math.max(64,visiblePixels*.6))reason='broad-region'
      else if(queue.some(i=>{
        const x=i%w,y=(i-x)/w
        return without.data[i*4+3]||(x>0&&unsafe[i-1]===key)||(x+1<w&&unsafe[i+1]===key)||
          (y>0&&unsafe[i-w]===key)||(y+1<h&&unsafe[i+w]===key)
      })||narrowJoin(queue,seen,w,h))reason='ambiguous-neighbor'
      else{
        mask=bitmap(w,h)
        for(const i of queue)mask.data.writeUInt32BE(0xffffffff,i*4)
        const examples=o.useExamples&&material==='unknown'&&queue.length>=8 ? sampleCandidates(p,a,layer):[]
        const found=examples.length ? matchMaterial(materialFeatures(raster,queue,bounds),examples,surroundingColors(raster,queue)):null
        candidate={id:'anchor-'+start,pixels:queue.length,bounds,material,evidence,
          colorFamily:colorFamily(key),sampleColor:hex(data.subarray(start*4,start*4+3)),...found}
        if(o.corrections?.length){
          const scope=o.corrections.some(op=>op.mode==='add')
            ?refinementScope(keys,w,h,start,negative,barrier,protection,without):null
          const revised=refinePart(mask,o.corrections,scope)
          refinement=revised.refinement
          if(revised.reason){
            reason=revised.reason
            candidate=undefined
            mask=undefined
          }else{
            mask=revised.mask
            candidate={...candidate,pixels:revised.queue.length,bounds:revised.bounds}
            if(refinement.addedPixels){
              candidate.material='unknown'
              candidate.evidence='none'
              delete candidate.samples
            }
            region={...candidate,queue:revised.queue}
          }
        }else region={...candidate,queue}
        if(needScope)brushScope=refinementScope(keys,w,h,start,negative,barrier,protection,without)
      }
    }
  }
  const fingerprint=createHash('sha256')
    .update(JSON.stringify([a.id,layer.id,a.selection,o.x,o.y,o.useExamples,reason,candidate,
      ...(o.withinSelection?['within-selection']:[]),
      ...(o.exclude||o.boundary?[{exclude:o.exclude,boundary:o.boundary}]:[]),
      ...(o.corrections?.length?[{corrections:o.corrections,refinement}]:[])]))
    .update(raster.data).update(composite.data).update(without.data)
    .update(protection?.data??Buffer.alloc(0)).update(mask?.data??Buffer.alloc(0)).digest('hex')
  return {a,composite,candidate,region,mask,fingerprint,reason,refinement,brushScope}
}

function anchoredPart(c,o){
  const brush=o.brushCorrections?.length?o.brushCorrections:null
  const swatches=o.addColors?.length?o.addColors.map(value=>value.toLowerCase()):null
  if(!o.additionalAnchors?.length&&!brush&&!swatches)return singleAnchor(c,o)
  const prepared=rasterKeys(c,{...o,mode:'color-family',strictAnchor:true})
  const {a,composite,visiblePixels}=prepared
  const points=[[o.x,o.y],...(o.additionalAnchors??[])],validated=[],anchors=[]
  const mask=bitmap(a.width,a.height), queue=[]
  const scope=brush?.some(op=>op.mode==='add')?new Uint8Array(a.width*a.height):null
  const finish=(extra)=>({
    a,composite,...extra,
    fingerprint:createHash('sha256').update(JSON.stringify([o.layerId,points,o.exclude,o.boundary,o.withinSelection,
      o.useExamples,o.corrections,validated.map(r=>r.fingerprint),extra.reason,extra.failedAnchor,...(brush?[brush,extra.refinement]:[]),...(swatches?[swatches,extra.refinement]:[])]))
      .update(composite.data).update(extra.mask?.data??mask.data).digest('hex'),
  })
  if(o.boundary)return finish({reason:'incompatible-boundary'})
  if(o.corrections?.length||!o.additionalAnchors?.length||(swatches&&(!o.withinSelection||!a.selection)))return finish({reason:'incompatible-refinement'})
  for(const [index,[x,y]] of points.entries()){
    const part=singleAnchor(c,{...o,x,y,useExamples:false},prepared,!!scope)
    validated.push(part)
    const failedAnchor={index,x,y}
    if(!part.candidate)return finish({reason:part.reason,failedAnchor})
    if(part.region.queue.some(i=>mask.data[i*4+3]))return finish({reason:'duplicate-component',failedAnchor})
    for(const i of part.region.queue){mask.data.writeUInt32BE(0xffffffff,i*4);queue.push(i)}
    anchors.push({x,y,pixels:part.candidate.pixels})
    if(scope)for(let i=0;i<scope.length;i++)scope[i]|=part.brushScope[i]
  }
  if(queue.length===visiblePixels||queue.length>Math.max(64,visiblePixels*.6))return finish({reason:'broad-region'})
  const candidate={...validated[0].candidate,pixels:queue.length,bounds:pixelBounds(mask),
    material:'unknown',evidence:'none',colorFamily:null}
  delete candidate.samples
  if(!brush&&!swatches)return finish({candidate,region:{...candidate,queue},mask,anchors})
  let colorDraft=null
  if(swatches){
    const colors=new Set(swatches)
    if(colors.size!==swatches.length)return finish({reason:'invalid-correction'})
    const limit=c.store.pixels(a,a.selection),protection=protectedRasterMask(c.store,a)
    const negative=o.exclude?o.exclude[1]*a.width+o.exclude[0]:-1
    // Exact swatches extend a checked island only inside an explicitly set mask.
    // If the rejected seed is still inside the mask, do not add colors.
    const rejectSide=negative>=0&&limit.data[negative*4+3]>=128
    const eligible=new Int8Array(prepared.keys.length).fill(-1),matched=[]
    for(let i=0;i<prepared.keys.length;i++){
      const at=i*4
      if(limit.data[at+3]<128||!colors.has(hex(prepared.raster.data.subarray(at,at+3))))continue
      matched.push(i)
      if(!rejectSide&&prepared.keys[i]>=0&&!prepared.without.data[at+3]&&!protection?.data[at+3])eligible[i]=0
    }
    const reached=new Uint8Array(eligible.length)
    if(!rejectSide){
      for(const i of queue)eligible[i]=0
      for(const i of queue)if(!reached[i])growRegion(eligible,reached,a.width,a.height,i)
    }
    colorDraft=matched.map(i=>[i,Boolean(reached[i])])
  }
  const revised=refinePart(mask,brush??[],scope,true,colorDraft)
  if(revised.reason)return finish({reason:revised.reason,refinement:revised.refinement})
  if(revised.queue.length===visiblePixels||revised.queue.length>Math.max(64,visiblePixels*.6))
    return finish({reason:'broad-region',refinement:revised.refinement})
  const final={...candidate,pixels:revised.queue.length,bounds:revised.bounds}
  return finish({candidate:final,region:{...final,queue:revised.queue},mask:revised.mask,anchors,refinement:revised.refinement})
}

register('reference_part.preview',
  'Preview one user-anchored, four-connected color family on a static raster layer. Set withinSelection to use the current canvas mask. Optional exclude [x,y] vetoes a connected neighbor; with exclude, boundary is a nonpainting 2–32-point separator. Abstains on blank, protected, broad or ambiguous boundaries. Optional additionalAnchors unions up to five independently safe, distinct islands with one review; cannot combine with a traced boundary or polygon corrections; optional brushCorrections refine only this multi-anchor preview. addColors adds exact opaque swatches connected to a reviewed island inside the existing withinSelection mask. An excluded seed inside that mask blocks color additions. Optional corrections apply ordered add/subtract polygons in preview only. Material is unknown without evidence. No writes or external calls.',
  anchor,anchorExample,(c,o)=>{
    const {composite,candidate,region,mask,fingerprint,reason,refinement,anchors,failedAnchor}=anchoredPart(c,o)
    const data=candidate?renderOverlay(composite,[region],region.id):png(composite).toString('base64')
    return {mimeType:'image/png',data,status:candidate?'candidate':'abstain',fingerprint,
      ...(candidate?{candidate,mask:png(mask).toString('base64')}:{reason}),...(refinement?{refinement}:{}),
      ...(anchors?{anchors}:{}),...(failedAnchor?{failedAnchor}:{})}
  },'read')

register('reference_part.select',
  'Keep the reviewed single or multi-anchor candidate as the new canvas selection, without changing art or training material examples. Optional reviewedMaterial records the human choice in this operation only. Requires preview fingerprint and project version.',
  {...anchor,fingerprint:z.string().regex(/^[a-f0-9]{64}$/),reviewedMaterial:z.enum(supportedVisionMaterials).optional()},
  {...anchorExample,reviewedMaterial:'unknown'},(c,o)=>{
    check(o.expectedVersion!==undefined,'Preview the proposed part before selecting it')
    const {a,mask,candidate,fingerprint,refinement,anchors}=anchoredPart(c,o)
    check(o.fingerprint===fingerprint,'The anchored part changed; preview again','CONFLICT')
    check(candidate,'No safe part candidate at this anchor')
    editable(a)
    a.selection=c.store.put(mask)
    return {...update(a,[]),layerId:o.layerId,candidate,...(refinement?{refinement}:{}),...(anchors?{anchors}:{}),
      ...(o.reviewedMaterial?{reviewedMaterial:o.reviewedMaterial}:{})}
  })

const visionInk=[[226,154,78],[173,170,208],[184,200,218],[106,223,219],[55,145,255],[243,112,159],
  [94,220,94],[195,138,110],[248,196,110],[232,105,91],[235,233,169],[183,139,248],[156,151,163]]
const glyphs=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001',
  '111100111001111','111100111101111','111001010010010','111101111101111','111101111001111']

function numberedSheet(composite,top) {
  const scale=Math.max(1,Math.min(4,Math.floor(135/Math.max(composite.w,composite.h))))
  const w=composite.w*scale,h=composite.h*scale,cellw=Math.max(30,w+12),cellh=h+30
  const out=bitmap(cellw*4,cellh*Math.ceil((top.length+1)/4))
  for(let i=0;i<=top.length;i++){
    const left=(i%4)*cellw, upper=Math.floor(i/4)*cellh
    for(let y=upper+2;y<upper+cellh-2;y++)for(let x=left+2;x<left+cellw-2;x++)
      set(out,x,y,[31,29,38,255])
    const tile=i===0?composite:decode(Buffer.from(renderOverlay(composite,top,top[i-1].id),'base64'))
    blit(out,resize(tile,w,h),left+Math.floor((cellw-w)/2),upper+24)
    for(const [k,digit] of String(i).padStart(2,'0').split('').entries()){
      const bits=glyphs[Number(digit)]
      for(let j=0;j<15;j++)if(bits[j]==='1'){
        const x=left+7+k*10+j%3*2, y=upper+6+Math.floor(j/3)*2
        set(out,x,y,[245,240,229,255]);set(out,x+1,y,[245,240,229,255])
        set(out,x,y+1,[245,240,229,255]);set(out,x+1,y+1,[245,240,229,255])
      }
    }
  }
  return png(out)
}

const labelShape=z.strictObject({number:z.int().min(1).max(16),material:z.enum(supportedVisionMaterials),
  component:z.string().trim().min(1).max(48).optional()})
const stamp=z.string().regex(/^[a-f0-9]{64}$/)
register('material_regions.analysis_packet',
  'Read-only numbered PNG for a vision-capable MCP client: tile 00 is the source, each other tile highlights one deterministic pixel mask. Inspect the image and propose only known region numbers; mark uncertain or mixed regions unknown. No model call happens here.',
  input,example,(c,o)=>{
    const {composite,top,fingerprint,omittedPixels,activeMode}=extract(c,o)
    return {mimeType:'image/png',fileName:'reference-analysis-packet.png',data:numberedSheet(composite,top).toString('base64'),
      fingerprint,omittedPixels,activeMode,allowedMaterials:supportedVisionMaterials,
      regions:top.map(({queue,id,bounds,pixels},i)=>({number:i+1,id,bounds,pixels}))}
  },'read')

register('material_regions.review_labels',
  'Read-only: validate labels supplied by a vision client against the exact analysis packet. Unknown and omitted labels stay unassigned. No label changes a mask, changes pixels, saves an example, or applies a finish.',
  {...input,fingerprint:stamp,labels:z.array(labelShape).max(16)},
  {...example,fingerprint:'0'.repeat(64),labels:[{number:1,material:'unknown'}]},(c,o)=>{
    check(o.expectedVersion!==undefined,'Review labels against the packet version')
    const {composite,top,fingerprint,omittedPixels}=extract(c,o)
    check(o.fingerprint===fingerprint,'The analysis packet changed; regenerate it','CONFLICT')
    const keys=new Map(o.labels.map(x=>[x.number,x]))
    check(keys.size===o.labels.length && [...keys.keys()].every(n=>n<=top.length),'Labels must use distinct numbers from this packet')
    const regions=top.map(({queue,id,bounds,pixels},i)=>{
      const picked=keys.get(i+1)
      return {number:i+1,id,bounds,pixels,material:picked?.material??'unknown',
        ...(picked?.component?{component:picked.component}:{}),evidence:picked?'client-suggestion':'unassigned'}
    })
    const labeled=regions.filter(r=>r.material!=='unknown')
    const colors=new Map(labeled.map(r=>[r.id,visionInk[supportedVisionMaterials.indexOf(r.material)]]))
    return {mimeType:'image/png',fileName:'client-label-review.png',
      data:renderOverlay(composite,top.filter(r=>colors.has(r.id)),undefined,colors),regions,omittedPixels,
      fingerprint,assigned:labeled.length}
  },'read')


const expandShape={...asset,layerId:id,swatches:z.array(rgb).min(1).max(16),
  maxAddedPixels:z.int().min(1).max(4096).default(512)}
const expandExample={assetId:'drawing',layerId:'ink',swatches:['#371712','#4f2c1c'],maxAddedPixels:128}
function reviewedExpansion({p,store},o) {
  const {a,layer}=materialRasterTarget(p,o)
  check(layer.opacity===1&&layer.blend==='normal','Expansion needs a fully opaque normal-blend layer')
  check(a.selection,'Select a starting area first')
  const raw=store.pixels(a,layer.pixels), {w,h}=raw
  const previous=store.pixels(a,a.selection), composite=store.render(a)
  const without=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
  const swatches=[...new Set(o.swatches.map(s=>s.toLowerCase()))].sort()
  const approved=new Set(swatches.map(s=>Number.parseInt(s.slice(1)+'ff',16)))
  const allowed=at=>approved.has(raw.data.readUInt32BE(at)) &&
    composite.data.readUInt32BE(at)===raw.data.readUInt32BE(at) &&
    without.data.readUInt32BE(at)!==raw.data.readUInt32BE(at)
  const seen=new Uint8Array(w*h), queue=[], added=[]
  let selectedBefore=0
  for(let i=0;i<w*h;i++){
    const at=i*4
    if(!previous.data[at+3])continue
    selectedBefore++
    // A selected but unapproved color cannot bridge separate components.
    if(allowed(at)){seen[i]=1;queue.push(i)}
  }
  const seedPixels=queue.length
  const visit=i=>{
    if(seen[i])return
    seen[i]=1
    if(!allowed(i*4))return
    queue.push(i)
    if(!previous.data[i*4+3])added.push(i)
  }
  for(let j=0;j<queue.length&&added.length<=o.maxAddedPixels;j++){
    const i=queue[j],x=i%w
    if(x>0)visit(i-1)
    if(added.length<=o.maxAddedPixels&&x+1<w)visit(i+1)
    if(added.length<=o.maxAddedPixels&&i>=w)visit(i-w)
    if(added.length<=o.maxAddedPixels&&i+w<w*h)visit(i+w)
  }
  const exceedsLimit=added.length>o.maxAddedPixels
  const metrics={selectedBefore,seedPixels,addedPixels:exceedsLimit?0:added.length,
    selectedAfter:selectedBefore+(exceedsLimit?0:added.length),exceedsLimit,maxAddedPixels:o.maxAddedPixels}
  const fingerprint=createHash('sha256')
    .update(JSON.stringify([a.id,layer.id,w,h,swatches,o.maxAddedPixels,metrics]))
    .update(previous.data).update(raw.data).update(composite.data).update(without.data).digest('hex')
  return {a,previous,composite,added:exceedsLimit?[]:added,metrics,fingerprint}
}
register('material_regions.expand_preview',
  'Read-only preview of expanding an existing selection through visible, orthogonally connected pixels of exact reviewed swatches. Teal is current; gold is added. No automatic material recognition. Exceeding the limit yields no partial expansion.',
  expandShape,expandExample,(c,o)=>{
    const {previous,composite,added,metrics,fingerprint}=reviewedExpansion(c,o)
    const visual={...composite,data:Buffer.from(composite.data)}
    const shade=(p,ink)=>{
      for(let k=0;k<3;k++)visual.data[p+k]=Math.round(visual.data[p+k]*.34+ink[k]*.66)
    }
    for(let i=0;i<previous.data.length;i+=4)if(previous.data[i+3]&&composite.data[i+3])shade(i,[72,224,203])
    for(const i of added)shade(i*4,[255,192,68])
    return {mimeType:'image/png',fileName:'reviewed-selection-expansion.png',data:png(visual).toString('base64'),...metrics,fingerprint}
  },'read')
register('material_regions.expand_select',
  'Apply exactly the reviewed expansion to the selection only, with one Undo. Requires preview fingerprint and project version; does not paint or label any pixels.',
  {...expandShape,fingerprint:stamp},expandExample,(c,o)=>{
    check(o.expectedVersion!==undefined,'Preview the selection expansion before applying')
    const {a,previous,added,metrics,fingerprint}=reviewedExpansion(c,o)
    editable(a)
    check(o.fingerprint===fingerprint,'The selection expansion changed; preview again','CONFLICT')
    check(!metrics.exceedsLimit,'Too many pixels to add; refine the selection or reviewed colors')
    check(added.length>0,'No matching pixels to add')
    const mask={...previous,data:Buffer.from(previous.data)}
    for(const i of added)mask.data.writeUInt32BE(0xffffffff,i*4)
    a.selection=c.store.put(mask)
    return {...update(a,[]),...metrics}
  })

// Guided color competition is deliberately separate from anchor-family tools.
// It proposes only sampled, visible, four-connected pixels; it infers no
// material names or semantic parts. Uncertain colors cannot bridge regions.
const guidedShape={...asset,layerId:id,foreground:z.array(point).min(1).max(8),
  background:z.array(point).min(1).max(12),excludeColors:z.array(rgb).max(16).default([]),
  withinSelection:z.boolean().default(false),maxPixels:z.int().min(3).max(8192).default(1024),
  colorRadius:z.int().min(8).max(64).default(48),margin:z.int().min(8).max(32).default(16)}
const guidedExample={assetId:'drawing',layerId:'ink',foreground:[[10,10],[13,10]],background:[[7,10]]}
function competitivePart(c,o){
 const {a,layer,raster,composite,without,keys,visiblePixels}=rasterKeys(c,{...o,mode:'connected',strictAnchor:true})
 const {w,h,data}=raster,protect=protectedRasterMask(c.store,a)
 const limit=o.withinSelection&&a.selection?c.store.pixels(a,a.selection):null
 const eligible=i=>keys[i]>=0&&!without.data[i*4+3]&&!protect?.data[i*4+3]&&(!o.withinSelection||limit?.data[i*4+3]>=128)
 const at=([x,y])=>x>=0&&x<w&&y>=0&&y<h?y*w+x:-1
 const excluded=new Set(o.excludeColors.map(x=>x.toLowerCase()))
 const mask=bitmap(w,h)
 const complete=(extra)=>({...extra,a,composite,mask,
   fingerprint:createHash('sha256').update(JSON.stringify([a.id,layer.id,a.selection,o.foreground,o.background,[...excluded].sort(),
     o.withinSelection,o.maxPixels,o.colorRadius,o.margin,extra.reason,extra.candidate,extra.metrics]))
     .update(raster.data).update(composite.data).update(without.data).update(protect?.data??Buffer.alloc(0)).update(mask.data).digest('hex')})
 const fg=o.foreground.map(at),bg=o.background.map(at)
 // Negative seeds may sit outside the working selection to teach a confusable color.
 // They still must be opaque, genuinely visible source pixels.
 if(fg.some(i=>i<0||!eligible(i)||excluded.has(hex(data.subarray(i*4,i*4+3))))||
    bg.some(i=>i<0||keys[i]<0||without.data[i*4+3]||protect?.data[i*4+3])||
    new Set([...fg,...bg]).size!==fg.length+bg.length)return complete({reason:'invalid-seeds'})
 const dist=(i,j)=>{const a=i*4,b=j*4;return Math.hypot(data[a]-data[b],data[a+1]-data[b+1],data[a+2]-data[b+2])}
 // If a selected tone is also demonstrated as a negative (or too close), ask
 // for better anchors rather than drawing an arbitrary cut through shared ink.
 if(fg.some(i=>bg.some(j=>dist(i,j)<o.margin)))return complete({reason:'conflicting-seed-colors'})
 const allowed=new Int8Array(w*h).fill(-1),uncertain=new Uint8Array(w*h)
 let excludedPixels=0,ambiguousPixels=0
 for(let i=0;i<allowed.length;i++){
  if(!eligible(i))continue
  if(excluded.has(hex(data.subarray(i*4,i*4+3)))){excludedPixels++;continue}
  let f=Infinity,b=Infinity
  for(const j of fg)f=Math.min(f,dist(i,j))
  for(const j of bg)b=Math.min(b,dist(i,j))
  if(f<=o.colorRadius&&b-f>=o.margin)allowed[i]=0
  else if(f<=o.colorRadius&&Math.abs(b-f)<o.margin){uncertain[i]=1;ambiguousPixels++}
 }
 const seen=new Uint8Array(w*h),queue=[]
 for(const start of fg){
  if(allowed[start]!==0)return complete({reason:'uncertain-seed'})
  if(!seen[start])queue.push(...growRegion(allowed,seen,w,h,start).queue)
 }
 const metrics={proposedPixels:queue.length,ambiguousPixels,excludedPixels,maxPixels:o.maxPixels}
 if(queue.length<3)return complete({reason:'too-small',metrics})
 if(queue.length>o.maxPixels||queue.length===visiblePixels||queue.length>Math.max(64,visiblePixels*.6))
  return complete({reason:'broad-region',metrics})
 if(narrowJoin(queue,seen,w,h))return complete({reason:'ambiguous-neighbor',metrics})
 let uncertainBorder=0
 for(let i=0;i<uncertain.length;i++)if(uncertain[i]){
  const x=i%w,y=(i-x)/w
  if((x>0&&seen[i-1])||(x+1<w&&seen[i+1])||(y>0&&seen[i-w])||(y+1<h&&seen[i+w]))uncertainBorder++
 }
 metrics.uncertainBorder=uncertainBorder
 // A wide unresolved touching boundary is not an actionable part. A few
 // omitted pixels can be reviewed and deliberately added using the old tools.
 if(uncertainBorder>Math.max(8,Math.ceil(queue.length*.18)))return complete({reason:'uncertain-boundary',metrics})
 for(const i of queue)mask.data.writeUInt32BE(0xffffffff,i*4)
 const candidate={id:'guided-part',pixels:queue.length,bounds:pixelBounds(mask),material:'unknown',evidence:'user-guided-colors'}
 return complete({candidate,region:{...candidate,queue},metrics})
}
register('reference_guided.preview',
 'Experimental read-only guided color competition on a static raster; independent reference tests found low recall. Provide positive and negative pixel seeds, optional excluded swatches or existing selection bounds. Uncertain colors do not bridge regions; conflicting seeds or broad/uncertain candidates abstain. Returns a proposed mask, not material recognition.',guidedShape,guidedExample,(c,o)=>{
 const {composite,mask,candidate,region,fingerprint,reason,metrics}=competitivePart(c,o)
 return {mimeType:'image/png',data:candidate?renderOverlay(composite,[region],region.id):png(composite).toString('base64'),
  status:candidate?'candidate':'abstain',fingerprint,...(candidate?{candidate,mask:png(mask).toString('base64')}:{reason}),...(metrics?{metrics}:{})}
},'read')
register('reference_guided.select',
 'Replace selection with the reviewed guided candidate. Requires matching preview fingerprint and project version. Never paints any pixels, edits a layer, or labels a material.',
 {...guidedShape,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},guidedExample,(c,o)=>{
 check(o.expectedVersion!==undefined,'Preview guided selection first')
 const {a,candidate,mask,fingerprint,metrics}=competitivePart(c,o)
 check(o.fingerprint===fingerprint,'The guided candidate changed; preview again','CONFLICT')
 check(candidate,'No safe guided candidate')
 editable(a);a.selection=c.store.put(mask)
 return {...update(a,[]),layerId:o.layerId,candidate,metrics}
})
