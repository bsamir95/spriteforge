import { createHash } from 'node:crypto'
import { asset, id, register, update, z } from './registry.js'
import { bitmap, check, hex, png } from './raster.js'
import { editable } from './store.js'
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
  const material=suggestedMaterial(layer.name)
  const activeMode=o.mode==='auto' ? (material==='unknown'?'color-family':'connected') : o.mode
  const keys=new Int8Array(w*h).fill(-1)
  let visiblePixels=0
  for(let i=0;i<keys.length;i++) {
    const at=4*i
    if(data[at+3]<128) continue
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
      evidence:material==='unknown'?'none':'layer-name',
      colorFamily:activeMode==='connected'?null:(key>=12?'muted-'+hues[key-12]:hues[key]??['dark-neutral','mid-neutral','light-neutral'][key-8]),
      sampleColor:hex(data.subarray(i*4,i*4+3)),bounds:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1} })
  }
  regions.sort((a,b)=>b.pixels-a.pixels||a.queue[0]-b.queue[0])
  const top=regions.slice(0,16)
  const examples=o.useExamples && material==='unknown' ? sampleCandidates(p,a,layer) : []
  const offers=examples.length ? top.map(r=>{
    const found=r.pixels>=8 ? matchMaterial(materialFeatures(raster,r.queue,r.bounds),examples,surroundingColors(raster,r.queue)) : null
    return found ? {...r,...found} : r
  }) : top
  const fingerprint=createHash('sha256').update(JSON.stringify([a.id,layer.id,layer.name,activeMode,w,h,o.useExamples,
    offers.map(({material,evidence,samples})=>[material,evidence,samples])]))
    .update(raster.data).update(composite.data).digest('hex')
  return {a,composite,top:offers,activeMode,total,visiblePixels,smallPixels,fingerprint,eligibleExamples:examples.length,
    omittedPixels:visiblePixels-top.reduce((n,r)=>n+r.pixels,0)}
}

function renderOverlay(image, top, regionId) {
  const selected = regionId ? top.filter(r=>r.id===regionId) : top
  check(!regionId || selected.length===1,'Choose one of the proposed regions')
  const data=Buffer.from(image.data)
  if(regionId) {
    for(let offset=0;offset<data.length;offset+=4) for(let k=0;k<3;k++) data[offset+k]=Math.round(data[offset+k]*.57)
  }
  for(const r of selected){
    const ink=regionId?overlays[0]:overlays[top.indexOf(r)%overlays.length]
    const opacity=!regionId && r.pixels>image.w*image.h*.35 ? .23 : .67
    for(const i of r.queue) {
      const offset=i*4
      for(let k=0;k<3;k++) data[offset+k]=Math.round(image.data[offset+k]*(1-opacity)+ink[k]*opacity)
    }
  }
  return png({...image,data}).toString('base64')
}

register('material_regions.preview',
  'Read-only region suggestions. An explicit layer label is a hint. Optionally compare against confirmed local material examples; uncertain regions stay unknown. Never changes art.',
  {...input,regionId:id.optional()},example,(c,o)=>{
    const {a,composite,top,activeMode,total,visiblePixels,smallPixels,fingerprint,omittedPixels,eligibleExamples}=extract(c,o)
    return {mimeType:'image/png',fileName:'material-region-preview.png',data:renderOverlay(composite,top,o.regionId),
      regions:top.map(({queue,...meta},i)=>({...meta,color:overlays[i%overlays.length]})),
      activeMode,totalComponents:total,visiblePixels,omittedPixels,smallPixels,fingerprint,eligibleExamples,width:a.width,height:a.height }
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
