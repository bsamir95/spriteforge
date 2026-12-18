import { asset, edit, frameIndex, id, int, label, register, unit, z } from './registry.js'
import { updateClipOrders } from './clip-edit.js'
import { check } from './raster.js'
import { findAsset } from './store.js'

edit(
  'timeline.selection',
  'Atomically update, duplicate, delete, or copy a pose onto any selection of timeline frames. Frame indices begin at zero.',
  {
    indices: z.array(frameIndex).min(1).max(240),
    operation: z.enum(['update', 'duplicate', 'delete', 'apply-pose']),
    duration: int(10, 60000).optional(),
    tag: label.optional(),
    source: frameIndex.optional(),
  },
  { indices: [0, 2], operation: 'update', duration: 125 },
  (_, o, a) => {
    const previous = a.frames.slice()
    const selected = new Set(o.indices)
    check(selected.size === o.indices.length && [...selected].every((i) => previous[i]),
      'Choose valid frame indices without duplicates')
    let indices = [...selected].sort((a, b) => a - b)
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
    return { indices }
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
