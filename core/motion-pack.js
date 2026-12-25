// Copy authored skeletal motion onto a neutral target drawing. Explicit
// optional artwork pairs add supported authored local raster channels; rigs,
// attachments and unrelated action metadata are never copied.
import { asset, edit, frameIndex, id, label, register, z } from './registry.js'
import { bitmap, blit, bounds, check, png } from './raster.js'
import { clipOrder, clipSettings } from './clips.js'
import { validateClips } from './clip-edit.js'
import { rigSignature } from './clip-motion.js'
import { skeletonContacts } from './skeleton.js'
import { motionRetargetSchema, prepareMotionRetarget } from './motion-retarget.js'
import { motionArtworkSchema, prepareMotionArtwork } from './motion-artwork.js'
import { digest, editable, findAsset } from './store.js'

const shape = {
  sourceAssetId: id,
  tags: z.array(label).min(1).max(16),
  targetFrame: frameIndex.default(0),
  retarget: motionRetargetSchema,
  artwork: motionArtworkSchema,
  eventPolicy: z.enum(['block','strip-affected']).default('block'),
}
const example = { assetId:'target', sourceAssetId:'motion-source', tags:['walk','run'], targetFrame:0 }
const token = z.string().regex(/^[a-f0-9]{64}$/)
const directions = new Set(['up','down','left','right','down-left','down-right','up-left','up-right'])
const has = value => Object.keys(value ?? {}).length > 0
const view = a => Object.entries(a.directionSet?.members ?? {}).find(([,id])=>id===a.id)?.[0] ??
  (directions.has(a.generator?.facing) ? a.generator.facing : undefined)
function facing(a, tag) {
  const label = clipSettings(a,tag)?.direction
  const authored = directions.has(label) ? label : undefined
  const linked = view(a)
  check(!(authored && linked && authored !== linked), 'Clip direction disagrees with the asset facing')
  return authored ?? linked ?? 'none'
}
function neutral(frame) {
  return !has(frame.ikTargets) && Object.values(frame.bonePose ?? {}).every(
    p=>[p.x,p.y,p.degrees].every(v=>v===undefined || v===0))
}
function omitted(frames, artwork) {
  const names=new Set()
  for(const f of frames) {
    for(const [layerId,o] of Object.entries(f.overrides ?? {})) {
      if(artwork?.sourceIds.has(layerId)){
        if(o.celLink!==undefined)names.add('donor-cel-link')
        continue
      }
      if(o.pixels!==undefined) names.add('donor-cel-pixels')
      if(o.celLink!==undefined) names.add('donor-cel-link')
      if(Object.keys(o).some(k=>k!=='pixels'&&k!=='celLink')) names.add('donor-layer-placement')
    }
    if(has(f.layerOrder)&&!artwork?.summary.copyLayerOrder) names.add('donor-layer-order')
    if(has(f.rigAngles)) names.add('donor-legacy-rig-angles')
    if(f.gameplay!==undefined) names.add('donor-gameplay')
    if(f.sfx!==undefined) names.add('donor-sfx')
    if(Object.keys(f).some(k=>!['duration','tag','event','overrides','layerOrder','rigAngles','bonePose','ikTargets','gameplay','sfx'].includes(k))) names.add('donor-other-frame-metadata')
  }
  return [...names].sort()
}

