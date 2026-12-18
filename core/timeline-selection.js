import { edit, frameIndex, id, int, label, unit, z } from './registry.js'
import { updateClipOrders } from './clip-edit.js'
import { check } from './raster.js'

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
