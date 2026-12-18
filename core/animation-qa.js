import { clipOrder, clipSettings } from './clips.js'
import { framePlacements } from './layer-placement.js'
import { bitmap, blit, bounds, check, png, resize } from './raster.js'
import { asset, frameIndex, id, int, label, register, unit, z } from './registry.js'
import { skeletonToWorld, solveSkeleton } from './skeleton.js'
import { findAsset } from './store.js'

const sampleRef = z.strictObject({ assetId: id.optional(), tag: label, position: frameIndex })
const contact = z.strictObject({
  assetId: id.optional(), tag: label, boneId: id,
  start: frameIndex, end: frameIndex,
  velocity: z.tuple([z.number().min(-4096).max(4096), z.number().min(-4096).max(4096)]),
  axis: z.enum(['x', 'y', 'xy']).default('xy'),
  tolerance: z.number().min(0).max(64).default(0.5),
})
const grip = z.strictObject({
  assetId: id.optional(), tag: label, holderBoneId: id, supportBoneId: id, start: frameIndex, end: frameIndex,
  offset: z.tuple([z.number().min(-4096).max(4096), z.number().min(-4096).max(4096)]),
  tolerance: z.number().min(0).max(64).default(0.5),
})
const binding = z.strictObject({ assetId: id.optional(), layerName: label, boneId: id })
const boundary = z.strictObject({ from: sampleRef, to: sampleRef, maxChanged: unit.default(0) })
const orderCheck = z.strictObject({ frame: sampleRef, behindId: id, aboveId: id })

// Compare visible RGBA, ignoring RGB hidden under the alpha channel.
function changedFraction(a, b) {
  check(a.w === b.w && a.h === b.h, 'Boundary frames need matching canvas sizes')
  let covered = 0, changed = 0
  for (let i = 0; i < a.data.length; i += 4) {
    const alphaA = a.data[i + 3], alphaB = b.data[i + 3]
    if (!(alphaA || alphaB)) continue
    covered++
    if (alphaA !== alphaB || a.data[i] !== b.data[i] ||
      a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) changed++
  }
  return covered ? changed / covered : 0
}

// Compare exact visible pixels after translating, not just the center of the bounds.
function sameCrop(a, ab, b, bb) {
  if (ab.w !== bb.w || ab.h !== bb.h) return false
  if (a === b && ab.x === bb.x && ab.y === bb.y) return true
  for (let y = 0; y < ab.h; y++) {
    for (let x = 0; x < ab.w; x++) {
      const i = ((y + ab.y) * a.w + x + ab.x) * 4
      const j = ((y + bb.y) * b.w + x + bb.x) * 4
      const alpha = a.data[i + 3]
      if (alpha !== b.data[j + 3] || (alpha && (a.data[i] !== b.data[j] ||
          a.data[i + 1] !== b.data[j + 1] || a.data[i + 2] !== b.data[j + 2]))) return false
    }
  }
  return true
}

function touchedSides(b, image) {
  return [b.x === 0 && 'left', b.y === 0 && 'top', b.x + b.w === image.w && 'right',
    b.y + b.h === image.h && 'bottom'].filter(Boolean)
}

function jitterCandidates(frames, loop, maxShift) {
  if (frames.length < 3) return []
  const candidates = []
  for (let i = 0; i < frames.length; i++) {
    if (!loop && (i === 0 || i === frames.length - 1)) continue
    const before = frames[(i + frames.length - 1) % frames.length]
    const mid = frames[i]
    const after = frames[(i + 1) % frames.length]
    if (![before, mid, after].every(({ b, sides }) => b && !sides.length)) continue
    if (before.b.x !== after.b.x || before.b.y !== after.b.y) continue
    const dx = mid.b.x - before.b.x, dy = mid.b.y - before.b.y
    if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > maxShift) continue
    if (!sameCrop(before.image, before.b, after.image, after.b) || !sameCrop(before.image, before.b, mid.image, mid.b)) continue
    candidates.push({
      ...mid.sample, code: 'isolated-translation-candidate', offset: [dx, dy],
      before: before.sample, after: after.sample,
      suggestion: 'Compare the adjacent poses; if the offset was accidental, align this frame to its neighbors.',
    })
  }
  return candidates
}

