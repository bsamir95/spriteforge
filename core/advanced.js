import { register, edit, id, label, z, int, coord, point, rgb, frameIndex } from './registry.js'
import { bitmap, map, get, set, check, hex, inPolygon, bounds, blit, clamp } from './raster.js'
import { findLayer, editable, uid } from './store.js'

export const presets = [
  { name: 'Pixel', size: 1, round: false, pattern: 'solid', spacing: 1, hardness: 1 },
  { name: 'Round', size: 6, round: true, pattern: 'solid', spacing: 1, hardness: 1 },
  { name: 'Soft', size: 17, round: true, pattern: 'solid', spacing: 1, hardness: 0.18 },
  { name: 'Dither', size: 7, round: false, pattern: 'dither', spacing: 1, hardness: 1 },
  { name: 'Spray', size: 15, round: true, pattern: 'spray', spacing: 1, hardness: 1 },
  { name: 'Hatch', size: 10, round: true, pattern: 'hatch', spacing: 1, hardness: 1 },
  { name: 'Dots', size: 3, round: true, pattern: 'solid', spacing: 5, hardness: 1 },
]
edit(
  'timeline.rotate_group',
  'Rotate several layers together around a shared pivot and write separate frame cels.',
  {
    layerIds: z.array(id).min(1).max(32),
    sourceFrame: frameIndex,
    start: frameIndex,
    end: frameIndex,
    pivot: point,
    startAngle: z.number().min(-360).max(360).default(0),
    endAngle: z.number().min(-360).max(360),
    ease: z.enum(['linear', 'smooth']).default('linear'),
  },
  { layerIds: ['arm', 'sword'], sourceFrame: 0, start: 0, end: 3, pivot: [16, 16], endAngle: 60 },
  ({ store }, o, a) => {
    check(a.frames[o.sourceFrame] && o.start <= o.end && a.frames[o.end], 'Invalid frame range')
    check(new Set(o.layerIds).size === o.layerIds.length, 'Duplicate layer')
    check(
      a.width * a.height * (o.end - o.start + 1) * o.layerIds.length <= 48000000,
      'Rotation exceeds work limit',
    )
    const layers = o.layerIds.map((key) => {
      const layer = findLayer(a, key)
      editable(a, layer)
      check(!(a.rigs || []).some((r) => r.layers.includes(key)), 'Remove the joint before baking a rotation')
      check(!layer.mask, 'Remove layer masks before rotating this group')
      return { layer, source: store.render(a, o.sourceFrame, key) }
    })
    const [px, py] = o.pivot
    for (let frame = o.start; frame <= o.end; frame++) {
      let t = o.end === o.start ? 1 : (frame - o.start) / (o.end - o.start)
      if (o.ease === 'smooth') t = t * t * (3 - 2 * t)
      const angle = ((o.startAngle + (o.endAngle - o.startAngle) * t) * Math.PI) / 180
      const c = Math.cos(angle),
        s = Math.sin(angle)
      for (const { layer, source } of layers) {
        const image = map(source, (_, x, y) =>
          get(
            source,
            Math.round(px + (x - px) * c + (y - py) * s),
            Math.round(py - (x - px) * s + (y - py) * c),
          ),
        )
        const previous = a.frames[frame].overrides[layer.id] || {}
        a.frames[frame].overrides[layer.id] = {
          ...previous,
          pixels: store.put(image),
          x: -layer.x,
          y: -layer.y,
        }
      }
    }
    return { changedLayers: o.layerIds }
  },
)
register('brush.list', 'List shared brush presets for draw.stroke.', {}, {}, () => ({ presets }), 'read')
edit(
  'rig.bind',
  'Bind layers to a persistent shared rotation joint. Each layer can belong to one joint.',
  { name: label, layerIds: z.array(id).min(1).max(32), pivot: point },
  { name: 'Sword arm', layerIds: ['arm', 'sword'], pivot: [32, 32] },
  (_, o, a) => {
    check(new Set(o.layerIds).size === o.layerIds.length, 'Duplicate layer')
    for (const key of o.layerIds) {
      editable(a, findLayer(a, key))
      check(!(a.rigs || []).some((r) => r.layers.includes(key)), 'Layer already belongs to a joint')
    }
    const rig = { id: uid(), name: o.name, layers: o.layerIds, pivot: o.pivot }
    ;(a.rigs ??= []).push(rig)
    return { rig }
  },
)
edit(
  'rig.pose',
  'Set a persistent joint angle for one frame or interpolate over a range.',
  {
    rigId: id,
    start: frameIndex,
    end: frameIndex,
    startAngle: z.number().min(-360).max(360),
    endAngle: z.number().min(-360).max(360),
    ease: z.enum(['linear', 'smooth']).default('linear'),
  },
  { rigId: 'joint', start: 0, end: 3, startAngle: 0, endAngle: 45 },
  (_, o, a) => {
    const rig = a.rigs?.find((r) => r.id === o.rigId)
    check(rig && o.start <= o.end && a.frames[o.end], 'Invalid joint or frame range')
    for (const key of rig.layers) editable(a, findLayer(a, key))
    for (let i = o.start; i <= o.end; i++) {
      let t = o.start === o.end ? 1 : (i - o.start) / (o.end - o.start)
      if (o.ease === 'smooth') t = t * t * (3 - 2 * t)
      ;(a.frames[i].rigAngles ??= {})[rig.id] = o.startAngle + (o.endAngle - o.startAngle) * t
    }
    return { changedLayers: rig.layers }
  },
)
edit('rig.unbind', 'Remove a joint and its frame angles.', { rigId: id }, { rigId: 'joint' }, (_, o, a) => {
  const rig = a.rigs?.find((r) => r.id === o.rigId)
  check(rig, 'Joint not found')
  for (const key of rig.layers) editable(a, findLayer(a, key))
  a.rigs = a.rigs.filter((r) => r.id !== o.rigId)
  for (const f of a.frames) if (f.rigAngles) delete f.rigAngles[o.rigId]
  return { changedLayers: rig.layers }
})
edit(
  'layer.split_selection',
  'Move the selected pixels from one raster layer into a new editable layer across every frame.',
  { layerId: id.optional(), name: label.default('Separated part') },
  { name: 'Arm' },
  ({ store }, o, a, l) => {
    check(a.selection, 'Create a selection first')
    check(
      !(a.rigs || []).some((r) => r.layers.includes(l.id)),
      'Remove the joint before separating this layer',
    )
    check(!l.mask && !l.vector, 'Split requires a raster layer without a mask')
    check(a.width * a.height * a.frames.length <= 48000000, 'Split exceeds work limit')
    const selection = store.pixels(a, a.selection)
    const newLayer = { ...l, id: uid(), name: o.name }
    const results = a.frames.map((f) => {
      const over = f.overrides[l.id] || {}
      const source = store.pixels(a, over.pixels || l.pixels)
      const separated = bitmap(a.width, a.height)
      const ox = l.x + (over.x || 0),
        oy = l.y + (over.y || 0)
      for (let y = 0; y < a.height; y++)
        for (let x = 0; x < a.width; x++) {
          if (get(selection, x + ox, y + oy)[3] < 128) continue
          const i = (y * a.width + x) * 4
          source.data.copy(separated.data, i, i, i + 4)
          source.data.fill(0, i, i + 4)
        }
      return { over, source: store.put(source), separated: store.put(separated) }
    })
    l.pixels = results[0].source
    newLayer.pixels = results[0].separated
    a.layers.splice(a.layers.indexOf(l) + 1, 0, newLayer)
    results.forEach(({ over, source, separated }, i) => {
      a.frames[i].overrides[l.id] = { ...over, pixels: source }
      a.frames[i].overrides[newLayer.id] = { ...over, pixels: separated }
    })
    return { layerId: newLayer.id, changedLayers: [l.id, newLayer.id] }
  },
)
edit(
  'selection.polygon',
  'Create a closed lasso or polygon selection in canvas space.',
  {
    points: z.array(point).min(3).max(2048),
  },
  {
    points: [
      [3, 3],
      [28, 20],
      [4, 40],
    ],
  },
  ({ store }, o, a) => {
    check(a.width * a.height * o.points.length <= 1e8, 'Simplify this lasso')
    const mask = map(bitmap(a.width, a.height), (_, x, y) =>
      inPolygon(o.points, x + 0.5, y + 0.5) ? [255, 255, 255, 255] : null,
    )
    a.selection = store.put(mask)
  },
)
edit(
  'selection.color',
  'Select visible pixels using RGB tolerance.',
  { color: rgb, tolerance: int(0, 255).default(0), frame: frameIndex.default(0) },
  { color: '#ffffff' },
  ({ store }, o, a) => {
    const target = Buffer.from(o.color.slice(1), 'hex')
    const mask = map(store.render(a, o.frame), (c) =>
      c[3] && target.every((v, i) => Math.abs(v - c[i]) <= o.tolerance) ? [255, 255, 255, 255] : null,
    )
    a.selection = store.put(mask)
  },
)
edit(
  'selection.refine',
  'Grow, contract or feather the active selection with separate horizontal and vertical passes.',
  {
    mode: z.enum(['grow', 'contract', 'feather']),
    radius: int(1, 32).default(1),
  },
  { mode: 'feather', radius: 2 },
  ({ store }, o, a) => {
    check(a.selection, 'Select an area first')
    let src = store.pixels(a, a.selection),
      { radius: r, mode } = o
    check(src.w * src.h * (r * 2 + 1) <= 50000000, 'Use a smaller radius on this image')
    for (let axis = 0; axis < 2; axis++) {
      const next = bitmap(src.w, src.h)
      for (let y = 0; y < src.h; y++)
        for (let x = 0; x < src.w; x++) {
          let alpha = mode === 'contract' ? 255 : 0
          for (let k = -r; k <= r; k++) {
            let u = axis ? x : x + k,
              v = axis ? y + k : y
            const value = u < 0 || v < 0 || u >= src.w || v >= src.h ? 0 : src.data[(v * src.w + u) * 4 + 3]
            alpha =
              mode === 'grow'
                ? Math.max(alpha, value)
                : mode === 'contract'
                  ? Math.min(alpha, value)
                  : alpha + value
          }
          if (mode === 'feather') alpha = Math.round(alpha / (2 * r + 1))
          if (alpha) set(next, x, y, [255, 255, 255, alpha])
        }
      src = next
    }
    a.selection = store.put(src)
  },
)
edit(
  'selection.transform',
  'Move, copy, flip or clear the selection on a single track or cel. Destination is clipped to canvas.',
  {
    layerId: id.optional(),
    mode: z.enum(['move', 'copy', 'flipX', 'flipY', 'clear']),
    x: coord.default(0),
    y: coord.default(0),
    frame: frameIndex.optional(),
  },
  { mode: 'move', x: 4 },
  ({ store }, o, a, l) => {
    check(a.selection, 'Select an area first')
    const mask = store.pixels(a, a.selection),
      box = bounds(mask)
    check(box, 'Empty selection')
    let f = o.frame === undefined ? null : a.frames[o.frame]
    check(o.frame === undefined || f, 'No such frame')
    const off = f?.overrides[l.id] || {},
      dx = l.x + (off.x || 0),
      dy = l.y + (off.y || 0)
    const src = store.pixels(a, off.pixels || l.pixels),
      cut = bitmap(a.width, a.height),
      next = bitmap(a.width, a.height)
    for (let y = box.y; y < box.y + box.h; y++)
      for (let x = box.x; x < box.x + box.w; x++) {
        let alpha = mask.data[(y * a.width + x) * 4 + 3]
        if (!alpha) continue
        let c = get(src, x - dx, y - dy)
        if (o.mode !== 'copy')
          set(src, x - dx, y - dy, [...c.slice(0, 3), Math.round(c[3] * (1 - alpha / 255))])
        if (o.mode === 'clear') continue
        let u = (o.mode === 'flipX' ? 2 * box.x + box.w - 1 - x : x) + o.x
        let v = (o.mode === 'flipY' ? 2 * box.y + box.h - 1 - y : y) + o.y
        set(next, u, v, [255, 255, 255, alpha])
        set(cut, u - dx, v - dy, [...c.slice(0, 3), Math.round((c[3] * alpha) / 255)])
      }
    const pixels = store.put(blit(src, cut))
    if (f) f.overrides[l.id] = { ...off, pixels }
    else l.pixels = pixels
    if (o.mode !== 'clear') a.selection = store.put(next)
  },
)
edit(
  'timeline.cel',
  'Copy a cel from another frame, reset a cel to its base, or clear a cel using independent pixels.',
  {
    layerId: id.optional(),
    index: frameIndex,
    op: z.enum(['copy', 'reset', 'clear']),
    from: frameIndex.optional(),
  },
  { index: 0, op: 'reset' },
  ({ store }, o, a, l) => {
    let f = a.frames[o.index]
    check(f, 'Unknown frame')
    if (o.op === 'copy') {
      let other = a.frames[o.from]
      check(other, 'Select a source frame')
      f.overrides[l.id] = { pixels: l.pixels, ...other.overrides[l.id] }
    } else if (o.op === 'clear') f.overrides[l.id] = { pixels: store.put(bitmap(a.width, a.height)) }
    else delete f.overrides[l.id]
  },
)
edit(
  'timeline.range',
  'Set tag, frame rate, or reverse a bounded inclusive range without changing other frames.',
  {
    start: frameIndex,
    end: frameIndex,
    tag: label.optional(),
    fps: int(1, 100).optional(),
    reverse: z.boolean().default(false),
  },
  { start: 0, end: 0, tag: 'Idle' },
  (_, o, a) => {
    check(o.start <= o.end && a.frames[o.end], 'Invalid frame range')
    let frames = a.frames.slice(o.start, o.end + 1)
    for (const f of frames) {
      if (o.tag) f.tag = o.tag
      if (o.fps) f.duration = Math.round(1000 / o.fps)
    }
    if (o.reverse) a.frames.splice(o.start, frames.length, ...frames.reverse())
  },
)
