import { asset, edit, id, label, register } from './registry.js'
import { bitmap, blit, bounds, check, png } from './raster.js'
import { clipOrder, clipSettings } from './clips.js'
import { skeletonContacts } from './skeleton.js'
import { findAsset } from './store.js'

const shape = { sourceAssetId: id, tag: label }
const sample = { assetId: 'orc', sourceAssetId: 'farmer', tag: 'walk' }

// A deliberately conservative compatibility check: this is pose transfer on
// the same rig, not a solver for arbitrary bone lengths or opposite facings.
const rigSignature = a => JSON.stringify([
  a.width, a.height, !!a.skeleton.mirrorX,
  a.skeleton.bones.map(bone => [bone.id, bone.parentId, bone.offset, bone.rotationLimits?.min, bone.rotationLimits?.max])
    .sort(([a], [b]) => a.localeCompare(b)),
  a.skeleton.chains.map(chain => [chain.id, chain.upperId, chain.lowerId, chain.endId, chain.bend])
    .sort(([a], [b]) => a.localeCompare(b)),
])
function prepare(p, target, { sourceAssetId, tag }) {
  const source = findAsset(p, sourceAssetId)
  check(source.id !== target.id, 'Choose a different source character')
  check(source.skeleton && target.skeleton && rigSignature(source) === rigSignature(target),
    'Motion transfer requires matching bone geometry, facing and canvas size')
  const direction = a => clipSettings(a, tag)?.direction ?? a.generator?.facing ?? null
  check(direction(source) === direction(target), 'Motion transfer requires the same clip direction')
  const order = a => clipOrder(a, tag)
  const from = order(source), to = order(target)
  check(from.length >= 2 && from.length === to.length &&
    [[source, from], [target, to]].every(([a, indices]) => new Set(indices).size === indices.length &&
      indices.every(index => a.frames[index]?.tag === tag)),
  'Choose matching clips with at least two unique frames and equal frame counts')
  check(from.some(i => Object.keys(source.frames[i].bonePose ?? {}).length || Object.keys(source.frames[i].ikTargets ?? {}).length),
    'The source clip has no skeletal motion')
  const frames = target.frames.slice()
  to.forEach((index, i) => {
    const frame = { ...frames[index] }
    for (const channel of ['bonePose', 'ikTargets']) {
      const value = source.frames[from[i]][channel]
      if (value === undefined) delete frame[channel]
      else frame[channel] = structuredClone(value)
    }
    frames[index] = frame
  })
  const contacts = to.flatMap(index => skeletonContacts(target.skeleton, frames[index]))
  const maxContactError = Math.max(0, ...contacts.map(({ error }) => error))
  return { frames, to, from, maxContactError }
}

register('timeline.preview_clip_motion',
  'Preview copied FK and IK on a compatible character without editing the project. Both rows show the destination artwork.',
  { ...asset, ...shape }, sample,
  ({ p, store, row }, o) => {
    const target = findAsset(p, o.assetId)
    const { frames, to, from, maxContactError } = prepare(p, target, o)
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
    return { sourceIndices: from, destinationIndices: to, shown: shown.map(i => to[i]), edgeFrames, maxContactError,
      reviewedVersion: row.version, mimeType: 'image/png', fileName: 'clip-motion.png', data: png(strip).toString('base64') }
  }, 'read')

edit('timeline.apply_clip_motion',
  'Atomically copy FK and IK between compatible existing clips after preview. Maintain destination art, cel overrides, timing, events, metadata and order.',
  shape, { sourceAssetId: 'farmer', tag: 'walk' },
  ({ p }, o, target) => {
    check(o.expectedVersion !== undefined, 'Preview the motion before applying it and include the reviewed project version')
    const { frames, to, maxContactError } = prepare(p, target, o)
    check(maxContactError <= .01, 'The source motion contains an unreachable IK contact')
    target.frames = frames
    return { destinationIndices: to, maxContactError }
  })
