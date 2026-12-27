import { register, edit, id, label, z, int, coord, point, rgb, frameIndex, attachmentFields, ikTarget } from './registry.js'
import { bitmap, map, get, set, check, hex, inPolygon, bounds, blit, clamp } from './raster.js'
import { findLayer, editable, uid } from './store.js'
import { updateClipOrders } from './clip-edit.js'
import { resetCelPixels, setCelPixels } from './cels.js'
import { framePlacements, orderedLayers, validateAttachments } from './layer-placement.js'
import { layerMeshCoordinates } from './layer-mesh.js'
import { orderedIkChains, skeletonPixel, skeletonToLocal } from './skeleton.js'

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
      const placement = framePlacements(a, a.frames[o.sourceFrame], layer)[0]
      check(!placement.rig && !placement.bone, 'Use pose keys to rotate this rigged layer')
      check(!layer.attachment, 'Detach this layer before baking a rotation')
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
        // This is a new baked drawing, not a shared linked cel edit.
        // Detach only the destination cel; preserve source and all other links.
        const { celLink, ...previous } = a.frames[frame].overrides[layer.id] || {}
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
      const layer = findLayer(a, key)
      editable(a, layer)
      check(!(a.rigs || []).some((r) => r.layers.includes(key)), 'Layer already belongs to a joint')
      check(!framePlacements(a, a.frames[0], layer)[0].bone, 'Layer already follows a skeleton bone')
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
  'skeleton.pose',
  'Key a skeleton bone’s local translation and angle on one frame. Active IK targets control their two joints.',
  {
    index: frameIndex, boneId: id,
    x: z.number().min(-4096).max(4096).default(0),
    y: z.number().min(-4096).max(4096).default(0),
    degrees: z.number().min(-360).max(360).default(0),
  },
  { index: 0, boneId: 'torso', degrees: 10 },
  (_, { index, boneId, x, y, degrees }, asset) => {
    const frame = asset.frames[index]
    check(frame && asset.skeleton?.bones.some((bone) => bone.id === boneId), 'Invalid skeleton bone or frame')
    ;(frame.bonePose ??= {})[boneId] = { x, y, degrees }
  },
)
edit(
  'skeleton.target',
  'Pin a hand or foot to a canvas point or a local point on another bone. Omit target to restore FK.',
  { index: frameIndex, chainId: id, target: ikTarget.optional() },
  { index: 0, chainId: 'near-hand', target: [22, 19] },
  (_, { index, chainId, target }, asset) => {
    const frame = asset.frames[index]
    check(frame && asset.skeleton?.chains.some((chain) => chain.id === chainId), 'Invalid IK chain or frame')
    const targets = { ...frame.ikTargets }
    if (target) targets[chainId] = target
    else delete targets[chainId]
    orderedIkChains(asset.skeleton, targets)
    frame.ikTargets = targets
  },
)
edit(
  'layer.attach',
  'Align the selected layer’s grip to a socket on another layer and follow its frame offsets and joint.',
  { layerId: id.optional(), ...attachmentFields },
  { layerId: 'tool', parentId: 'hand', socket: [16, 22], grip: [14, 10] },
  (_, { parentId, socket, grip }, a, layer) => {
    check(
      [socket, grip].every(([x, y]) => x >= 0 && x < a.width && y >= 0 && y < a.height),
      'Attachment points must be inside the canvas',
    )
    layer.attachment = { parentId, socket, grip }
    validateAttachments(a.layers)
  },
)
edit(
  'layer.detach',
  'Remove the selected layer’s attachment and use its own timeline offsets.',
  { layerId: id.optional() },
  { layerId: 'tool' },
  (_, __, ___, layer) => { delete layer.attachment },
)
edit(
  'timeline.layer_order',
  'Move a layer behind or in front of another layer in one frame, or reset that frame to the base stack.',
  {
    index: frameIndex,
    layerId: id.optional(),
    referenceId: id.optional(),
    position: z.enum(['behind', 'front', 'reset']),
  },
  { index: 0, layerId: 'tool', referenceId: 'hand', position: 'behind' },
  (_, o, a, layer) => {
    const frame = a.frames[o.index]
    check(frame, 'Frame not found')
    if (o.position === 'reset') {
      delete frame.layerOrder
      return
    }
    check(o.referenceId && o.referenceId !== layer.id, 'Choose another layer as a reference')
    findLayer(a, o.referenceId)
    const order = orderedLayers(a.layers, frame.layerOrder).filter((part) => part !== layer).map((part) => part.id)
    order.splice(order.indexOf(o.referenceId) + (o.position === 'front' ? 1 : 0), 0, layer.id)
    frame.layerOrder = order
  },
)
// Move exact RGBA, preserving selection semantics for animated and static callers.
export function splitSelectedPixels(source, selection, ox = 0, oy = 0) {
  const separated = bitmap(source.w, source.h)
  for (let y = 0; y < source.h; y++)
    for (let x = 0; x < source.w; x++) {
      if (get(selection, x + ox, y + oy)[3] < 128) continue
      const i = (y * source.w + x) * 4
      source.data.copy(separated.data, i, i, i + 4)
      source.data.fill(0, i, i + 4)
    }
  return separated
}
edit(
  'layer.split_selection',
  'Move the selected pixels from one raster layer into a new editable layer across every frame.',
  { layerId: id.optional(), name: label.default('Separated part') },
  { name: 'Arm' },
  ({ store }, o, a, l) => {
    check(a.selection, 'Create a selection first')
    const placement = framePlacements(a, a.frames[0], l)[0]
    check(
      !placement.rig && !placement.bone,
      'Remove the joint before separating this layer',
    )
    check(!l.mask && !l.vector, 'Split requires a raster layer without a mask')
    check(a.width * a.height * a.frames.length <= 48000000, 'Split exceeds work limit')
    const selection = store.pixels(a, a.selection)
    const newLayer = { ...l, id: uid(), name: o.name }
    const results = a.frames.map((f) => {
      const over = f.overrides[l.id] || {}
      const source = store.pixels(a, over.pixels || l.pixels)
      const { x: ox, y: oy } = framePlacements(a, f, l)[0]
      const separated = splitSelectedPixels(source, selection, ox, oy)
      return { over, source: store.put(source), separated: store.put(separated) }
    })
    l.pixels = results[0].source
    newLayer.pixels = results[0].separated
    a.layers.splice(a.layers.indexOf(l) + 1, 0, newLayer)
    results.forEach(({ over, source, separated }, i) => {
      a.frames[i].overrides[l.id] = { ...over, pixels: source }
      a.frames[i].overrides[newLayer.id] = { ...over, pixels: separated }
      const order = a.frames[i].layerOrder
      if (order?.includes(l.id)) order.splice(order.indexOf(l.id) + 1, 0, newLayer.id)
    })
    return { layerId: newLayer.id, changedLayers: [l.id, newLayer.id] }
  },
)
edit(
  'selection.polygon',
  'Create a closed lasso or polygon selection in canvas space; optionally add to or subtract from an existing selection.',
  {
    points: z.array(point).min(3).max(2048),
    combine: z.enum(['replace', 'add', 'subtract']).default('replace'),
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
    if (o.combine !== 'replace') check(a.selection, 'Create a selection first')
    const old = o.combine === 'replace' ? null : store.pixels(a, a.selection)
    const mask = map(bitmap(a.width, a.height), (_, x, y) => {
      if (inPolygon(o.points, x + 0.5, y + 0.5))
        return o.combine === 'subtract' ? null : [255, 255, 255, 255]
      return old ? get(old, x, y) : null
    })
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
    const off = f?.overrides[l.id] || {}
    const part = f || l.attachment || a.skeleton ? framePlacements(a, f ?? a.frames[0], l)[0] : l
    const { x: dx, y: dy, bone } = part
    const warp = part.mesh && layerMeshCoordinates(store.layerPixels(a, l, off), part)
    const local = (x, y) => {
      if (warp) return warp.toLocal(x, y) ?? [-1, -1]
      const [u, v] = bone ? skeletonToLocal(bone, x, y) : [x, y]
      return skeletonPixel(u - dx, v - dy, bone?.mirrorX)
    }
    const src = store.pixels(a, off.pixels || l.pixels),
      cut = bitmap(a.width, a.height),
      next = bitmap(a.width, a.height)
    for (let y = box.y; y < box.y + box.h; y++)
      for (let x = box.x; x < box.x + box.w; x++) {
        let alpha = mask.data[(y * a.width + x) * 4 + 3]
        if (!alpha) continue
        const [sx, sy] = local(x, y)
        let c = get(src, sx, sy)
        if (o.mode !== 'copy')
          set(src, sx, sy, [...c.slice(0, 3), Math.round(c[3] * (1 - alpha / 255))])
        if (o.mode === 'clear') continue
        let u = (o.mode === 'flipX' ? 2 * box.x + box.w - 1 - x : x) + o.x
        let v = (o.mode === 'flipY' ? 2 * box.y + box.h - 1 - y : y) + o.y
        set(next, u, v, [255, 255, 255, alpha])
        const [tx, ty] = local(u, v)
        set(cut, tx, ty, [...c.slice(0, 3), Math.round((c[3] * alpha) / 255)])
      }
    const pixels = store.put(blit(src, cut))
    if (f) setCelPixels(a, f, l.id, pixels)
    else l.pixels = pixels
    if (o.mode !== 'clear') a.selection = store.put(next)
  },
)
edit(
  'timeline.cel',
  'Copy, clear, or link a cel. Reset removes painted pixels only; reset-all also removes layer keys. Linked pixels share edits, not transforms.',
  {
    layerId: id.optional(),
    index: frameIndex,
    op: z.enum(['copy', 'reset', 'reset-all', 'clear', 'link', 'unlink']),
    from: frameIndex.optional(),
  },
  { index: 0, op: 'reset' },
  ({ store }, o, a, l) => {
    let f = a.frames[o.index]
    check(f, 'Unknown frame')
    if (o.op === 'copy' || o.op === 'link') {
      const other = a.frames[o.from]
      check(other && other !== f, 'Select a different source frame')
      const { celLink, ...src } = other.overrides[l.id] ?? {}
      const pixels = src.pixels ?? l.pixels
      if (o.op === 'copy') f.overrides[l.id] = { ...src, pixels }
      else {
        const link = celLink ?? uid()
        other.overrides[l.id] = { ...src, pixels, celLink: link }
        f.overrides[l.id] = { ...f.overrides[l.id], pixels, celLink: link }
      }
    } else if (o.op === 'reset-all') delete f.overrides[l.id]
    else if (o.op === 'unlink') {
      if (f.overrides[l.id]) delete f.overrides[l.id].celLink
    } else {
      resetCelPixels(f, l.id)
      if (o.op === 'clear') setCelPixels(a, f, l.id, store.put(bitmap(a.width, a.height)))
    }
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
    const previousFrames = a.clips?.length ? a.frames.slice() : null
    let frames = a.frames.slice(o.start, o.end + 1)
    for (const f of frames) {
      if (o.tag) f.tag = o.tag
      if (o.fps) f.duration = Math.round(1000 / o.fps)
    }
    if (o.reverse) a.frames.splice(o.start, frames.length, ...frames.reverse())
    if (previousFrames) updateClipOrders(a, previousFrames)
  },
)
