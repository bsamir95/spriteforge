import { createHash } from 'node:crypto'
import { asset, id, register, update, z } from './registry.js'
import { check } from './raster.js'
import { editable, findAsset, findLayer, uid } from './store.js'
import { materialNames } from './material-finish.js'

const exampleMaterials=[...materialNames,'other']
const exampleSchema=z.object({
  id, layerId:id, material:z.enum(exampleMaterials),
  sourcePixels:z.string().regex(/^[a-f0-9]{64}$/), signature:z.string().regex(/^[a-f0-9]{64}$/),
  pixels:z.int().min(8).max(65536),
  bounds:z.object({x:z.int().min(0),y:z.int().min(0),w:z.int().min(1),h:z.int().min(1)}),
  feature:z.array(z.number().min(0).max(1)).length(9),
  context:z.array(z.number().min(0).max(1)).length(4).optional(),
})
const exampleData=z.array(exampleSchema).max(8)
const safeSamples=a=>exampleData.safeParse(a.materialExamples??[]).data??[]
const redact=({feature,context,signature,sourcePixels,...visible})=>visible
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

function root(p,a) {
  const seen=new Set()
  while(a.source==='Duplicate' && a.references?.length===1 && !seen.has(a.id) && p.assets[a.references[0]]) {
    seen.add(a.id)
    a=p.assets[a.references[0]]
  }
  return a.id
}

export function sampleCandidates(p,asset,layer) {
  const origin=root(p,asset), rows=[]
  for(const source of Object.values(p.assets)) {
    const sourceRoot=root(p,source)
    if(sourceRoot===origin) continue
    for(const rec of safeSamples(source)) {
      // Ignore carried snapshots whose layer was removed and exact source pixel reuse.
      if(rec.sourcePixels===layer.pixels || !source.layers.some(l=>l.id===rec.layerId)) continue
      if(rows.length>=128) return rows
      rows.push({...rec,assetId:source.id,origin:sourceRoot})
    }
  }
  return rows
}
const weights=[.18,.18,.18,.16,.09,.08,.06,.04,.03]
const distance=(a,b)=>a.reduce((sum,x,i)=>sum+Math.abs(x-b[i])*weights[i],0)
export function matchMaterial(feature,rows,context) {
  const ranked=[]
  for(const material of materialNames){
    const roots=new Map(), sourcePixels=new Set()
    const sorted=rows.filter(e=>e.material===material)
      .map(e=>({...e,d:distance(feature,e.feature)})).sort((a,b)=>a.d-b.d || a.id.localeCompare(b.id))
    for(const e of sorted){
      if(roots.has(e.origin)||sourcePixels.has(e.sourcePixels)) continue
      roots.set(e.origin,e);sourcePixels.add(e.sourcePixels)
      if(roots.size===2) break
    }
    if(roots.size) {
      const nearest=[...roots.values()]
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
  asset,{assetId:'drawing'},({p},o)=>({examples:safeSamples(findAsset(p,o.assetId)).map(redact),total:total(p)}),'read')
register('material_samples.add',
  'Record a user-reviewed selection as a local appearance example. Set confirmed only for material labels a user actually reviewed. Does not edit pixels.',
  {...refs,material:z.enum(exampleMaterials),confirmed:z.literal(true)},example,({p,store},o)=>{
    const {a,layer}=materialRasterTarget(p,o)
    editable(a)
    check(o.expectedVersion!==undefined,'Review the current selection before saving an example')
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
    const signature=createHash('sha256').update(layer.pixels).update(JSON.stringify(indices)).digest('hex')
    const samples=safeSamples(a),existing=samples.find(e=>e.signature===signature)
    check(existing||samples.length<8,'This asset already has eight material examples')
    check(existing||total(p)<128,'This project already has 128 material examples')
    const record={id:existing?.id??uid(),layerId:layer.id,material:o.material,sourcePixels:layer.pixels,
      signature, pixels:indices.length,bounds:box,feature:materialFeatures(raster,indices,box),context:surroundingColors(raster,indices)}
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
