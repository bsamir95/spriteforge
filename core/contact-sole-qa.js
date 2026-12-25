import { framePlacements } from './layer-placement.js'
import { bounds, check } from './raster.js'

// The author declares a boot layer and support interval. Its lowest native
// raster row is a reproducible visual proxy, not inferred anatomical contact.
// A bone joint alone cannot see cel/keyframe drift. Top-layer ownership must
// be provable for *every* candidate row pixel; any occlusion abstains instead
// of moving the measurement to another exposed pixel (even if RGBA matches).
export function measureSole({store, a, f, layerId, getImage, spend}) {
  const placements = framePlacements(a, a.frames[f.index])
  const index = placements.findIndex(({layer}) => layer.id === layerId)
  const part = placements[index]
  const unknown = reason => ({state:'unknown',reason})
  const {layer,over} = part
  if (!layer.visible || layer.opacity * (over.opacity ?? 1) === 0) return unknown('hidden-layer')
  if (layer.opacity * (over.opacity ?? 1) !== 1 || layer.blend !== 'normal') return unknown('non-opaque-or-non-normal-layer')
  if (layer.vector || part.mesh) return unknown('non-rigid-raster-layer')
  const pixels = a.width * a.height
  spend(pixels)
  const isolated = store.render(a, f.index, layerId), b = bounds(isolated)
  if (!b) return unknown('empty-placed-layer')
  // A canvas boundary could crop a boot. Do not guess what was outside.
  if (b.x === 0 || b.y === 0 || b.x + b.w === a.width || b.y + b.h === a.height)
    return unknown('canvas-edge-layer')
  for (let i=3;i<isolated.data.length;i+=4)
    if (isolated.data[i] !== 0 && isolated.data[i] !== 255) return unknown('partial-alpha-layer')
  const row = b.y + b.h - 1, candidates = []
  for (let x=b.x;x<b.x+b.w;x++) {
    const i=4*(row*a.width+x)
    if (isolated.data[i+3]) candidates.push(i)
  }
  if (!candidates.length) return unknown('empty-bottom-edge')
  // Inspect exact draw order, rather than RGB matching alone: same-color
  // opaque cover from a different layer would otherwise look "visible".
  for (const above of placements.slice(index+1)) {
    if (!above.layer.visible || above.layer.opacity * (above.over.opacity ?? 1) === 0) continue
    spend(pixels)
    const top = store.render(a, f.index, above.layer.id)
    if (candidates.some(i=>top.data[i+3]!==0)) return unknown('sole-occluded')
  }
  const composite = getImage(a, f.index)
  for (const i of candidates) {
    if (isolated.data.readUInt32LE(i)!==composite.data.readUInt32LE(i)) return unknown('composite-pixel-mismatch')
  }
  return { state:'measured', native:[candidates.reduce((sum,i)=>sum+i/4%a.width,0)/candidates.length,row], pixels:candidates.length }
}

export function auditSole({store, a, s, samples, getImage, spend}) {
  check(a.skeleton.bindings.some(b=>b.layerId===s.sole.layerId && b.boneId===s.boneId),
    'Choose a sole layer explicitly bound to the contact bone')
  const anchor = [a.anchor[0]*a.width, a.anchor[1]*a.height], first = samples[0]
  const axis = s.axis==='x'?[0]:s.axis==='y'?[1]:[0,1]
  const records = samples.map(f => {
    const result = measureSole({store,a,f,layerId:s.sole.layerId,getImage,spend})
    const base = {index:f.index,position:f.position,ms:f.ms, ...result}
    if (result.state==='unknown') return base
    const time=(f.ms-first.ms)/1000
    return {...base,world:result.native.map((v,i)=>v-anchor[i]+time*s.velocity[i])}
  })
  const measured=records.filter(r=>r.state==='measured')
  const complete=measured.length===records.length
  let drift=null,worstPosition=null
  if (complete) {
    drift=0;worstPosition=first.position
    for (const record of measured) {
      const value=Math.hypot(...axis.map(i=>record.world[i]-measured[0].world[i]))
      if (value>drift) {drift=value;worstPosition=record.position}
    }
  }
  return {layerId:s.sole.layerId,method:'visible-bottom-row-centroid',anchor,at:'frame-start',status:complete?'measured':'not-comparable',
    measuredPositions:measured.length,unknownPositions:records.length-measured.length,drift,worstPosition,tolerance:s.sole.tolerance,records}
}
