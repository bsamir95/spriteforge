import {asset,id,register,update,z} from './registry.js'
import {bitmap,bounds,check,png} from './raster.js'
import {editable,findAsset,uid} from './store.js'

const regionName=z.string().trim().min(1).max(64)
export const protectedRegionsSchema=z.array(z.strictObject({
  id,name:regionName,mask:z.string().regex(/^[a-f0-9]{64}$/),
})).max(8).superRefine((rs,ctx)=>{
  if(new Set(rs.map(r=>r.id)).size!==rs.length||
    new Set(rs.map(r=>r.name.toLowerCase())).size!==rs.length)
    ctx.addIssue({code:'custom',message:'Duplicate protected region'})
})
function target(p,assetId){
  const a=findAsset(p,assetId)
  check(a.width<=256&&a.height<=256&&a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&
    !a.styleFamily&&!a.directionSet&&!a.sceneStage&&!a.grid&&!a.tileset&&!a.layers.some(l=>l.vector||l.attachment),
  'Protected regions require a static raster asset at most 256 pixels per side')
  return a
}
const selected=(data,i)=>data[i+3]>=128
function maskFor(store,a,r){return store.pixels(a,r.mask)}
function regionsFor(store,a){
  return (a.protectedRegions??[]).map(({id,name,mask})=>{
    const image=maskFor(store,a,{mask})
    let pixels=0
    for(let i=0;i<image.data.length;i+=4)if(selected(image.data,i))pixels++
    return {id,name,pixels,bounds:bounds(image)}
  })
}
export function protectedRasterMask(store,a,regionId){
  const all=a.protectedRegions??[]
  const regions=regionId?all.filter(r=>r.id===regionId):all
  check(!regionId||regions.length===1,'Protected region not found','NOT_FOUND')
  if(!regions.length)return null
  const merged=bitmap(a.width,a.height)
  for(const r of regions){
    const {data}=maskFor(store,a,r)
    for(let i=0;i<data.length;i+=4)if(selected(data,i))merged.data.writeUInt32BE(0xffffffff,i)
  }
  return merged
}
const example={assetId:'cottage'}
register('protected_regions.list','List the named protected canvas areas of a static asset.',
  asset,example,({p,store},o)=>({regions:regionsFor(store,findAsset(p,o.assetId))}),'read')
register('protected_regions.save','Store the current canvas selection as a named protected area. Does not change artwork.',
  {...asset,name:regionName},{...example,name:'Roof'},({p,store},o)=>{
    const a=target(p,o.assetId)
    editable(a)
    check(a.selection,'Select a canvas area before saving protection')
    const entries=a.protectedRegions??=[]
    check(entries.length<8,'An asset can have at most eight protected regions')
    check(!entries.some(r=>r.name.toLowerCase()===o.name.toLowerCase()),'Protected region name is already in use')
    const source=store.pixels(a,a.selection), mask=bitmap(a.width,a.height)
    for(let i=0;i<source.data.length;i+=4)if(selected(source.data,i))mask.data.writeUInt32BE(0xffffffff,i)
    check(bounds(mask),'Select at least one pixel before saving protection')
    const regionId=uid()
    entries.push({id:regionId,name:o.name,mask:store.put(mask)})
    return {...update(a,[]),regionId,regions:regionsFor(store,a)}
  })
register('protected_regions.remove','Remove one named protected area. Undo restores it; artwork is unchanged.',
  {...asset,regionId:id},{...example,regionId:'region'},({p,store},o)=>{
    const a=findAsset(p,o.assetId)
    editable(a)
    check(a.protectedRegions?.some(r=>r.id===o.regionId),'Protected region not found','NOT_FOUND')
    a.protectedRegions=a.protectedRegions.filter(r=>r.id!==o.regionId)
    if(!a.protectedRegions.length)delete a.protectedRegions
    return {...update(a,[]),regions:regionsFor(store,a)}
  })
register('protected_regions.preview','Show which canvas pixels are protected in an overlay PNG, without changing selection or artwork.',
  {...asset,regionId:id.optional()},example,({p,store},o)=>{
    const a=target(p,o.assetId), b=store.render(a), mask=protectedRasterMask(store,a,o.regionId)
    if(mask)for(let i=0;i<b.data.length;i+=4)if(selected(mask.data,i)){
      const visible=b.data[i+3]>0
      for(const [k,v] of [70,220,187].entries())b.data[i+k]=visible?Math.round(.32*b.data[i+k]+.68*v):v
      if(!visible)b.data[i+3]=170
    }
    return {mimeType:'image/png',fileName:'protected-regions.png',data:png(b).toString('base64'),regions:regionsFor(store,a)}
  },'read')
