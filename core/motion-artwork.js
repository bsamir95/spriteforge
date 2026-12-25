// Optional authored hybrid channels for an exact-rig motion pack. This is
// a copy of reviewed local raster cels, not a redraw or a prop/rig generator.
import { id, z } from './registry.js'
import { check } from './raster.js'
import { editable, findLayer } from './store.js'
import { orderedLayers } from './layer-placement.js'

export const motionArtworkSchema=z.strictObject({
  layerPairs:z.array(z.strictObject({sourceLayerId:id,targetLayerId:id})).min(1).max(256),
  copyLayerOrder:z.boolean().default(false),
}).optional()
const own=(o,k)=>Object.hasOwn(o,k)
const supported=new Set(['pixels','celLink','x','y','opacity'])
const ordered=(a,f)=>orderedLayers(a.layers,f.layerOrder).map(l=>l.id)
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function compatible(a,l){
  return !l.vector&&!l.attachment&&!l.nativeContour&&
    !a.layers.some(child=>child.attachment?.parentId===l.id)&&
    !a.rigs?.some(r=>r.layers.includes(l.id))
}

export function prepareMotionArtwork(ctx,source,target,options) {
  check(!target.protectedRegions?.length,'Hybrid artwork requires an independent target without protected regions')
  const {layerPairs,copyLayerOrder}=options
  const targetIds=new Set(layerPairs.map(p=>p.targetLayerId)),sourceIds=new Set(layerPairs.map(p=>p.sourceLayerId))
  check(targetIds.size===layerPairs.length&&sourceIds.size===layerPairs.length,'Artwork layer pairs must be one-to-one')
  const complete=targetIds.size===target.layers.length&&sourceIds.size===source.layers.length
  check(!copyLayerOrder||complete,'Copying donor layer order requires a complete one-to-one mapping of all source and target layers')
  const mapIds=new Map(layerPairs.map(p=>[p.sourceLayerId,p.targetLayerId]))
  const pairs=layerPairs.map(({sourceLayerId,targetLayerId})=>{
    const art=findLayer(source,sourceLayerId),dest=findLayer(target,targetLayerId)
    editable(target,dest)
    check(compatible(source,art)&&compatible(target,dest),'Artwork requires raster layers without meshes, legacy joints, native contours or sockets: '+dest.name)
    // The target's base metadata is never edited. Its base opacity and visible
    // flag must already support exactly the source frame-local opacity keys.
    check(['x','y','mask','visible','opacity','blend'].every(k=>art[k]===dest[k]),'Artwork requires identical base placement, visibility, opacity, blend and mask: '+dest.name)
    const x=source.skeleton.bindings.find(b=>b.layerId===art.id),y=target.skeleton.bindings.find(b=>b.layerId===dest.id)
    check(!x&&!y||x&&y&&!x.mesh&&!y.mesh&&x.boneId===y.boneId&&same(x.pivot,y.pivot),
      'Artwork requires identical rigid binding and pivot or two unbound layers: '+dest.name)
    return {art,dest}
  })
  const allowed=ctx.p.style.locked?new Set(ctx.p.style.palette.map(c=>parseInt(c.slice(1),16))):null
  const checkedPixels=new Set()
  const summary={layerPairs:structuredClone(layerPairs),copyLayerOrder,completeMapping:complete,
    copiedPixels:'donor-frame-or-base',copiedPlacement:'donor-frame-x-y-opacity',
    explicitFrameCels:0,baseFallbackCels:0,detachedSourceCelLinks:0}
  return {summary,sourceIds,
    copy(sourceFrame, targetFrame){
      for(const {art,dest} of pairs){
        const over=sourceFrame.overrides[art.id]??{}
        check(Object.keys(over).every(k=>supported.has(k)),'Unsupported donor frame artwork channel: '+art.name)
        check(['x','y'].every(k=>!own(over,k)||Number.isInteger(over[k]))&&
          (!own(over,'opacity')||Number.isFinite(over.opacity)&&over.opacity>=0&&over.opacity<=1),
          'Invalid donor frame placement: '+art.name)
        const pixels=over.pixels??art.pixels
        if(!checkedPixels.has(pixels)){
          const data=ctx.store.pixels(source,pixels).data
          if(allowed)for(let i=0;i<data.length;i+=4)
            check(!data[i+3]||allowed.has(data[i]<<16|data[i+1]<<8|data[i+2]),'Donor cel contains colors outside the locked palette')
          checkedPixels.add(pixels)
        }
        if(over.pixels!==undefined)summary.explicitFrameCels++
        else summary.baseFallbackCels++
        if(over.celLink!==undefined)summary.detachedSourceCelLinks++
        const cel={pixels}
        for(const k of ['x','y','opacity'])if(own(over,k))cel[k]=over[k]
        targetFrame.overrides[dest.id]=cel
      }
      // Use the donor's evaluated effective order (even when there is no
      // explicit order key), not a subset that could reorder target-only art.
      if(copyLayerOrder)targetFrame.layerOrder=ordered(source,sourceFrame).map(id=>mapIds.get(id))
    },
    warnings(){
      const result=[]
      if(!complete)result.push('partial-artwork-transfer')
      if(!copyLayerOrder)result.push('donor-layer-order-not-copied')
      return result
    },
  }
}
