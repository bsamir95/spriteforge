import { createHash } from 'node:crypto'
import { clipSettings } from './clips.js'
import { framePlacements } from './layer-placement.js'
import { bounds, check } from './raster.js'
import { int, label, z } from './registry.js'

const direction = z.enum(['none', 'up', 'down', 'left', 'right', 'down-left', 'down-right', 'up-left', 'up-right'])
export const anatomyCheck = z.strictObject({
  parts: z.array(z.strictObject({
    name: label, layerNames: z.array(label).min(1).max(8),
    directions: z.array(direction).min(1).max(9).optional(),
    tags: z.array(label).min(1).max(32).optional(),
    minVisibleLayers: int(0, 8).default(1), minVisiblePixels: int(0, 4194304).default(1),
  })).max(16).default([]),
  stableColorLayers: z.array(label).max(8).default([]),
  fragments: z.strictObject({ connectivity: z.union([z.literal(4), z.literal(8)]).default(4),
    maxPixels: int(1, 16).default(2) }).optional(),
})

const limit = 24
const digest = b => createHash('sha256').update(b).digest('hex')
function countPixels(image) {
  let n = 0
  for (let i = 3; i < image.data.length; i += 4) if (image.data[i]) n++
  return n
}
function cropSignature(image) {
  const b = bounds(image)
  if (!b || b.x === 0 || b.y === 0 || b.x + b.w === image.w || b.y + b.h === image.h) return null
  const alpha = Buffer.alloc(b.w * b.h), rgb = Buffer.alloc(b.w * b.h * 3)
  let at = 0
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++, at++) {
    const i = (y * image.w + x) * 4
    alpha[at] = image.data[i + 3]
    if (alpha[at]) image.data.copy(rgb, at * 3, i, i + 3)
  }
  return { shape: b.w + 'x' + b.h + ':' + digest(alpha), colors: digest(rgb) }
}
function smallComponents(owner, names, w, h, connectivity, maxPixels) {
  const seen = new Uint8Array(owner.length)
  let largest = 0, components = 0, small = []
  for (let i = 0; i < owner.length; i++) {
    if (owner[i] < 0 || seen[i]) continue
    const queue = [i], layers = new Map()
    seen[i] = 1
    for (let head = 0; head < queue.length; head++) {
      const pos = queue[head], x = pos % w, y = Math.floor(pos / w)
      if (queue.length <= maxPixels) layers.set(names[owner[pos]], (layers.get(names[owner[pos]]) ?? 0) + 1)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || (connectivity === 4 && Math.abs(dx) + Math.abs(dy) !== 1)) continue
        const u = x + dx, v = y + dy
        if (u < 0 || u >= w || v < 0 || v >= h) continue
        const j = v * w + u
        if (!seen[j] && owner[j] >= 0) { seen[j] = 1; queue.push(j) }
      }
    }
    components++
    largest = Math.max(largest, queue.length)
    if (queue.length <= maxPixels && small.length <= limit) {
      small.push({ pixels: queue.length, firstPixel: [i % w, Math.floor(i / w)], layers: [...layers].map(([layerName, pixels]) => ({ layerName, pixels })) })
    }
  }
  // Do not flag a sole tiny sprite; an additional equally tiny component is still reviewable.
  if (largest <= maxPixels) small.shift()
  return { count: components, examples: small.slice(0, limit) }
}

