import {createHash} from 'node:crypto'
import {asset,id,int,label,register,result,tools,z} from './registry.js'
import {bounds,check,png} from './raster.js'
import {findAsset,uid} from './store.js'
import {orderedLayers} from './layer-placement.js'
import {protectedRasterMask} from './protected-regions.js'

const shape={...asset,sourceAssetId:id,layerIds:z.array(id).min(1).max(8),dx:int(-256,256),dy:int(-256,256),
 insertIndex:int(0,24).optional(),name:label.optional()}
const example={assetId:'tree',sourceAssetId:'tree',layerIds:['bough','leaves'],dx:8,dy:-4,name:'Tree with another branch'}
const stamp=z.string().regex(/^[a-f0-9]{64}$/)
const encode=image=>png(image).toString('base64')
function staticAsset(a){
 check(a.width<=256&&a.height<=256&&a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&!a.styleFamily&&!a.directionSet&&!a.sceneStage&&!a.grid&&!a.tileset&&
 !Object.keys(a.frames[0].overrides??{}).length&&!a.layers.some(l=>l.mask||l.vector||l.attachment||l.blend!=='normal'||!Number.isInteger(l.x)||!Number.isInteger(l.y)),
 'Component assembly needs an unrigged static normal-blend raster asset, max 256px, with no layer masks, attachments or frame transforms')
}
function plan(c,o){
 check(o.expectedVersion!==undefined,'Pin the current project version before assembling layers')
 const {store,p,row}=c,a=findAsset(p,o.assetId),source=findAsset(p,o.sourceAssetId)
 staticAsset(a);staticAsset(source)
 check(a.width===source.width&&a.height===source.height,'Source and destination must share exact native canvas dimensions; no scaling')
 for(const field of ['pixelScale','worldScale','tileSize','perspective'])check(a[field]===undefined||source[field]===undefined||a[field]===source[field],
  'Source and destination must share native pixel/world scale and perspective')
 const targetOrder=orderedLayers(a.layers,a.frames[0].layerOrder)
 const sourceOrder=orderedLayers(source.layers,source.frames[0].layerOrder)
 const chosenSet=new Set(o.layerIds)
 check(chosenSet.size===o.layerIds.length,'Choose each source layer only once')
 const chosen=sourceOrder.filter(l=>chosenSet.has(l.id))
 check(chosen.length===o.layerIds.length,'A requested source layer does not exist')
 const index=o.insertIndex??targetOrder.length
 check(index<=targetOrder.length&&targetOrder.length+chosen.length<=24,'Choose a valid insertion index; assembled drafts can have at most 24 layers')
 const locked=p.style.locked?new Set(p.style.palette.map(c=>c.toLowerCase())):null
 const usedIds=new Set(targetOrder.map(l=>l.id)),usedNames=new Set(targetOrder.map(l=>l.name.toLowerCase()))
 const placements=[],copies=[]
 for(const [i,l] of chosen.entries()){
  check(l.visible&&l.opacity>0,'Choose visible source layers with positive opacity')
  const image=store.pixels(source,l.pixels),b=bounds(image)
  check(b&&image.w===a.width&&image.h===a.height,'Choose a nonempty canvas-size native raster layer')
  const x=l.x+o.dx,y=l.y+o.dy
  check(b.x+l.x>=0&&b.y+l.y>=0&&b.x+l.x+b.w<=source.width&&b.y+l.y+b.h<=source.height,
    'The source layer is already clipped')
  check(b.x+x>=0&&b.y+y>=0&&b.x+x+b.w<=a.width&&b.y+y+b.h<=a.height,'A translated component would leave the destination canvas')
  if(locked)for(let at=0;at<image.data.length;at+=4)if(image.data[at+3]){
   check(locked.has('#'+image.data.subarray(at,at+3).toString('hex')),'All copied nontransparent pixels must match the locked project palette')
  }
  let provisional='assembly-preview-'+i
  while(usedIds.has(provisional))provisional+='x'
  usedIds.add(provisional)
  const base=l.name.slice(0,79)+' copy'
  let name=base,n=2
  while(usedNames.has(name.toLowerCase()))name=base+' '+n++
  usedNames.add(name.toLowerCase())
  // Pixel blob, raw alpha, opacity and orientation are preserved; only integer
  // placement and independent layer identity change on the new draft.
  copies.push({...structuredClone(l),id:provisional,name,x,y,locked:false})
  placements.push({sourceLayerId:l.id,name,index:index+i,x,y,sourceBounds:b,destinationBounds:{x:b.x+x,y:b.y+y,w:b.w,h:b.h},opacity:l.opacity})
 }
 const trial={...structuredClone(a),layers:targetOrder.map(l=>structuredClone(l))}
 trial.layers.splice(index,0,...copies)
 delete trial.frames[0].layerOrder
 const before=store.render(a),after=store.render(trial),guard=protectedRasterMask(store,a)
 let changedPixels=0
 for(let at=0;at<before.data.length;at+=4)if(before.data.readUInt32BE(at)!==after.data.readUInt32BE(at)){
  check(!guard?.data[at+3],'Assembly would change a protected destination pixel');changedPixels++
 }
 check(changedPixels>0,'The copied group would not visibly change the destination')
 const metrics={copiedLayers:copies.length,changedPixels,layerCount:trial.layers.length,insertIndex:index,dx:o.dx,dy:o.dy,metadataReviewRequired:true}
 const fingerprint=createHash('sha256').update(JSON.stringify(['component-assembly-v1',row.version,a.id,source.id,o.name??null,
 o.layerIds,o.dx,o.dy,index,placements,a.protectedRegions,p.style.locked,p.style.palette,
 targetOrder,chosen,metrics])).update(before.data).update(after.data).digest('hex')
 return {a,source,trial,copies,placements,before,after,metrics,fingerprint}
}
register('component_assembly.preview',
 'Read-only preview of copying a group of explicitly named editable raster layers from the same or another same-size native asset into a new draft. Integer translation only, preserves the source stack order and exact pixels. No clipping, rescaling, flattening, palette changes or protected destination edits. Pivot and collision remain unchanged and need review after structural changes.',
 shape,example,(c,o)=>{
  const r=plan(c,o)
  return {mimeType:'image/png',before:encode(r.before),after:encode(r.after),fingerprint:r.fingerprint,metrics:r.metrics,placements:r.placements,
    sourceAssetId:r.source.id,targetAssetId:r.a.id,reviewedVersion:c.row.version,pivot:r.a.pivot,anchor:r.a.anchor,collision:r.a.collision}
 },'read')
