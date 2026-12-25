import { asset, edit, frameIndex, id, int, label, register, unit, z } from './registry.js'
import { updateClipOrders } from './clip-edit.js'
import { bitmap, blit, bounds, check, png } from './raster.js'
import { clipOrder, clipSettings } from './clips.js'
import { findAsset } from './store.js'
import { editSelectedPose, poseScopeSchema } from './pose-selection.js'

edit(
  'timeline.selection',
  'Atomically update, duplicate, delete, copy or reset a pose on selected timeline frames. Optional poseScope edits only chosen bone channels, IK chains or rotation groups; omitted source keys restore rest. Frame indices begin at zero.',
  {
    indices: z.array(frameIndex).min(1).max(240),
    operation: z.enum(['update', 'duplicate', 'delete', 'apply-pose', 'reset-pose']),
    duration: int(10, 60000).optional(),
    tag: label.optional(),
    source: frameIndex.optional(),
    poseScope: poseScopeSchema,
  },
  { indices: [0, 2], operation: 'update', duration: 125 },
  (_, o, a) => {
    const previous = a.frames.slice()
    const selected = new Set(o.indices)
    check(selected.size === o.indices.length && [...selected].every((i) => previous[i]),
      'Choose valid frame indices without duplicates')
    let indices = [...selected].sort((a, b) => a - b), poseReview
    check(o.poseScope === undefined || ['apply-pose','reset-pose'].includes(o.operation), 'Pose scope is only for pose copy or reset')
    if (o.operation === 'duplicate') {
      check(previous.length + indices.length <= 240, '240 frame maximum')
      const copies = []
      a.frames = previous.flatMap((frame, index) => {
        if (!selected.has(index)) return [frame]
        const copy = structuredClone(frame)
        copies.push(copy)
        return [frame, copy]
      })
      const copiesSet = new Set(copies)
      indices = a.frames.flatMap((frame, index) => copiesSet.has(frame) ? [index] : [])
    } else if (o.operation === 'delete') {
      check(selected.size < previous.length, 'Keep one frame')
      a.frames = previous.filter((_, index) => !selected.has(index))
      indices = []
    } else if (o.operation === 'reset-pose' || (o.operation === 'apply-pose' && o.poseScope !== undefined)) {
      poseReview = editSelectedPose(a, indices, o)
    } else if (o.operation === 'apply-pose') {
      const source = previous[o.source]
      check(source && (a.skeleton || a.rigs?.length), 'Choose a source frame and a rigged asset')
      // Copy pose-space data only. Cel pixels, layer keys, timing, markers and tags belong to the destination.
      const pose = Object.fromEntries(['bonePose', 'ikTargets', 'rigAngles']
        .filter((key) => source[key] !== undefined).map((key) => [key, source[key]]))
      for (const index of indices) {
        const frame = a.frames[index]
        for (const key of ['bonePose', 'ikTargets', 'rigAngles']) {
          if (pose[key] === undefined) delete frame[key]
          else frame[key] = structuredClone(pose[key])
        }
      }
    } else {
      check(o.duration !== undefined || o.tag !== undefined, 'Set a duration, a tag, or both')
      for (const index of indices) {
        if (o.duration !== undefined) a.frames[index].duration = o.duration
        if (o.tag !== undefined) a.frames[index].tag = o.tag
      }
    }
    updateClipOrders(a, previous)
    return { indices, ...(poseReview ? {poseReview} : {}) }
  },
)

const curve = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3
function weight(x, x1, y1, x2, y2) {
  let lo = 0, hi = 1
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2
    if (curve(mid, x1, x2) < x) lo = mid
    else hi = mid
  }
  return curve((lo + hi) / 2, y1, y2)
}

edit(
  'timeline.ease_layer',
  'Interpolate an existing layer offset and opacity between two frame keys using a cubic Bezier curve; preserve cel pixels and endpoints.',
  {
    layerId: id.optional(),
    start: frameIndex,
    end: frameIndex,
    curve: z.tuple([unit, unit, unit, unit]),
  },
  { start: 0, end: 3, curve: [0.42, 0, 0.58, 1] },
  (_, o, a, layer) => {
    check(a.frames[o.start] && a.frames[o.end] && o.end - o.start >= 2,
      'Choose two frame keys with at least one frame between them')
    const defaults = { x: 0, y: 0, opacity: 1 }
    const from = { ...defaults, ...a.frames[o.start].overrides[layer.id] }
    const to = { ...defaults, ...a.frames[o.end].overrides[layer.id] }
    const elapsed = a.frames.slice(o.start, o.end).reduce((ms, frame) => ms + frame.duration, 0)
    let offset = 0
    for (let i = o.start + 1; i < o.end; i++) {
      offset += a.frames[i - 1].duration
      const t = weight(offset / elapsed, ...o.curve)
      const mix = (k) => from[k] + (to[k] - from[k]) * t
      const frame = a.frames[i]
      frame.overrides[layer.id] = {
        ...frame.overrides[layer.id],
        x: Math.round(mix('x')),
        y: Math.round(mix('y')),
        opacity: Math.max(0, Math.min(1, mix('opacity'))),
      }
    }
  },
)