// Exact ownership is intentionally restricted to ordinary opaque pixel layers. A
// visually identical blend effect can have ambiguous membership; abstain instead.
function inspectFrame(store, a, f, selected, signatureLayers, spend, getImage, fragmentOptions) {
  const placements = framePlacements(a, a.frames[f.index])
  const owner = new Int32Array(a.width * a.height).fill(-1)
  const composite = getImage(a, f.index)
  const names = placements.map(({ layer }) => layer.name), measurements = new Map(), signatures = new Map()
  for (let index = placements.length - 1; index >= 0; index--) {
    const { layer, over } = placements[index]
    const active = layer.visible && layer.opacity * (over.opacity ?? 1) > 0
    const wanted = selected.has(layer.name)
    if (!active && !wanted) continue
    spend(a.width * a.height * (wanted ? 2 : 1))
    const isolated = store.render(a, f.index, layer.id)
    let visiblePixels = 0, placedPixels = 0
    if (active && (layer.opacity * (over.opacity ?? 1) !== 1 || layer.blend !== 'normal'))
      return { unsupported: 'non-opaque-or-non-normal-layer', layerName: layer.name }
    for (let i = 0; i < owner.length; i++) {
      const alpha = isolated.data[i * 4 + 3]
      if (!alpha) continue
      placedPixels++
      if (!active) continue
      if (alpha !== 255) return { unsupported: 'partial-alpha-layer', layerName: layer.name }
      if (owner[i] === -1) {
        if (isolated.data.readUInt32LE(i * 4) !== composite.data.readUInt32LE(i * 4))
          return { unsupported: 'composite-pixel-mismatch', layerName: layer.name }
        owner[i] = index; visiblePixels++
      }
    }
    if (wanted) {
      const sourcePixels = countPixels(store.layerPixels(a, layer, over))
      const state = !sourcePixels ? 'empty-source' : !active ? 'hidden' : !placedPixels ? 'placed-empty'
        : !visiblePixels ? 'occluded' : visiblePixels < placedPixels ? 'partly-occluded' : 'visible'
      measurements.set(layer.name, { layerName: layer.name, sourcePixels, placedPixels, visiblePixels, state })
      if (signatureLayers.has(layer.name) && visiblePixels) signatures.set(layer.name, cropSignature(isolated))
    }
  }
  for (let i = 0; i < owner.length; i++)
    if ((owner[i] >= 0 ? 255 : 0) !== composite.data[4 * i + 3]) return { unsupported: 'composite-alpha-mismatch' }
  const fragments = fragmentOptions ? smallComponents(owner, names, a.width, a.height, fragmentOptions.connectivity, fragmentOptions.maxPixels) : null
  return { measurements, signatures, fragments }
}