function groupViews(project, selected, linkedSet) {
  const group = selected.directionSet
  if (!linkedSet || !group) return [{ asset: selected }]
  const entries = Object.entries(group.members ?? {})
  check(entries.length >= 2 && entries.length <= 8 &&
    entries.some(([, key]) => key === selected.id) &&
    new Set(entries.map(([, key]) => key)).size === entries.length, 'Invalid direction set')
  return entries.map(([direction, key]) => {
    const member = findAsset(project, key)
    check(member.directionSet?.id === group.id && Object.keys(member.directionSet.members ?? {}).length === entries.length &&
      entries.every(([d, key]) => member.directionSet.members[d] === key), 'The direction set is incomplete')
    return { asset: member, direction }
  })
}

function contactSheet(views, getImage, options) {
  const framePositions = options.positions
  const size = options.cellSize
  const image = bitmap(size * framePositions.length, size * views.length)
  for (const [row, view] of views.entries()) {
    const sequence = view.clips.get(options.tag)
    check(sequence, 'Preview tag must exist in every selected view')
    for (const [col, position] of framePositions.entries()) {
      const f = sequence[position]
      check(f, 'Preview position is outside the clip')
      const sprite = getImage(view.asset, f.index)
      const scale = size / Math.max(sprite.w, sprite.h)
      const width = Math.max(1, Math.round(sprite.w * scale))
      const height = Math.max(1, Math.round(sprite.h * scale))
      blit(image, resize(sprite, width, height), col * size + Math.floor((size - width) / 2),
        row * size + Math.floor((size - height) / 2))
    }
  }
  return image
}

