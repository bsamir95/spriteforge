import { createHash } from 'node:crypto'
import { asset, id, register, rgb, update, z } from './registry.js'
import { bitmap, blit, check, decode, hex, png, resize, set } from './raster.js'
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
function extract({ p,store },o) {
  const {a,layer}=materialRasterTarget(p,o)
  const raster=store.pixels(a,layer.pixels), composite=store.render(a)
  const {w,h,data}=raster
  const producerKind=nativeLayerMaterial(a,layer)
  const material=producerKind ? (['unassigned','mixed'].includes(producerKind)?'unknown':producerKind) :
    (layer.nativeMaterial?'unknown':suggestedMaterial(layer.name))
  const evidence=material==='unknown'?'none':producerKind?'generator-material':'layer-name'
  const activeMode=o.mode==='auto' ? (material==='unknown'?'color-family':'connected') : o.mode
  // An occluded pixel, or one exactly matching what's underneath, contributes
  // nothing to the shown sprite; don't highlight the unrelated top-layer art.
  const without=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
  const keys=new Int8Array(w*h).fill(-1)
  let visiblePixels=0,nonContributingPixels=0
  for(let i=0;i<keys.length;i++) {
    const at=4*i
    if(data[at+3]<128) continue
    if(composite.data.readUInt32BE(at)===without.data.readUInt32BE(at)){nonContributingPixels++;continue}
    keys[i]=activeMode==='connected' ? 0 : family(data.subarray(at,at+3))
    visiblePixels++
  }
  const seen=new Uint8Array(keys.length), regions=[]
  let total=0, smallPixels=0
  for(let i=0;i<keys.length;i++){
    if(seen[i]||keys[i]<0) continue
    seen[i]=1
    const queue=[i], key=keys[i]
    let x0=w,y0=h,x1=0,y1=0
    const visit=n=>{
      if(!seen[n]&&keys[n]===key){ seen[n]=1; queue.push(n) }
    }
    for(let j=0;j<queue.length;j++){
      const n=queue[j], x=n%w, y=(n-x)/w
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
      if(x>0)visit(n-1)
      if(x+1<w)visit(n+1)
      if(y>0)visit(n-w)
      if(y+1<h)visit(n+w)
    }
    total++
    if(queue.length<3){smallPixels+=queue.length;continue}
    regions.push({ id:'region-'+i,queue,pixels:queue.length,material,
      evidence,
      colorFamily:activeMode==='connected'?null:(key>=12?'muted-'+hues[key-12]:hues[key]??['dark-neutral','mid-neutral','light-neutral'][key-8]),
      sampleColor:hex(data.subarray(i*4,i*4+3)),bounds:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1} })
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
