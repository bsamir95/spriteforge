import { buildingConstructionSchema,validateBuildingConstruction } from './building-constructor-schema.js'
import { crc32, inflateRawSync } from 'node:zlib'
import { register, result, z } from './registry.js'
import { bounds, check, decode } from './raster.js'
import { digest } from './store.js'
import { kitEditRecipeSchema } from './kit-edit-operations.js'

export const zipLimit = 18_000_000
export const metadataLimit = 512 * 1024
const entryLimits = new Map([['asset.png', zipLimit], ['asset.json', metadataLimit]])
const invalid = (message) => check(false, message)

export function readPackage(zip, allowed = () => entryLimits, expandedLimit = zipLimit + metadataLimit) {
  const end = zip.length - 22
  check(end >= 0 && zip.readUInt32LE(end) === 0x06054b50 &&
    zip.readUInt32LE(end + 4) === 0 && zip.readUInt16LE(end + 8) === zip.readUInt16LE(end + 10) && zip.readUInt16LE(end + 20) === 0,
  'Invalid reusable asset ZIP')
  const count = zip.readUInt16LE(end + 10)
  const limits = allowed(count)
  check(limits.size === count, 'Unexpected number of reusable ZIP entries')
  const start = zip.readUInt32LE(end + 16)
  check(start + zip.readUInt32LE(end + 12) === end, 'Invalid ZIP directory')
  let cursor = start
  const entries = new Map()
  let expanded = 0
  for (let i = 0; i < count; i++) {
    check(cursor + 46 <= end && zip.readUInt32LE(cursor) === 0x02014b50, 'Invalid ZIP entry')
    const flags = zip.readUInt16LE(cursor + 8)
    const method = zip.readUInt16LE(cursor + 10)
    const crc = zip.readUInt32LE(cursor + 16)
    const compressed = zip.readUInt32LE(cursor + 20)
    const size = zip.readUInt32LE(cursor + 24)
    const nameSize = zip.readUInt16LE(cursor + 28)
    const next = cursor + 46 + nameSize + zip.readUInt16LE(cursor + 30) + zip.readUInt16LE(cursor + 32)
    check(next <= end && (flags & ~0x0800) === 0 && [0, 8].includes(method) &&
      zip.readUInt16LE(cursor + 34) === 0, 'Unsupported ZIP entry')
    const name = zip.toString('latin1', cursor + 46, cursor + 46 + nameSize)
    check(limits.has(name) && !entries.has(name) && size > 0 && size <= limits.get(name),
      'Unexpected ZIP entry, duplicate or oversized asset file')
    expanded += size
    check(expanded <= expandedLimit, "Reusable ZIP exceeds expanded-size limit")
    const local = zip.readUInt32LE(cursor + 42)
    check(local + 30 <= start && zip.readUInt32LE(local) === 0x04034b50 &&
      zip.readUInt16LE(local + 6) === flags && zip.readUInt16LE(local + 8) === method &&
      zip.readUInt32LE(local + 14) === crc && zip.readUInt32LE(local + 18) === compressed &&
      zip.readUInt32LE(local + 22) === size && zip.readUInt16LE(local + 26) === nameSize,
    'ZIP entry headers disagree')
    const body = local + 30 + nameSize + zip.readUInt16LE(local + 28)
    check(body + compressed <= start && compressed > 0 &&
      zip.toString('latin1', local + 30, local + 30 + nameSize) === name &&
      (method !== 0 || compressed === size), 'Invalid ZIP file data')
    entries.set(name, { local, body, compressed, crc, method, size })
    cursor = next
  }
  check(cursor === end, 'Invalid ZIP directory length')
  let offset = 0
  for (const e of [...entries.values()].sort((a, b) => a.local - b.local)) {
    check(e.local === offset, 'Overlapping or unexpected ZIP content')
    offset = e.body + e.compressed
  }
  check(offset === start, 'Unexpected ZIP content')
  return Object.fromEntries([...entries].map(([name, { body, compressed, method, size, crc }]) => {
    const data = zip.subarray(body, body + compressed)
    let bytes
    try { bytes = method === 0 ? data : inflateRawSync(data, { maxOutputLength: size }) }
    catch { invalid('Invalid or oversized compressed ZIP entry') }
    check(bytes.length === size && crc32(bytes) === crc, 'ZIP entry checksum or length mismatch')
    return [name, bytes]
  }))
}

