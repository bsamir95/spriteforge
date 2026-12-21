import { createHash } from 'node:crypto'
import { int, label, register, result, z } from './registry.js'
import { bitmap, blit, bounds, check, decode, hex, map, nearest, png, region, resize } from './raster.js'

const shape = {
  data: z.string().min(1).max(12000000).regex(/^[A-Za-z0-9+/]+={0,2}$/),
  width: int(8, 128).default(32), height: int(8, 128).default(32),
  padding: int(0, 16).default(2), alphaThreshold: int(1, 255).default(128),
}
const example = { width: 32, height: 32, padding: 2, alphaThreshold: 128 }
const signature = Buffer.from('89504e470d0a1a0a', 'hex')
function prepare(style, { data, width, height, padding, alphaThreshold }) {
  check(width > padding * 2 && height > padding * 2, 'Padding must leave room for the sprite')
  check(style.palette?.length, 'Add at least one color to the project palette')
  const bytes = Buffer.from(data, 'base64')
  check(bytes.length >= 33 && bytes.subarray(0, 8).equals(signature) && bytes.toString('ascii', 12, 16) === 'IHDR',
    'Choose a valid PNG reference')
  const original = decode(bytes, 2048)
  let transparentPixels = 0, thresholdedPixels = 0
  const cutout = map(original, c => {
    if (!c[3]) transparentPixels++
    else if (c[3] < alphaThreshold) thresholdedPixels++
    return c[3] >= alphaThreshold ? [...c.slice(0, 3), 255] : null
  })
  // Do not mistake an opaque photo or AI background for a segmented subject.
  check(transparentPixels || thresholdedPixels, 'Use a PNG with a transparent background; this tool does not remove opaque backgrounds')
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
  const pngBytes = png(image)
  const fingerprint = createHash('sha256').update(pngBytes).digest('hex')
  return {
    image, pngBytes, fingerprint,
    metrics: { input: { width: original.w, height: original.h }, output: { width, height },
      bounds: extent, paletteUsed: [...used], thresholdedPixels, recoloredPixels: recolored },
  }
}

register('reference.prepare_preview',
  'Locally preview a transparent reference PNG fitted and mapped to the active project palette. Does not write the project.',
  shape, example, ({ p }, args) => {
    const { pngBytes, fingerprint, metrics } = prepare(p.style, args)
    return { mimeType: 'image/png', fileName: 'reference-preview.png', data: pngBytes.toString('base64'), fingerprint, metrics }
  }, 'read')

register('reference.prepare_asset',
  'Save a reviewed reference preview as a separate editable raster draft. Requires the preview version and PNG fingerprint.',
  { ...shape, name: label.default('Prepared reference'), fingerprint: z.string().regex(/^[a-f0-9]{64}$/) },
  { ...example, name: 'Prepared reference' }, ({ p, store }, args) => {
    check(args.expectedVersion !== undefined, 'Preview the reference before saving')
    const { image, fingerprint, metrics } = prepare(p.style, args)
    check(args.fingerprint === fingerprint, 'Preview no longer matches the prepared sprite; preview again', 'CONFLICT')
    const a = store.add(p, args.name, 'Imported', [{ name: 'Reference raster', image }], {
      source: 'Prepared reference PNG', description: 'Local alpha cleanup, fit and project-palette mapping',
    })
    return { ...result(a), metrics }
  })