export function auditAnatomy({ store, views, options, getImage }) {
  const { parts, stableColorLayers, fragments } = options
  check(parts.length || stableColorLayers.length || fragments, 'Choose at least one anatomy diagnostic')
  check(new Set(parts.map(p => p.name)).size === parts.length, 'Anatomy part names must be unique')
  for (const p of parts) check(new Set(p.layerNames).size === p.layerNames.length && p.minVisibleLayers <= p.layerNames.length,
    'Anatomy part needs distinct layers and a valid visibility minimum')
  check(new Set(stableColorLayers).size === stableColorLayers.length, 'Choose distinct stable-color layers')
  const summaries = parts.map(({ name, layerNames, minVisibleLayers, minVisiblePixels, directions, tags }) =>
    ({ name, layerNames, minVisibleLayers, minVisiblePixels, ...(directions ? { directions } : {}), ...(tags ? { tags } : {}),
      framesChecked: 0, framesNotComparable: 0, belowThreshold: 0, minObservedVisibleLayers: null,
      minObservedVisiblePixels: null, examples: [], layerStates: layerNames.map(layerName => ({
        layerName, visible: 0, 'partly-occluded': 0, occluded: 0, hidden: 0, 'empty-source': 0, 'placed-empty': 0,
      })) }))
  const color = { layerNames: stableColorLayers, candidates: 0, examples: [] }
  const fragmentReview = fragments ? { ...fragments, framesWithCandidates: 0, examples: [] } : null
  const result = { framesChecked: 0, framesNotComparable: 0, notComparable: [], parts: summaries,
    ...(stableColorLayers.length ? { color } : {}), ...(fragmentReview ? { fragments: fragmentReview } : {}),
    facing: 'Declared metadata only; visual direction is not inferred.' }
  let budget = 0
  const spend = pixels => { budget += pixels; check(budget <= 16000000, 'Anatomy audit exceeds 16 megapixels of layer work; select fewer clips or views') }
  for (const view of views) for (const [tag, samples] of view.clips) {
    if (!samples.length) continue
    const a = view.asset, facing = samples[0].direction
    const active = summaries.filter(p => (!p.tags || p.tags.includes(tag)) && (!p.directions || p.directions.includes(facing)))
    if (!active.length && !stableColorLayers.length && !fragments) continue
    const selected = new Set([...active.flatMap(p => p.layerNames), ...stableColorLayers])
    for (const name of selected) check(a.layers.filter(l => l.name === name).length === 1,
      'Choose a unique existing anatomy layer name: ' + name)
    const signatures = []
    for (const f of samples) {
      const measured = inspectFrame(store, a, f, selected, new Set(stableColorLayers), spend, getImage, fragments)
      if (measured.unsupported) {
        result.framesNotComparable++
        if (result.notComparable.length < limit) result.notComparable.push({ ...f, reason: measured.unsupported, ...(measured.layerName ? { layerName: measured.layerName } : {}) })
        for (const p of active) p.framesNotComparable++
        signatures.push(null)
        continue
      }
      result.framesChecked++
      signatures.push(measured.signatures)
      for (const p of active) {
        const layers = p.layerNames.map(name => measured.measurements.get(name))
        const visibleLayers = layers.filter(x => x.visiblePixels).length
        const visiblePixels = layers.reduce((sum, x) => sum + x.visiblePixels, 0)
        p.framesChecked++
        p.minObservedVisibleLayers = Math.min(p.minObservedVisibleLayers ?? Infinity, visibleLayers)
        p.minObservedVisiblePixels = Math.min(p.minObservedVisiblePixels ?? Infinity, visiblePixels)
        layers.forEach((l, i) => p.layerStates[i][l.state]++)
        if (visibleLayers >= p.minVisibleLayers && visiblePixels >= p.minVisiblePixels) continue
        p.belowThreshold++
        if (p.examples.length < 4) p.examples.push({ ...f, visibleLayers, visiblePixels, layers })
      }
      if (fragmentReview && measured.fragments.examples.length) {
        fragmentReview.framesWithCandidates++
        if (fragmentReview.examples.length < limit) fragmentReview.examples.push({ ...f, components: measured.fragments.count,
          fragments: measured.fragments.examples.slice(0, 4) })
      }
    }
    const loop = clipSettings(a, tag)?.loop ?? true
    // Compare A-B-A only within this clip's declared playback sequence; variants and other tags are never concatenated.
    if (signatures.length >= 3) for (let i = 0; i < signatures.length; i++) {
      if (!loop && (i === 0 || i === signatures.length - 1)) continue
      for (const name of stableColorLayers) {
        const before = (i + signatures.length - 1) % signatures.length, after = (i + 1) % signatures.length
        const [x, y, z] = [before, i, after].map(j => signatures[j]?.get(name))
        if (!x || !y || !z || x.shape !== y.shape || x.shape !== z.shape || x.colors !== z.colors || x.colors === y.colors) continue
        color.candidates++
        if (color.examples.length < limit) color.examples.push({ ...samples[i], layerName: name,
          before: samples[before].position, after: samples[after].position, code: 'same-shape-color-reversal-candidate' })
      }
    }
  }
  for (const s of summaries) {
    check(s.framesChecked + s.framesNotComparable > 0, 'Anatomy part matches no selected clip/direction: ' + s.name)
    s.omittedExamples = s.belowThreshold - s.examples.length
  }
  result.omittedNotComparable = result.framesNotComparable - result.notComparable.length
  color.omittedExamples = color.candidates - color.examples.length
  if (fragmentReview) fragmentReview.omittedFrames = fragmentReview.framesWithCandidates - fragmentReview.examples.length
  return result
}