function prepare(ctx, target, o) {
  editable(target)
  const source=findAsset(ctx.p,o.sourceAssetId), base=target.frames[o.targetFrame]
  check(!(o.retarget&&o.artwork),'Authored artwork cannot be combined with retargeting')
  check(source.id!==target.id,'Choose a different authored motion source')
  check(source.skeleton && target.skeleton && target.skeleton.bindings.length &&
    (o.retarget||rigSignature(source)===rigSignature(target)),
    'Motion pack requires matching bone geometry, facing and canvas, with bound target artwork')
  check(base && neutral(base),'Choose a neutral target drawing with no active bone displacement, rotation or IK targets')
  check(!target.styleFamily,'Duplicate the linked Style Family view before adding animated clips')
  check(new Set(o.tags).size===o.tags.length,'Choose each motion tag only once')
  check(o.tags.every(tag=>!target.frames.some(f=>f.tag===tag)&&!clipSettings(target,tag)),
    'Choose new clip tags only; motion pack never overwrites existing clips')
  const targetFacing=facing(target,base.tag), specs=[]
  if(o.retarget)check(targetFacing!=='none','Retarget requires a declared directional facing')
  const retarget=o.retarget?prepareMotionRetarget(source,target,o.retarget):null
  const artwork=o.artwork?prepareMotionArtwork(ctx,source,target,o.artwork):null
  let total=0
  for(const tag of o.tags) {
    const sourceOrder=clipOrder(source,tag), settings=clipSettings(source,tag)
    check(sourceOrder.length>0 && sourceOrder.every(i=>source.frames[i]?.tag===tag),'No authored clip: '+tag)
    check(facing(source,tag)===targetFacing,'Motion pack requires matching declared facing: '+tag)
    // First occurrence order, including an intentionally reordered/held clip.
    const unique=[...new Set(sourceOrder)]
    check(unique.length===source.frames.filter(f=>f.tag===tag).length,'Authored order omits clip frames: '+tag)
    const originals=unique.map(i=>source.frames[i])
    check(originals.some(f=>has(f.bonePose)||has(f.ikTargets)),'The source clip has no skeletal motion: '+tag)
    const omittedChannels=omitted(originals,artwork)
    const rasterDependent=omittedChannels.some(n=>['donor-cel-pixels',...(artwork?[]:['donor-cel-link']),'donor-layer-placement','donor-layer-order','donor-legacy-rig-angles'].includes(n))
    // No semantic dependency is inferred from event names. If authored raster
    // channels are omitted, or artwork pairing is incomplete, an event may
    // no longer describe the target drawing. Explicit strip is the only way
    // to accept those events' associated poses without their event metadata.
    const incompleteArtwork=!!artwork&&!artwork.summary.completeMapping
    const eventsAtRisk=(rasterDependent||incompleteArtwork)?sourceOrder.flatMap((sourceIndex,position)=>{
      const event=source.frames[sourceIndex].event
      return event ? [{position,sourceIndex,event}] : []
    }):[]
    specs.push({tag,direction:settings?.direction??'none',loop:settings?.loop??true, sourceOrder,unique,omittedChannels,rasterDependent,eventsAtRisk})
    total+=unique.length
  }
  check(target.frames.length+total<=240,'Motion pack would exceed 240 unique timeline frames')
  const columns=Math.min(5,Math.max(...specs.map(s=>s.sourceOrder.length)))
  const w=target.width*columns,h=target.height*specs.length
  check(w<=4096&&h<=4096&&w*h<=4194304,'Motion pack comparison exceeds the preview pixel budget')
  check(target.width*target.height*Math.max(1,target.layers.length)*(total+1)<=16777216,
    'Motion pack render exceeds the layer-work budget; choose fewer clips')
  const baseOverrides=structuredClone(base.overrides)
  // The same hash is safe to share, but a celLink is live editing state:
  // cloning it would make new frame painting unexpectedly change existing
  // drawings. Like timeline.cel copy, preserve pixels but detach link IDs.
  let targetCelLinksDetached=0
  for(const over of Object.values(baseOverrides)) if(over.celLink!==undefined){
    delete over.celLink;targetCelLinksDetached++
  }
  const oldFrames=target.frames, frames=oldFrames.slice(), clips=target.clips?.slice()??[]
  const rows=specs.map(spec=>{
    const mapped=new Map()
    for(const sourceIndex of spec.unique) {
      const f=source.frames[sourceIndex]
      const n={tag:spec.tag,duration:f.duration,overrides:structuredClone(baseOverrides)}
      if(base.layerOrder!==undefined)n.layerOrder=structuredClone(base.layerOrder)
      if(base.rigAngles!==undefined)n.rigAngles=structuredClone(base.rigAngles)
      if(f.event!==undefined&&!(o.eventPolicy==='strip-affected'&&spec.eventsAtRisk.some(event=>event.sourceIndex===sourceIndex)))n.event=f.event
      if(retarget)Object.assign(n,retarget.transform(f))
      else {
        if(f.bonePose!==undefined)n.bonePose=structuredClone(f.bonePose)
        if(f.ikTargets!==undefined)n.ikTargets=structuredClone(f.ikTargets)
      }
      if(artwork)artwork.copy(f,n)
      mapped.set(sourceIndex,frames.length)
      frames.push(n)
    }
    const destinationOrder=spec.sourceOrder.map(i=>mapped.get(i))
    clips.push({tag:spec.tag,direction:spec.direction,loop:spec.loop,order:destinationOrder})
    const shownCount=Math.min(columns,spec.sourceOrder.length)
    const shown=Array.from({length:shownCount},(_,column)=>{
      const pos=shownCount===1?0:Math.round(column*(spec.sourceOrder.length-1)/(shownCount-1))
      return {index:destinationOrder[pos],sourceIndex:spec.sourceOrder[pos],column}
    })
    return {...spec,destinationOrder,mapped,shown}
  })
  const proposed={...target,frames,clips}
  validateClips(proposed)
  check(bounds(ctx.store.render(target,o.targetFrame)),'The selected target drawing is empty')
  const strip=bitmap(w,h)
  for(const [rowIndex,row] of rows.entries()) {
    const renders=new Map()
    row.frames=[];row.edgeFrames=[];row.blankFrames=[];row.maxContactError=0
    if(retarget)row.maxAlignmentError=0
    for(const [sourceIndex,index] of row.mapped) {
      const f=frames[index], image=ctx.store.render(proposed,index), b=bounds(image)
      renders.set(index,image)
      if(!b)row.blankFrames.push(index)
      else if(b.x===0||b.y===0||b.x+b.w===image.w||b.y+b.h===image.h)row.edgeFrames.push(index)
      row.maxContactError=Math.max(row.maxContactError,...skeletonContacts(target.skeleton,f).map(c=>c.error))
      if(retarget)row.maxAlignmentError=Math.max(row.maxAlignmentError,retarget.alignmentError(f))
      row.frames.push({index,sourceIndex,duration:f.duration,...(f.event!==undefined?{event:f.event}:{}),rgbaSha256:digest(image.data)})
    }
    row.distinctRenders=new Set(row.frames.map(f=>f.rgbaSha256)).size
    row.staticRender=row.distinctRenders===1
    row.warnings=[
      ...(row.rasterDependent?['raster-dependent-donor']:[]),
      ...(row.eventsAtRisk.length?[o.eventPolicy==='strip-affected'?'affected-events-stripped':'event-policy-required']:[]),
      ...(artwork?artwork.warnings():[]),
      ...(row.staticRender&&row.sourceOrder.length>1?['single-distinct-raster']:[]),
      ...(row.edgeFrames.length?['canvas-edge-contact']:[]),
      ...(row.blankFrames.length?['blank-frame']:[]),
      ...(row.maxContactError>.01?['unreachable-ik-target']:[]),
      ...(retarget&&row.maxAlignmentError>.01?['unreachable-ik-alignment']:[]),
      ...(retarget&&row.frames.some(f=>has(frames[f.index].ikTargets))?['retargeted-ik-not-world-lock']:[]),
    ]
    for(const {index,column} of row.shown)blit(strip,renders.get(index),column*target.width,rowIndex*target.height)
    delete row.mapped;delete row.unique
  }
  const affectedEventOccurrences=rows.reduce((n,r)=>n+r.eventsAtRisk.length,0)
  const eventReview={policy:o.eventPolicy,blocked:affectedEventOccurrences>0&&o.eventPolicy==='block',affectedEventOccurrences,
    strippedOccurrences:o.eventPolicy==='strip-affected'?affectedEventOccurrences:0}
  const reviewToken=digest(JSON.stringify({eventReview,projectId:ctx.p.id,version:ctx.row.version,assetId:target.id,
    sourceAssetId:source.id,targetFrame:o.targetFrame,tags:o.tags,rows,...(retarget?{retarget:retarget.summary}:{}),...(artwork?{artwork:artwork.summary}:{})}))
  const metadata={columns,rows,frameCount:total,reviewedVersion:ctx.row.version,reviewToken,
    eventReview,maxContactError:Math.max(0,...rows.map(r=>r.maxContactError)),donorArtworkTransferred:!!artwork,targetCelLinksDetached,
    ...(retarget?{retarget:retarget.summary,maxAlignmentError:Math.max(0,...rows.map(r=>r.maxAlignmentError))}:{}),
    ...(artwork?{artwork:artwork.summary}:{}),
    note:artwork?'Only selected donor raster layers, local placement and opacity are copied to independent appended cels; absent donor cels use donor base pixels. Unmapped target layers retain the neutral target drawing. No attachments, layers, gameplay or audio synthesized. Review the resulting composition.':'Only authored donor skeletal keys, clip order, timing and frame events are transferred. Target local drawing is reused; appended frame cels are independent of old linked cels. No donor artwork, props, contact gameplay or audio is synthesized. If required by event review, preview with strip-affected to remove affected clip events while preserving timing.'}
  return {frames,clips,metadata,strip}
}
register('timeline.preview_motion_pack',
  'Preview adding selected named authored skeletal clips as new editable frames on a compatible neutral target drawing or an explicitly mapped proportion-only rig; preserve donor timing, event and playback order with optional explicit exact-rig authored artwork pairs (local pixels, placement and opacity; donor fallback base; optional complete layer order). Reports omitted donor channels, affected event occurrences and destination pixel evidence; no project writes. Default blocks affected-event apply; strip-affected explicitly removes affected events.',
  {...asset,...shape},example,
  (ctx,o)=>{
    const {metadata,strip}=prepare(ctx,findAsset(ctx.p,o.assetId),o)
    return {...metadata,mimeType:'image/png',fileName:'motion-pack-preview.png',data:png(strip).toString('base64')}
  },'read')