const axis = z.int().min(1).max(2048)
const number = z.number()
const text = z.string()
const hash = z.string().regex(/^[a-f0-9]{64}$/)
const pixels = z.int().nonnegative()
const origin = z.object({ source: text.max(128), sha256: z.object({ png: hash, rgba: hash }) })
const kitEdit = z.strictObject({
  schemaVersion: z.literal(1), recipe: kitEditRecipeSchema, recipeSha256: hash,
  source: z.strictObject({ assetId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/), pngSha256: hash, version: z.int().positive() }),
})
const contract = z.strictObject({
  schemaVersion: z.literal(1), name: text.min(1).max(96), description: text.max(metadataLimit),
  image: z.literal('asset.png'), width: axis, height: axis, pivot: z.tuple([number, number]),
  coordinateSpace: z.literal('top-left-canvas-pixels'), frame: z.int().min(0).max(239),
  source: text.max(128), seed: number.nullable(), renderer: text.max(128).nullable(), rendererRevision: number.nullable(),
  collision: z.strictObject({ x: number, y: number, width: number, height: number }).optional(),
  recipe: z.record(text, z.unknown()).nullable(), renderProfile: z.record(text, z.unknown()).nullable(),
  camera: z.record(text, z.unknown()).optional(), originalProvenance: origin.optional(), kitEdit: kitEdit.optional(),
  generatorPixelsChanged: z.boolean().nullable(),
  buildingConstruction: buildingConstructionSchema.optional(),buildingConstructionPixelsMatch:z.boolean().optional(),
  bounds: z.strictObject({ x: pixels, y: pixels, w: axis, h: axis }),
  margin: z.strictObject({ left: pixels, top: pixels, right: pixels, bottom: pixels }),
  alpha: z.strictObject({ transparent: pixels, partial: pixels, opaque: pixels }),
  pixelGrid: z.strictObject({ step: axis, span: z.tuple([axis, axis]), origin: z.tuple([pixels, pixels]), aligned: z.boolean() }).nullable(),
  palette: z.strictObject({ colors: z.array(z.string().regex(/^#[a-f0-9]{6}$/)).max(256), truncated: z.boolean(), locked: z.boolean(), outsidePalettePixels: pixels }),
  sha256: z.strictObject({ png: hash, rgba: hash }),
})

function verify(bytes, meta) {
  const { width, height, pivot, collision, sha256 } = meta
  check(meta.name.trim() && !meta.name.includes('\0'), 'Invalid reusable asset name')
  check(pivot.every((x, i) => x >= 0 && x <= [width, height][i]), 'Pivot is outside the canvas')
  if (collision) {
    const { x, y, width: w, height: h } = collision
    check(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height,
      'Collision box is outside the canvas')
  }
  check(digest(bytes) === sha256.png, 'PNG hash mismatch')
  check(bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    bytes.readUInt32BE(8) === 13 && bytes.toString('ascii', 12, 16) === 'IHDR' &&
    bytes.readUInt32BE(16) === width && bytes.readUInt32BE(20) === height &&
    bytes[24] === 8 && bytes[25] === 6 && bytes[28] === 0, 'Invalid PNG canvas or encoding')
  let image
  try { image = decode(bytes, 2048) } catch { invalid('Invalid reusable asset PNG') }
  check(image.w === width && image.h === height && image.data.length === width * height * 4 &&
    digest(image.data) === sha256.rgba, 'RGBA hash or canvas mismatch')
  const b = bounds(image)
  check(b && ['x', 'y', 'w', 'h'].every((key) => b[key] === meta.bounds[key]) &&
    b.x === meta.margin.left && b.y === meta.margin.top && width - b.x - b.w === meta.margin.right &&
    height - b.y - b.h === meta.margin.bottom, 'Reusable asset bounds or margins do not match pixels')
  let transparent = 0, partial = 0
  const colors = new Set()
  for (let i = 3; i < image.data.length; i += 4) {
    const alpha = image.data[i]
    if (alpha === 0) transparent++
    else {
      if (alpha < 255) partial++
      if (colors.size < 257) colors.add(image.data.readUIntBE(i - 3, 3))
    }
  }
  check(transparent === meta.alpha.transparent && partial === meta.alpha.partial &&
    width * height - transparent - partial === meta.alpha.opaque, 'Alpha metadata does not match pixels')
  const expectedColors = [...colors].sort((a, b) => a - b).slice(0, 256)
    .map((color) => '#' + color.toString(16).padStart(6, '0'))
  check(expectedColors.length === meta.palette.colors.length &&
    expectedColors.every((color, i) => color === meta.palette.colors[i]) &&
    (colors.size > 256) === meta.palette.truncated &&
    meta.palette.outsidePalettePixels <= width * height - transparent &&
    (meta.palette.locked || meta.palette.outsidePalettePixels === 0), 'Palette metadata does not match pixels')
  return image
}

export const reusableData = text.min(4).max(Math.ceil(zipLimit / 3) * 4)
export function decodeReusableZip(data) {
  const zip = Buffer.from(data, 'base64')
  check(zip.length <= zipLimit && zip.toString('base64') === data, 'Invalid base64 or ZIP exceeds 18 MB')
  return zip
}
export function parseReusableMetadata(json) {
    let raw
    try { raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json)) }
    catch { invalid('Invalid reusable asset metadata JSON') }
    const stack = [[raw, 0]]
    while (stack.length) {
      const [value, depth] = stack.pop()
      check(depth <= 32 && (typeof value !== 'number' || Number.isFinite(value)), 'Invalid reusable metadata value or nesting')
      if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) {
        check(!['__proto__', 'constructor', 'prototype'].includes(key), 'Invalid reusable metadata key')
        stack.push([child, depth + 1])
      }
    }
    const parsed = contract.safeParse(raw)
    check(parsed.success, 'Invalid reusable asset metadata contract')
    const meta = parsed.data
    check(!meta.kitEdit || digest(JSON.stringify(meta.kitEdit.recipe)) === meta.kitEdit.recipeSha256,
      'Kit Edit recipe hash mismatch')
    check(Boolean(meta.buildingConstruction)=== (meta.buildingConstructionPixelsMatch!==undefined),'Incomplete building provenance')
    if(meta.buildingConstruction){
      const b=validateBuildingConstruction(meta.buildingConstruction)
      const match=b.originalPixelSha256===meta.sha256.rgba&&b.originalWidth===meta.width&&b.originalHeight===meta.height&&
        b.originalPivot.every((n,i)=>Math.abs(n-meta.pivot[i])<1e-9)
      check(match===meta.buildingConstructionPixelsMatch,'Building provenance match indicator is invalid')
    }
    return meta
}
export const verifyReusablePixels = verify
export function addReusableAsset(p, store, meta, image) {
    return store.add(p, meta.name, 'Imports', [{ name: 'Imported raster', image }], {
      description: meta.description,
      source: 'Import',
      provenance: 'Spriteforge reusable asset ZIP',
      importedContract: meta,
      ...(meta.kitEdit ? { kitEdit: meta.kitEdit } : {}),
      ...(meta.buildingConstruction ? {buildingConstruction:meta.buildingConstruction} : {}),
      ...(meta.kitEdit && meta.pixelGrid?.aligned && meta.pixelGrid?.origin.every(n => n === 0)
        ? { kitPixelGrid: meta.pixelGrid.step } : {}),
      pivot: [meta.pivot[0] / meta.width, meta.pivot[1] / meta.height],
      ...(meta.collision ? { collision: meta.collision } : {}),
    })
}
register(
  'import.reusable_asset',
  'Import a Spriteforge reusable asset ZIP as a new editable one-layer draft. Checks the original PNG and RGBA hashes.',
  { data: reusableData },
  { data: '<base64 ZIP from export.reusable_asset>' },
  ({ p, store }, { data }) => {
    const entries = readPackage(decodeReusableZip(data))
    const meta = parseReusableMetadata(entries['asset.json'])
    const image = verify(entries['asset.png'], meta)
    return result(addReusableAsset(p, store, meta, image))
  },
)