const boneCurveShape = {
  boneId: id,
  channel: z.enum(['x', 'y', 'degrees']),
  start: frameIndex,
  end: frameIndex,
  curve: z.tuple([unit, unit, unit, unit]),
  replace: z.boolean().default(false),
}
const boneCurveExample = {
  assetId: 'character', boneId: 'chest', channel: 'degrees', start: 0, end: 4, curve: [0.42, 0, 0.58, 1],
}
function boneCurvePlan(a, { boneId, channel, start, end, curve: amount, replace }) {
  const bone = a.skeleton?.bones.find((item) => item.id === boneId)
  check(bone, 'Choose an existing skeleton bone')
  check(a.frames[start] && a.frames[end] && end > start + 1, 'Choose two frame keys with at least one frame between them')
  const chains = a.skeleton.chains.filter(({ upperId, lowerId, endId }) => [upperId, lowerId, endId].includes(boneId))
  let time = 0
  const points = a.frames.slice(start, end + 1).map((frame, i) => {
    const existing = frame.bonePose?.[boneId]?.[channel] ?? null
    const key = existing !== null && (!replace || i === 0 || start + i === end)
    const point = { index: start + i, time, existing, key, value: existing,
      write: !key, ik: chains.some(({ id }) => Object.hasOwn(frame.ikTargets ?? {}, id)) }
    time += frame.duration
    return point
  })
  check(points[0].key && points.at(-1).key, 'Key the selected bone channel on both endpoint frames first')
  let left = 0
  for (let i = 1; i < points.length; i++) {
    if (!points[i].key) continue
    const from = points[left], to = points[i]
    for (let j = left + 1; j < i; j++) {
      const point = points[j]
      const progress = weight((point.time - from.time) / (to.time - from.time), ...amount)
      point.value = from.value + progress * (to.value - from.value)
    }
    left = i
  }
  const limits = channel === 'degrees' ? bone.rotationLimits ?? null : null
  return {
    points, duration: points.at(-1).time, limits,
    writes: points.filter(({ write }) => write).length,
    ikFrames: points.filter(({ ik }) => ik).map(({ index }) => index),
    limitedFrames: limits ? points.filter(({ value }) => value < limits.min || value > limits.max).map(({ index }) => index) : [],
  }
}

register(
  'timeline.preview_bone_curve',
  'Read the authored-time curve for one local bone channel before baking. Preview shows local FK values, not IK-solved positions.',
  { ...asset, ...boneCurveShape }, boneCurveExample,
  ({ p }, { assetId, ...options }) => boneCurvePlan(findAsset(p, assetId), options),
  'read',
)

edit(
  'timeline.ease_bone',
  'Bake a cubic Bezier curve into one local bone channel between authored keys. Keep intermediate keys unless replace is requested; preserve all other channels, cel art, and IK.',
  boneCurveShape, boneCurveExample,
  (_, options, asset) => {
    const plan = boneCurvePlan(asset, options)
    check(plan.writes, 'No unkeyed frames to bake; select a wider range or enable key replacement')
    const { boneId, channel } = options
    for (const { index, write, value } of plan.points) {
      if (!write) continue
      const pose = asset.frames[index].bonePose ??= {}
      Object.defineProperty(pose, boneId, {
        value: { ...(Object.hasOwn(pose, boneId) ? pose[boneId] : {}), [channel]: value },
        enumerable: true, writable: true, configurable: true,
      })
    }
    return plan
  },
)

