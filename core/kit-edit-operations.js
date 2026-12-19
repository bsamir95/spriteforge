import { z } from 'zod'
import { bitmap, check, color } from './raster.js'

const rgb = z.string().regex(/^#[\da-fA-F]{6}$/)
const unit = z.number().min(0).max(1)
const offset = z.int().min(-16).max(16)
const op = (type, fields) => z.strictObject({ type: z.literal(type), ...fields })
export const kitEditRecipeSchema = z.strictObject({
  version: z.literal(1),
  operations: z.array(z.discriminatedUnion('type', [
    op('remap', { mapping: z.array(z.strictObject({ from: rgb, to: rgb })).min(1).max(64) }),
    op('normalize', { palette: z.array(rgb).min(1).max(64) }),
    op('outline', { color: rgb }),
    op('shadow', { color: rgb, dx: offset.optional(), dy: offset.optional() }),
    op('margin', { pixels: z.int().min(1).max(128) }),
    op('pivot', { x: unit, y: unit }),
    op('resize', { scale: z.int().min(1).max(4) }),
    op('mirror', { axis: z.enum(['x', 'y']) }),
  ])).min(1).max(16),
})

const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const maxSide = 1024
const maxWork = 32_000_000
const point = z.tuple([unit, unit])

// Edits are applied in list order. Existing opaque pixels always win over
// new outline/shadow pixels. Geometric edits retain transparent canvas pixels.
export function applyKitEditRecipe(source, input, metadata = {}) {
  const { operations } = kitEditRecipeSchema.parse(input)
  const within = (w, h) => check(Number.isInteger(w) && Number.isInteger(h) &&
    w >= 1 && h >= 1 && w <= maxSide && h <= maxSide, 'Kit Edit canvas must be 1–1024 pixels per side')
  within(source.w, source.h)
  check(source.data instanceof Uint8Array && source.data.length === 4 * source.w * source.h, 'Invalid Kit Edit RGBA raster')
  for (let i = 3; i < source.data.length; i += 4)
    check(source.data[i] === 0 || source.data[i] === 255, 'Kit Edit requires binary alpha')
  let image = { w: source.w, h: source.h, data: Buffer.from(source.data) }
  let pivot = point.parse(metadata.pivot ?? [.5, .5])
  let anchor = metadata.anchor == null ? null : point.parse(metadata.anchor)
  let collision = metadata.collision == null ? null : z.strictObject({
    x: z.number().min(0), y: z.number().min(0),
    width: z.number().positive(), height: z.number().positive(),
  }).parse(metadata.collision)
  check(!collision || (collision.x + collision.width <= image.w && collision.y + collision.height <= image.h),
    'Collision must fit inside the Kit Edit canvas')
  let pixelGrid = z.int().min(1).max(maxSide).parse(metadata.pixelGrid ?? 1)
  let work = 0
  const budget = (amount) => {
    work += amount
    check(work <= maxWork, 'Kit Edit pixel work budget exceeded')
  }
  const points = (map) => { pivot = map(pivot); if (anchor) anchor = map(anchor) }
  const transform = (w, h, sample) => {
    within(w, h)
    budget(w * h)
    const dst = bitmap(w, h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const index = sample(x, y)
      if (index >= 0) image.data.copy(dst.data, (y * w + x) * 4, index * 4, index * 4 + 4)
    }
    image = dst
  }
  for (const operation of operations) {
    const { type } = operation
    const { w, h } = image
    if (type === 'pivot') {
      pivot = [operation.x, operation.y]
    } else if (type === 'margin') {
      const p = operation.pixels
      transform(w + 2 * p, h + 2 * p, (x, y) => x >= p && x < w + p && y >= p && y < h + p ? (y - p) * w + x - p : -1)
      points(([x, y]) => [(x * w + p) / image.w, (y * h + p) / image.h])
      if (collision) { collision.x += p; collision.y += p }
      if (p % pixelGrid !== 0) pixelGrid = 1
    } else if (type === 'resize') {
      const { scale } = operation
      if (scale === 1) continue
      transform(w * scale, h * scale, (x, y) => Math.floor(y / scale) * w + Math.floor(x / scale))
      if (collision) for (const key of ['x', 'y', 'width', 'height']) collision[key] *= scale
      pixelGrid *= scale
    } else if (type === 'mirror') {
      const xAxis = operation.axis === 'x'
      transform(w, h, (x, y) => (xAxis ? y : h - 1 - y) * w + (xAxis ? w - 1 - x : x))
      points(([x, y]) => xAxis ? [1 - x, y] : [x, 1 - y])
      if (collision) {
        if (xAxis) collision.x = w - collision.x - collision.width
        else collision.y = h - collision.y - collision.height
      }
      if ((xAxis ? w : h) % pixelGrid !== 0) pixelGrid = 1
    } else if (type === 'outline' || type === 'shadow') {
      const offsets = type === 'outline' ? directions : [[operation.dx ?? 1, operation.dy ?? 1]]
      budget(w * h * offsets.length)
      const original = Buffer.from(image.data)
      const rgb = color(operation.color)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!original[(y * w + x) * 4 + 3]) continue
        for (const [dx, dy] of offsets) {
          const xx = x + dx, yy = y + dy
          check(xx >= 0 && yy >= 0 && xx < w && yy < h, 'Add transparent margin before outline or shadow')
          const i = (yy * w + xx) * 4
          if (original[i + 3] === 0) { image.data.set(rgb, i); pixelGrid = 1 }
        }
      }
    } else {
      // Remap compares against each pixel once (no chained replacement).
      const mapping = new Map()
      const palette = type === 'normalize' ? operation.palette.map((hex) => color(hex)) : null
      budget(w * h * (palette?.length ?? 1))
      for (const { from, to } of operation.mapping ?? []) {
        const key = parseInt(from.slice(1), 16)
        check(!mapping.has(key), 'Duplicate Kit Edit remap source color')
        mapping.set(key, color(to))
      }
      for (let i = 0; i < image.data.length; i += 4) {
        if (!image.data[i + 3]) continue
        let replacement
        if (palette) {
          let best = Infinity
          for (const entry of palette) {
            const distance = (entry[0] - image.data[i]) ** 2 + (entry[1] - image.data[i + 1]) ** 2 +
              (entry[2] - image.data[i + 2]) ** 2
            if (distance < best) { best = distance; replacement = entry }
          }
        } else replacement = mapping.get(image.data.readUIntBE(i, 3))
        if (replacement) image.data.set(replacement, i)
      }
    }
  }
  return { image, pivot, collision, pixelGrid, ...(anchor ? { anchor } : {}) }
}
