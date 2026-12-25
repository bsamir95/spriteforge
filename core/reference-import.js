import { createHash } from 'node:crypto'
import { int, label, register, result, z } from './registry.js'
import { decodeReference } from './reference-decode.js'
import { bitmap, blit, bounds, check, hex, map, nearest, png, region, resize } from './raster.js'

const shape = {
  data: z.string().min(1).max(12000000).regex(/^[A-Za-z0-9+/]+={0,2}$/),
  width: int(8, 128).default(32), height: int(8, 128).default(32),
  padding: int(0, 16).default(2), alphaThreshold: int(1, 255).default(128),
  background: z.enum(['transparent', 'flat-edge']).default('transparent'),
  edgeTolerance: int(0, 40).default(12),
  layerMode: z.enum(['single', 'by-color']).default('single'),
}
const example = { width: 32, height: 32, padding: 2, alphaThreshold: 128 }

// Conservative local removal: first establish a uniform perimeter, then
// walk only its 4-connected pixels. Matching colors enclosed by the subject
// aren't background by inference, so they stay editable on the sprite.
function removeFlatEdge(image, tolerance) {
  const { w, h, data } = image
  const corners = [0, w - 1, w * (h - 1), w * h - 1]
  const median = channel => {
    const values = corners.map(i => data[4 * i + channel]).sort((a,b) => a - b)
    return Math.round((values[1] + values[2]) / 2)
  }
  const rgb = [median(0), median(1), median(2)]
  const matches = i => {
    const j = 4 * i
    return data[j + 3] === 255 && Math.abs(data[j] - rgb[0]) <= tolerance &&
      Math.abs(data[j + 1] - rgb[1]) <= tolerance && Math.abs(data[j + 2] - rgb[2]) <= tolerance
  }
  const perimeter = []
  for (let x = 0; x < w; x++) {
    perimeter.push(x)
    if (h > 1) perimeter.push((h - 1) * w + x)
  }
  for (let y = 1; y < h - 1; y++) {
    perimeter.push(y * w)
    if (w > 1) perimeter.push(y * w + w - 1)
  }
  const seeds = perimeter.filter(matches)
  check(corners.every(matches) && seeds.length / perimeter.length >= .95,
    'The image edges are not a single solid color; use a transparent PNG or clean the background manually')

  const marked = new Uint8Array(w * h)
  const queue = new Uint32Array(w * h)
  let end = 0
  function enqueue(i) {
    if (marked[i] || !matches(i)) return
    marked[i] = 1
    queue[end++] = i
  }
  for (const i of seeds) enqueue(i)
  for (let start = 0; start < end; start++) {
    const i = queue[start], x = i % w
    if (x) enqueue(i - 1)
    if (x + 1 < w) enqueue(i + 1)
    if (i >= w) enqueue(i - w)
    if (i + w < w * h) enqueue(i + w)
  }
  check(end < w * h, 'Removing the edge color leaves no subject; lower the edge tolerance or use a transparent PNG')
  return { marked, removed: end, color: hex(rgb) }
}

