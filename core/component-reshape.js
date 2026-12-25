import { createHash } from 'node:crypto'
import { asset, id, int, register, result, tools, z } from './registry.js'
import { bitmap, bounds, check, png } from './raster.js'
import { findAsset, findLayer } from './store.js'
import { materialRasterTarget } from './material-samples.js'
import { protectedRasterMask } from './protected-regions.js'

const shape={...asset,layerId:id,axis:z.enum(['x','y']),seam:int(0,255),amount:int(1,8),anchor:z.enum(['start','center']).default('start')}
const example={assetId:'cabinet',layerId:'drawer',axis:'x',seam:13,amount:3}
const encode=image=>png(image).toString('base64')

// Pure geometry shared by direct layer reshapes and static reference extraction.
export function planReshapePixels({raw,selection,protectedMask,others,overlapError='The reshape would overlap another layer'},o) {
  const {w,h}=raw
  const owned=bitmap(w,h), finalMask=bitmap(w,h), writes=[], clears=[]
  const along=i=>o.axis==='x'?i%w:Math.floor(i/w)
  const delta=o.axis==='x'?1:w
  const limit=o.axis==='x'?w:h
  const selected=at=>selection.data[at+3]>=128&&raw.data[at+3]>0
  const occupied=new Uint8Array(limit)
  let min=limit,max=-1,addedPixels=0,movedPixels=0
  for(let i=0;i<w*h;i++){
    const at=i*4
    if(!selected(at))continue
    const v=along(i)
    min=Math.min(v,min);max=Math.max(v,max);occupied[v]=1
    owned.data.writeUInt32BE(0xffffffff,at)
  }
  check(max>=0,'No component pixels are selected on this layer')
  const centered=o.anchor==='center', mirrored=min+max-o.seam
  // A genuinely one-pixel-wide selection has one center seam, not two.
  // Repeat it symmetrically without moving its original texels. The existing
  // distinct-seam rules stay unchanged for every wider component.
  const singleCenter=centered&&min===max&&o.seam===min
  if(centered){
    check(singleCenter||o.seam>=min&&o.seam<mirrored&&mirrored<=max&&occupied[o.seam]&&occupied[mirrored],
      'Place the first seam on the leading half so both mirrored seams cross the selected component')
    check(occupied.subarray(o.seam,mirrored+1).every(Boolean),
      'The centered reshape seams cannot span an empty band')
  }else check(o.seam>=min&&o.seam<max&&occupied[o.seam],
    'Place the seam on an occupied column or row before the trailing edge of the selected component')
  const movement=v=>centered?(v<o.seam?-1:v>mirrored?1:0):(v>o.seam?1:0)
  const cutSide=v=>centered?(v===o.seam?-1:v===mirrored?1:0):(v===o.seam?1:0)
  const write=(i,v,shift)=>{
    check(v+shift>=0&&v+shift<limit,'The reshaped component would leave the canvas')
    writes.push([i,i+shift*delta])
  }
  for(let i=0;i<w*h;i++){
    const at=i*4
    if(!selected(at))continue
    const v=along(i), side=movement(v)
    if(side){
      check(!protectedMask?.data[at+3],'The reshape would move a protected pixel')
      check(!others.data[at+3],'The reshape would move pixels overlapping another layer')
      write(i,v,side*o.amount)
      clears.push(at)
      movedPixels++
    }else{
      finalMask.data.writeUInt32BE(0xffffffff,at)
      const cut=cutSide(v)
      if(cut){
        check(!others.data[at+3],'The reshape seam overlaps another layer')
        const directions=singleCenter?[-1,1]:[cut]
        for(const direction of directions)for(let n=1;n<=o.amount;n++){
          write(i,v,direction*n);addedPixels++
        }
      }
    }
  }
  for(const [,i] of writes){
    const at=i*4
    check(!protectedMask?.data[at+3],'The reshape would enter a protected area')
    check(!others.data[at+3],overlapError)
    check(!raw.data[at+3]||(selected(at)&&movement(along(i))),
      'The reshape would overlap pixels outside the selected component')
  }
  const replacement={...raw,data:Buffer.from(raw.data)}
  for(const at of clears)replacement.data.writeUInt32BE(0,at)
  for(const [from,to] of writes){
    const at=to*4
    replacement.data.writeUInt32BE(raw.data.readUInt32BE(from*4),at)
    finalMask.data.writeUInt32BE(0xffffffff,at)
  }
  return {replacement,finalMask,metrics:{addedPixels,movedPixels,
    beforeBounds:bounds(owned),afterBounds:bounds(finalMask),...(centered?{seams:[o.seam,mirrored]}:{})}}
}

export function countChangedPixels(before,after) {
  let changedPixels=0
  for(let at=0;at<before.data.length;at+=4)
    if(before.data.readUInt32BE(at)!==after.data.readUInt32BE(at))changedPixels++
  return changedPixels
}

function plan({p,store},o) {
  const {a,layer}=materialRasterTarget(p,o)
  check(layer.opacity===1&&layer.blend==='normal','Reshape needs a fully opaque normal-blend layer')
  check(a.selection,'Select a component on the canvas first')
  const raw=store.pixels(a,layer.pixels),{w,h}=raw
  const selection=store.pixels(a,a.selection), protectedMask=protectedRasterMask(store,a)
  const before=store.render(a)
  const others=store.render(a,0,undefined,new Map([[layer.id,bitmap(w,h)]]))
  const geometry=planReshapePixels({raw,selection,protectedMask,others},o)
  const {replacement,finalMask}=geometry
  const after=store.render(a,0,undefined,new Map([[layer.id,replacement]]))
  const metrics={...geometry.metrics,changedPixels:countChangedPixels(before,after)}
  check(metrics.changedPixels>0,'The component would not visibly change')
  const fingerprint=createHash('sha256')
    .update(JSON.stringify([a.id,layer.id,a.selection,a.protectedRegions,o.axis,o.seam,o.amount,metrics]))
    .update(raw.data).update(before.data).update(others.data).update(after.data)
    .digest('hex')
  return {a,layer,before,after,replacement,finalMask,metrics,fingerprint}
}
register('component_reshape.preview',
  'Preview a local pixel-perfect expansion of an explicitly selected component. Repeat the absolute zero-based seam column (x) or row (y), keeping the leading edge fixed by default. With anchor=center, the seam is mirrored around the selected bounds, the middle remains fixed, and amount applies per side. No edits or inference.',
  shape,example,(c,o)=>{
    const {before,after,metrics,fingerprint}=plan(c,o)
    return {mimeType:'image/png',before:encode(before),after:encode(after),metrics,fingerprint}
  },'read')
register('component_reshape.apply',
  'Keep a reviewed component expansion as an editable copy in one Undo. Requires its fingerprint and project version. Original artwork and protected areas stay unchanged.',
  {...shape,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)},example,(c,o)=>{
    check(o.expectedVersion!==undefined,'Preview the component reshape before saving')
    const {a,layer,replacement,finalMask,metrics,fingerprint}=plan(c,o)
    check(o.fingerprint===fingerprint,'The component or selection changed; preview again','CONFLICT')
    const {assetId}=tools.get('asset.duplicate').run(c,{assetId:a.id,name:a.name.slice(0,72)+' · reshape'})
    const copy=findAsset(c.p,assetId)
    findLayer(copy,layer.id).pixels=c.store.put(replacement)
    copy.selection=c.store.put(finalMask)
    return {...result(copy,[layer.id]),layerId:layer.id,metrics}
  })