const idleBounceShape = {
  tag: label.default('Idle'),
  pixels: int(1, 2).default(1),
}
function bouncedFrame(a, frame, lift) {
  if (!lift) return frame
  const next = structuredClone(frame)
  const bindings = new Set(a.skeleton?.bindings.map(({ layerId }) => layerId))
  for (const l of a.layers) {
    if (l.attachment || bindings.has(l.id)) continue
    const over = next.overrides[l.id] ?? {}
    next.overrides[l.id] = { ...over, y: (over.y ?? 0) - lift }
  }
  if (a.skeleton) {
    next.bonePose ??= {}
    for (const { id } of a.skeleton.bones.filter(bone => !bone.parentId)) {
      const pose = Object.hasOwn(next.bonePose, id) ? next.bonePose[id] : {}
      Object.defineProperty(next.bonePose, id, { enumerable: true, configurable: true, writable: true,
        value: { ...pose, y: (pose.y ?? 0) - lift } })
    }
    if (next.ikTargets) for (const [chain, target] of Object.entries(next.ikTargets))
      if (Array.isArray(target)) next.ikTargets[chain] = [target[0], target[1] - lift]
  }
  return next
}
function idleBouncePlan(store, a, { tag, pixels }) {
  check(tag.toLowerCase() === 'idle', 'Choose an Idle clip')
  check(clipSettings(a, tag)?.loop !== false, 'Idle Bounce needs a looping clip')
  const order = clipOrder(a, tag)
  check(order.length >= 3 && new Set(order).size === order.length && order.every(i => a.frames[i]?.tag === tag),
    'Choose a valid Idle clip with at least three unique frames')
  check(!a.rigs?.length && !Object.keys(a.gameSockets ?? {}).length, 'Idle Bounce does not support rotation groups or gameplay sockets')
  let time = 0
  const timestamps = order.map(index => {
    const at = time
    time += a.frames[index].duration
    return at
  })
  const shared = new Set((a.clips ?? []).filter(clip => clip.tag !== tag).flatMap(clip => clip.order ?? []))
  const span = timestamps.at(-1)
  const frames = order.map((index, pos) => ({ index, elapsed: timestamps[pos],
    lift: Math.round(pixels * Math.sin(Math.PI * timestamps[pos] / span) ** 2) }))
  if (!frames.some(({ lift }) => lift > 0)) {
    const nearest = frames.slice(1, -1).reduce((best, sample) =>
      Math.abs(sample.elapsed - span / 2) < Math.abs(best.elapsed - span / 2) ? sample : best)
    nearest.lift = pixels
  }
  check(frames.filter(({ lift }) => lift).length * a.width * a.height <= 4194304, 'Idle Bounce exceeds the preview pixel budget')
  const baked = new Map()
  for (const { index, lift } of frames.filter(({ lift }) => lift)) {
    const frame = a.frames[index]
    check(!shared.has(index), 'Idle Bounce would alter a frame shared with another clip')
    check(!frame.gameplay, 'Idle Bounce does not change frames with authored gameplay boxes')
    check(!a.layers.some(layer => layer.locked), 'Unlock layers before applying a whole-character Idle Bounce')
    const original = store.render(a, index)
    const silhouette = bounds(original)
    check(!silhouette || silhouette.y >= lift, 'Idle Bounce would crop frame ' + (index + 1) + '; leave room above the artwork')
    const next = bouncedFrame(a, frame, lift)
    const expected = blit(bitmap(a.width, a.height), original, 0, -lift)
    check(expected.data.equals(store.render({ ...a, frames: [next] }, 0).data),
      'Idle Bounce cannot translate frame ' + (index + 1) + ' without disturbing the artwork; revise its rig or attachments')
    baked.set(index, next)
  }
  return { frames, baked }
}

register('timeline.preview_idle_bounce',
  'Read the authored-millisecond Idle Bounce plan and a bounded PNG comparison strip without changing frames.',
  { ...asset, ...idleBounceShape }, { assetId: 'character', tag: 'Idle', pixels: 1 },
  ({ p, store }, { assetId, ...options }) => {
    const a = findAsset(p, assetId)
    const { frames, baked } = idleBouncePlan(store, a, options)
    const count = Math.min(8, frames.length, Math.floor(4096 / a.width), Math.floor(4194304 / (a.width * a.height)))
    if (count < 2) return { frames }
    const shown = Array.from({ length: count }, (_, i) => frames[Math.round(i * (frames.length - 1) / (count - 1))].index)
    const strip = bitmap(a.width * count, a.height)
    shown.forEach((index, i) => {
      const next = baked.get(index)
      blit(strip, next ? store.render({ ...a, frames: [next] }, 0) : store.render(a, index), a.width * i, 0)
    })
    return { frames, shown, mimeType: 'image/png', data: png(strip).toString('base64') }
  }, 'read')

edit('timeline.idle_bounce',
  'Add 1 or 2 pixels of whole-frame lift to a looping Idle clip with editable layer and bone keys. Preserves timing, artwork, and endpoint frames.',
  idleBounceShape, { tag: 'Idle', pixels: 1 },
  ({ store }, options, a) => {
    const { frames, baked } = idleBouncePlan(store, a, options)
    for (const [index, frame] of baked) a.frames[index] = frame
    return { frames, changed: [...baked.keys()] }
  })