register('component_assembly.apply',
 'Save the exact current preview as one editable draft in one Undo. Requires reviewed fingerprint and expectedVersion. Source and target originals remain unchanged. Appended native layers have independent IDs; no automatic pivot/collision adjustment.',
 {...shape,fingerprint:stamp}, {...example,fingerprint:'0'.repeat(64)},(c,o)=>{
  const r=plan(c,o)
  check(o.fingerprint===r.fingerprint,'Component assembly changed; preview it again','CONFLICT')
  const {assetId}=tools.get('asset.duplicate').run(c,{assetId:r.a.id,name:o.name??r.a.name.slice(0,74)+' · assembly'})
  const copy=findAsset(c.p,assetId),mapping=new Map(r.copies.map(l=>[l.id,uid()]))
  copy.layers=r.trial.layers.map(l=>({...structuredClone(l),id:mapping.get(l.id)??l.id}))
  delete copy.frames[0].layerOrder
  copy.references=[...new Set([r.a.id,r.source.id])]
  copy.source='Component assembly'
  check(c.store.render(copy).data.equals(r.after.data),'Assembled layer order differs from the reviewed preview')
  return {...result(copy,[...mapping.values()]),metrics:r.metrics,placements:r.placements.map((p,i)=>({...p,layerId:mapping.get(r.copies[i].id)})),
   sourceAssetId:r.source.id,targetAssetId:r.a.id,reviewedFingerprint:r.fingerprint}
 })