function audit({ p, store }, o) {
  const selected = findAsset(p, o.assetId)
  const views = groupViews(p, selected, o.linkedSet)
  const issues = []
  let totalPixels = 0
  const images = new Map()
  const getImage = (a, index) => {
    const key = a.id + '/' + index
    if (!images.has(key)) {
      totalPixels += a.width * a.height
      check(totalPixels <= 8000000, 'Audit fewer clips or smaller views (8 megapixels per audit)')
      images.set(key, store.render(a, index))
    }
    return images.get(key)
  }
  for (const view of views) {
    const a = view.asset
    const ordered = [...new Set(a.frames.map(({ tag }) => tag))]
    const selectedTags = o.tags ?? ordered
    view.clips = new Map()
    for (const tag of selectedTags) {
      let ms = 0
      const clip = clipSettings(a, tag)
      const direction = view.direction ?? clip?.direction ?? a.generator?.facing ?? 'none'
      const order = clipOrder(a, tag)
      if (!order.length) {
        issues.push({ code: 'missing-clip', assetId: a.id, direction, tag, severity: 'error' })
        continue
      }
      view.clips.set(tag, order.map((index, position) => {
        const f = a.frames[index]
        check(f?.tag === tag, 'Clip contains an invalid frame')
        const sample = { assetId: a.id, tag, direction, position, index, ms }
        ms += f.duration
        return sample
      }))
    }
  }
  const resolve = ({ assetId, tag, position }) => {
    const view = views.find(({ asset }) => asset.id === (assetId ?? o.assetId))
    const f = view?.clips.get(tag)?.[position]
    check(f, 'Choose an audited asset, tag, and zero-based clip position')
    return { a: view.asset, f }
  }
  const contacts = []
  for (const s of o.contacts) {
    check(s.start < s.end, 'A contact needs at least two clip positions')
    const first = resolve({ ...s, position: s.start })
    check(first.a.skeleton?.bones.some(({ id }) => id === s.boneId), 'Choose an existing contact bone')
    const axis = s.axis === 'x' ? [0] : s.axis === 'y' ? [1] : [0, 1]
    let startPoint, greatest = 0, worst = first.f
    for (let position = s.start; position <= s.end; position++) {
      const { f } = resolve({ ...s, position })
      const { x, y } = solveSkeleton(first.a.skeleton, first.a.frames[f.index]).get(s.boneId)
      const time = (f.ms - first.f.ms) / 1000
      const point = [x + time * s.velocity[0], y + time * s.velocity[1]]
      startPoint ??= point
      const drift = Math.hypot(...axis.map((dim) => point[dim] - startPoint[dim]))
      if (drift > greatest) { greatest = drift; worst = f }
    }
    const measurement = { ...worst, boneId: s.boneId, start: s.start, end: s.end, axis: s.axis, velocity: s.velocity,
      drift: greatest, tolerance: s.tolerance }
    contacts.push(measurement)
    if (greatest > s.tolerance) issues.push({ ...measurement, code: 'foot-drift', severity: 'warning' })
  }
  const grips = o.grips.map((s) => {
    check(s.start <= s.end, 'Invalid grip position range')
    check(s.holderBoneId !== s.supportBoneId, 'Choose two distinct grip bones')
    const first = resolve({ ...s, position: s.start })
    const rig = first.a.skeleton
    check(rig && [s.holderBoneId, s.supportBoneId].every((bone) => rig.bones.some(({ id }) => id === bone)), 'Choose existing grip bones')
    let greatest = 0, worst = first.f
    for (let position = s.start; position <= s.end; position++) {
      const { f } = resolve({ ...s, position })
      const joints = solveSkeleton(rig, first.a.frames[f.index])
      const socket = skeletonToWorld({ joint: joints.get(s.holderBoneId), pivot: [0, 0] }, ...s.offset)
      const hand = joints.get(s.supportBoneId)
      const distance = Math.hypot(hand.x - socket[0], hand.y - socket[1])
      if (distance > greatest) { greatest = distance; worst = f }
    }
    const measurement = { ...worst, holderBoneId: s.holderBoneId, supportBoneId: s.supportBoneId, offset: s.offset,
      start: s.start, end: s.end, distance: greatest, tolerance: s.tolerance }
    if (greatest > s.tolerance) issues.push({ ...measurement, code: 'grip-detached', severity: 'warning' })
    return measurement
  })
  for (const s of o.requiredBindings) {
    const view = views.find(({ asset }) => asset.id === (s.assetId ?? selected.id))
    check(view, 'Choose an audited asset for required binding')
    const a = view.asset
    const layers = a.layers.filter(({ name }) => name === s.layerName)
    const actual = layers.length === 1 ? a.skeleton?.bindings.find(({ layerId }) => layerId === layers[0].id)?.boneId : null
    if (!a.skeleton?.bones.some(({ id }) => id === s.boneId) || actual !== s.boneId)
      issues.push({ assetId: a.id, direction: view.direction ?? a.generator?.facing ?? 'none', layerName: s.layerName,
        expectedBone: s.boneId, actualBone: actual ?? null, matchingLayers: layers.length,
        code: 'required-binding-mismatch', severity: 'error' })
  }
  const boundaries = o.boundaries.map((pair) => {
    const from = resolve(pair.from), to = resolve(pair.to)
    const changed = changedFraction(getImage(from.a, from.f.index), getImage(to.a, to.f.index))
    const item = { from: from.f, to: to.f, changed, maxChanged: pair.maxChanged }
    if (changed > pair.maxChanged) issues.push({ ...to.f, ...item, code: 'boundary-mismatch', severity: 'warning' })
    return item
  })
  for (const s of o.drawOrder) {
    check(s.behindId !== s.aboveId, 'Choose two distinct layers')
    const { a, f } = resolve(s.frame)
    const parts = framePlacements(a, a.frames[f.index]).filter(({ layer, over }) => layer.visible && layer.opacity * (over.opacity ?? 1) > 0)
    check(a.layers.some(({ id }) => id === s.behindId) && a.layers.some(({ id }) => id === s.aboveId), 'Choose existing draw-order layers')
    const behind = parts.findIndex(({ layer }) => layer.id === s.behindId), above = parts.findIndex(({ layer }) => layer.id === s.aboveId)
    if (behind >= 0 && above >= 0 && behind > above)
      issues.push({ ...f, behindId: s.behindId, aboveId: s.aboveId, code: 'draw-order-mismatch', severity: 'warning' })
  }
  const coverage = [], candidates = []
  for (const view of views) for (const [tag, samples] of view.clips) {
    const a = view.asset
    const loop = clipSettings(a, tag)?.loop ?? true
    const inspected = []
    coverage.push({ assetId: a.id, direction: samples[0].direction, tag, frames: samples.length, loop })
    for (const f of samples) {
      const image = getImage(a, f.index)
      const b = bounds(image)
      const sides = b ? touchedSides(b, image) : []
      if (!b) issues.push({ ...f, code: 'empty-frame', severity: 'warning' })
      // A frame may intentionally hit the edge. The clipped canvas cannot prove what lies outside it.
      else if (sides.length) issues.push({ ...f, sides, code: 'canvas-edge-contact', severity: 'warning' })
      if (o.jitter) inspected.push({ sample: f, image, b, sides })
    }
    if (o.jitter) candidates.push(...jitterCandidates(inspected, loop, o.jitter.maxShift))
  }
  const status = issues.some((i) => i.severity === 'error') ? 'Failed' : issues.length ? 'Warning' : 'Passed'
  const validation = {
    status, visual: 'Human Review Required', issues, coverage, contacts, grips, boundaries, jitter: o.jitter ? { maxShift: o.jitter.maxShift, candidates } : null,
    limitations: [
      'Canvas-edge contact is a clipping risk, not proof of lost pixels.',
      'Foot drift is measured at frame starts using authored contact ranges and world velocity.',
      'Boundary and layer ordering checks require explicit expectations; deliberate motion and overlap are not otherwise judged.',
      'Jitter review only finds exact whole-sprite translations that revert on the next playback frame. Intentional bounce or impact may match; partial, redrawn or clipped motion is not assessed.',
    ],
  }
  if (!o.preview) return { validation }
  const image = contactSheet(views, getImage, o.preview)
  return { validation, mimeType: 'image/png', fileName: 'animation-audit.png', data: png(image).toString('base64'),
    metadata: {
      cellSize: o.preview.cellSize, positions: o.preview.positions, tag: o.preview.tag,
      rows: views.map((v) => ({ assetId: v.asset.id, direction: v.clips.get(o.preview.tag)[0].direction })),
    },
  }
}

register(
  'quality.audit_animation',
  'Check render edge contact and opt-in pose boundaries, planted-foot drift, and layer order. An optional jitter review identifies isolated exact pixel translations as candidates, not errors. All positions are zero-based clip playback positions. An optional PNG shows the same positions in each view. Visual approval is separate.',
  {
    ...asset, linkedSet: z.boolean().default(false), tags: z.array(label).min(1).max(32).optional(),
    contacts: z.array(contact).max(32).default([]), grips: z.array(grip).max(32).default([]),
    requiredBindings: z.array(binding).max(64).default([]), boundaries: z.array(boundary).max(32).default([]),
    drawOrder: z.array(orderCheck).max(32).default([]), jitter: z.strictObject({ maxShift: int(1, 8).default(3) }).optional(),
    preview: z.strictObject({ tag: label, positions: z.array(frameIndex).min(1).max(12), cellSize: int(16, 160).default(64) }).optional(),
  },
  { assetId: 'character', tags: ['walk'], preview: { tag: 'walk', positions: [0, 2, 4] } },
  audit,
  'read',
)
