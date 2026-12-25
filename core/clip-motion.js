import { asset, edit, id, label, register, z } from './registry.js'
import { bitmap, blit, bounds, check, png } from './raster.js'
import { clipOrder, clipSettings } from './clips.js'
import { skeletonContacts } from './skeleton.js'
import { findAsset } from './store.js'

const shape = { sourceAssetId: id, tag: label, sampling: z.enum(['frame-index','normalized-time']).default('frame-index') }
const sample = { assetId: 'orc', sourceAssetId: 'farmer', tag: 'walk' }

// A deliberately conservative compatibility check: this is pose transfer on
// the same rig, not a solver for arbitrary bone lengths or opposite facings.
export const rigSignature = a => JSON.stringify([
  a.width, a.height, !!a.skeleton.mirrorX,
  a.skeleton.bones.map(bone => [bone.id, bone.parentId, bone.offset, bone.rotationLimits?.min, bone.rotationLimits?.max])
    .sort(([a], [b]) => a.localeCompare(b)),
  a.skeleton.chains.map(chain => [chain.id, chain.upperId, chain.lowerId, chain.endId, chain.bend])
    .sort(([a], [b]) => a.localeCompare(b)),
])
function prepare(p, target, { sourceAssetId, tag, sampling }) {
  const source = findAsset(p, sourceAssetId)
  check(source.id !== target.id, 'Choose a different source character')
  check(source.skeleton && target.skeleton && rigSignature(source) === rigSignature(target),
    'Motion transfer requires matching bone geometry, facing and canvas size')
  const direction = a => clipSettings(a, tag)?.direction ?? a.generator?.facing ?? null
  check(direction(source) === direction(target), 'Motion transfer requires the same clip direction')
  const order = a => clipOrder(a, tag)
  const from = order(source), to = order(target)
  check(new Set(from).size >= 2 && to.length >= 2 && new Set(to).size === to.length &&
    [[source, from], [target, to]].every(([a, indices]) => indices.every(index => a.frames[index]?.tag === tag)),
    'Choose matching clips with at least two frames and a unique destination playback order')
  check(sampling !== 'frame-index' || (from.length === to.length && new Set(from).size === from.length),
    'Frame-index transfer requires equal frame counts and unique playback frames; select normalized-time to sample source timing')
  // Use the destination frame's start in normalized playback time, then
  // sample the donor's active held pose. No invented FK/IK interpolation.
  const duration = (a, indices) => indices.reduce((sum, i) => sum + a.frames[i].duration, 0)
  let elapsed = 0, donorPosition = 0, donorEnd = source.frames[from[0]].duration
  const sourceDuration = duration(source, from), targetDuration = duration(target, to)
  const sampled = sampling === 'normalized-time' ? to.map(index => {
    while (donorPosition < from.length - 1 && elapsed * sourceDuration >= donorEnd * targetDuration) {
      donorPosition++
      donorEnd += source.frames[from[donorPosition]].duration
    }
    elapsed += target.frames[index].duration
    return from[donorPosition]
  }) : from
  check(from.some(i => Object.keys(source.frames[i].bonePose ?? {}).length || Object.keys(source.frames[i].ikTargets ?? {}).length),
    'The source clip has no skeletal motion')
  const frames = target.frames.slice()
  to.forEach((index, i) => {
    const frame = { ...frames[index] }
    for (const channel of ['bonePose', 'ikTargets']) {
      const value = source.frames[sampled[i]][channel]
      if (value === undefined) delete frame[channel]
      else frame[channel] = structuredClone(value)
    }
    frames[index] = frame
  })
  const contacts = to.flatMap(index => skeletonContacts(target.skeleton, frames[index]))
  const maxContactError = Math.max(0, ...contacts.map(({ error }) => error))
  return { frames, to, from, sampled, maxContactError }
}

register('timeline.preview_clip_motion',
  'Preview copied FK and IK on a compatible character without editing the project. Both rows show the destination artwork.',
  { ...asset, ...shape }, sample,
  ({ p, store, row }, o) => {
    const target = findAsset(p, o.assetId)
    const { frames, to, from, sampled, maxContactError } = prepare(p, target, o)
    const clone = { ...target, frames }
    const count = Math.min(5, to.length)
    const shown = Array.from({ length: count }, (_, i) => Math.round(i * (to.length - 1) / (count - 1)))
    check(target.width * target.height * shown.length * 2 <= 4194304, 'Motion comparison exceeds the preview pixel budget')
    const strip = bitmap(target.width * count, target.height * 2)
    const edgeFrames = []
    shown.forEach((position, slot) => {
      const index = to[position]
      const original = store.render(target, index), proposed = store.render(clone, index)
      const b = bounds(proposed)
      if (b && (b.x === 0 || b.y === 0 || b.x + b.w === proposed.w || b.y + b.h === proposed.h)) edgeFrames.push(index)
      blit(strip, original, target.width * slot, 0)
      blit(strip, proposed, target.width * slot, target.height)
    })
    return { sourceIndices: from, sampledSourceIndices: sampled, sampling: o.sampling, destinationIndices: to, shown: shown.map(i => to[i]), edgeFrames, maxContactError,
      reviewedVersion: row.version, mimeType: 'image/png', fileName: 'clip-motion.png', data: png(strip).toString('base64') }
  }, 'read')

edit('timeline.apply_clip_motion',
  'Atomically copy FK and IK between compatible existing clips after preview. Maintain destination art, cel overrides, timing, events, metadata and order.',
  shape, { sourceAssetId: 'farmer', tag: 'walk' },
  ({ p }, o, target) => {
    check(o.expectedVersion !== undefined, 'Preview the motion before applying it and include the reviewed project version')
    const { frames, to, sampled, maxContactError } = prepare(p, target, o)
    check(maxContactError <= .01, 'The source motion contains an unreachable IK contact')
    target.frames = frames
    return { destinationIndices: to, sampledSourceIndices: sampled, sampling:o.sampling, maxContactError }
  })