function prepare(style, { data, width, height, padding, alphaThreshold, background, edgeTolerance, layerMode }) {
  check(width > padding * 2 && height > padding * 2, 'Padding must leave room for the sprite')
  check(style.palette?.length, 'Add at least one color to the project palette')
  const bytes = Buffer.from(data, 'base64')
  const { image: original, format, orientation } = decodeReference(bytes)
  check(format !== 'jpeg' || background === 'flat-edge', 'JPEG has no alpha channel; choose Remove solid edge color or use a transparent PNG')
  const edge = background === 'flat-edge' ? removeFlatEdge(original, edgeTolerance) : null
  let transparentPixels = 0, thresholdedPixels = 0
  const cutout = map(original, (c,x,y) => {
    if (edge?.marked[y * original.w + x]) return null
    if (!c[3]) transparentPixels++
    else if (c[3] < alphaThreshold) thresholdedPixels++
    return c[3] >= alphaThreshold ? [...c.slice(0, 3), 255] : null
  })
  // Do not mistake an opaque photo or AI background for a segmented subject.
  check(edge || transparentPixels || thresholdedPixels, 'Use a PNG with a transparent background or choose Remove solid edge color')
  const crop = bounds(cutout)
  check(crop, 'No pixels remain at the selected alpha threshold')
  const fit = Math.min((width - 2 * padding) / crop.w, (height - 2 * padding) / crop.h, 1)
  const w = Math.max(1, Math.round(crop.w * fit)), h = Math.max(1, Math.round(crop.h * fit))
  const snap = nearest(style.palette)
  let recolored = 0
  const used = new Set()
  const art = map(resize(region(cutout, crop.x, crop.y, crop.w, crop.h), w, h), c => {
    if (!c[3]) return null
    const mapped = snap(c)
    if (c.some((value, channel) => value !== mapped[channel])) recolored++
    used.add(hex(mapped))
    return mapped
  })
  const image = blit(bitmap(width, height), art, Math.floor((width - w) / 2), Math.floor((height - h) / 2))
  const extent = bounds(image)
  check(extent, 'The subject vanished at this size; try a larger canvas or a lower alpha threshold')
  const inks = [...used].sort()
  check(layerMode !== 'by-color' || inks.length <= 24,
    'This sprite uses more than 24 colors; use a single layer or a smaller project palette')
  const pngBytes = png(image)
  // Existing single-layer fingerprints stay valid. A reviewed single-layer
  // image must not authorize saving an unreviewed layer split or vice versa.
  const hash = createHash('sha256')
  if (layerMode === 'by-color') hash.update('reference:by-color:v1\0')
  const fingerprint = hash.update(pngBytes).digest('hex')
  return {
    image, pngBytes, fingerprint, sourceSha256: createHash('sha256').update(bytes).digest('hex'),
    metrics: { input: { width: original.w, height: original.h }, output: { width, height },
      inputFormat: format, inputOrientation: orientation, bounds: extent, paletteUsed: [...used], thresholdedPixels, recoloredPixels: recolored,
      backgroundRemovedPixels: edge?.removed ?? 0, backgroundColor: edge?.color ?? null,
      layerMode, layerCount: layerMode === 'by-color' ? inks.length : 1,
      layerColors: layerMode === 'by-color' ? inks : [] },
  }
}

function layeredParts(image, inks) {
  const parts = new Map(inks.map(ink => [parseInt(ink.slice(1), 16), { name: 'Source ' + ink, image: bitmap(image.w, image.h) }]))
  for (let i = 0; i < image.data.length; i += 4) {
    if (!image.data[i + 3]) continue
    const part = parts.get(image.data.readUIntBE(i, 3))
    image.data.copy(part.image.data, i, i, i + 4)
  }
  return [...parts.values()]
}

register('reference.prepare_preview',
  'Locally preview a reference cutout with optional solid-edge background removal, fit and palette mapping. Does not write the project.',
  shape, example, ({ p }, args) => {
    const { pngBytes, fingerprint, metrics } = prepare(p.style, args)
    return { mimeType: 'image/png', fileName: 'reference-preview.png', data: pngBytes.toString('base64'), fingerprint, metrics }
  }, 'read')

register('reference.prepare_asset',
  'Save a reviewed reference preview as a separate editable raster draft. Requires the preview version and PNG fingerprint.',
  { ...shape, name: label.default('Prepared reference'), fingerprint: z.string().regex(/^[a-f0-9]{64}$/) },
  { ...example, name: 'Prepared reference' }, ({ p, store }, args) => {
    check(args.expectedVersion !== undefined, 'Preview the reference before saving')
    const { image, fingerprint, metrics, sourceSha256 } = prepare(p.style, args)
    check(args.fingerprint === fingerprint, 'Preview no longer matches the prepared sprite; preview again', 'CONFLICT')
    const parts = args.layerMode === 'by-color' ? layeredParts(image, metrics.layerColors) : [{ name: 'Reference raster', image }]
    const a = store.add(p, args.name, 'Imported', parts, {
      source: 'Prepared reference ' + metrics.inputFormat.toUpperCase(), description: args.background === 'flat-edge'
        ? 'Local solid-edge removal, alpha cleanup, fit and project-palette mapping'
        : 'Local alpha cleanup, fit and project-palette mapping',
      // Source-only evidence follows the same exact uploaded bytes across
      // canvas sizes and palette/background preparation. Preserve the existing
      // preview fingerprint/response and avoid retaining the actual input.
      provenance: JSON.stringify({format:'spriteforge.prepared-reference.v1',sourceSha256,
        inputFormat:metrics.inputFormat,inputOrientation:metrics.inputOrientation}),
    })
    return { ...result(a), metrics }
  })