edit('timeline.apply_motion_pack',
  'Atomically append the reviewed compatible or explicitly retargeted authored motion pack, copying skeletal keys, clip timing, frame events and playback order, plus explicitly selected authored artwork on exact-compatible rigs only. Existing target artwork, clips and source are untouched. Event-bearing incomplete raster transfer is blocked unless a preview explicitly strips affected events. Requires exact preview token and project version.',
  {...shape,reviewToken:token},{...example,reviewToken:'0'.repeat(64),expectedVersion:1},
  (ctx,o,target)=>{
    check(o.expectedVersion!==undefined,'Preview the motion pack and include its reviewed project version')
    const {frames,clips,metadata}=prepare(ctx,target,o)
    check(o.reviewToken===metadata.reviewToken,'Motion pack preview changed; review the current selection first','CONFLICT')
    check(!metadata.eventReview.blocked,
      'Affected source events cannot be copied with omitted raster channels or incomplete artwork. Review complete artwork, or set eventPolicy=strip-affected and preview again.')
    check(metadata.maxContactError<=.01,'The proposed motion contains an unreachable IK target')
    if(o.retarget)check(metadata.maxAlignmentError<=.01,'The proposed motion contains an unreachable IK attachment alignment')
    check(metadata.rows.every(r=>!r.blankFrames.length),'The proposed pack has blank frames; review target drawing and pose before applying')
    target.frames=frames;target.clips=clips
    return metadata
  })
