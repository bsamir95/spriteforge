import {normalizeVariantDistribution} from './quiet-variant-distribution.js'
import { bitmap, blit, check, decode, region } from './raster.js'
import { layout, validateTiles } from './terrain.js'
import { normalizeOrganicBoundary } from './organic-boundary.js'

const tileSize = 32
const side = tileSize - 1
const columns = 8
const rows = 7
const width = tileSize * columns
const height = tileSize * rows
const maxBytes = 512 * 1024
const signature = Buffer.from('89504e470d0a1a0a', 'hex')
const blob = layout('blob47')
const maskSet = new Set(blob.masks)
const sides = ['north', 'east', 'south', 'west']
const positions = [(i) => [i, 0], (i) => [side, i], (i) => [i, side], (i) => [0, i]]

function sourceIndex(id) {
  check(Number.isInteger(id) && id >= 0 && id < columns * rows, 'Authored tile ID must be 0–55')
  return id
}

export function decodeAuthoredPng(data, w = width, h = height, label = "Authored atlas") {
  check(typeof data === 'string' || data instanceof Uint8Array, 'Expected an authored atlas PNG')
  if (typeof data === 'string') check(data.length <= Math.ceil(maxBytes / 3) * 4, 'Authored atlas PNG exceeds 512 KiB')
  else check(data.byteLength <= maxBytes, 'Authored atlas PNG exceeds 512 KiB')
  const sourceBytes = Buffer.from(data, 'base64')
  check(sourceBytes.length <= maxBytes && (typeof data !== 'string' || sourceBytes.toString('base64') === data),
    'Invalid authored atlas base64 or PNG exceeds 512 KiB')
  check(sourceBytes.length >= 33 && sourceBytes.subarray(0, 8).equals(signature) &&
    sourceBytes.readUInt32BE(8) === 13 && sourceBytes.toString('ascii', 12, 16) === 'IHDR' &&
    sourceBytes.readUInt32BE(16) === w && sourceBytes.readUInt32BE(20) === h &&
    ((sourceBytes[24] === 8 && [2, 6].includes(sourceBytes[25])) ||
      (sourceBytes[25] === 3 && [1, 2, 4, 8].includes(sourceBytes[24]))) && sourceBytes[26] === 0 &&
    sourceBytes[27] === 0 && sourceBytes[28] === 0,
  `${label} must be a non-interlaced ${w}×${h} RGB, RGBA or indexed PNG`)
  let source
  try { source = decode(sourceBytes, Math.max(w, h)) } catch { check(false, 'Invalid authored atlas PNG') }
  check(source.w === w && source.h === h && source.data.length === w * h * 4, 'Invalid authored atlas raster')
  for (let i = 3; i < source.data.length; i += 4)
    check(source.data[i] === 0 || source.data[i] === 255, 'Authored atlas requires binary alpha')
  return { source, sourceBytes }
}

const extract = (source, tileId) => region(source,
  tileId % columns * tileSize, Math.floor(tileId / columns) * tileSize, tileSize, tileSize)
const pixel = (image, x, y) => image.data.readUInt32BE((y * tileSize + x) * 4)

function mismatch(a, sideIndex, b) {
  const first = positions[sideIndex], opposite = positions[(sideIndex + 2) % 4]
  for (let offset = 0; offset < tileSize; offset++)
    if (pixel(a, ...first(offset)) !== pixel(b, ...opposite(offset))) return offset
  return -1
}

export function readAuthoredAtlas(data, assignments = [], backgroundTileId = 48, variants = [], distribution, boundaryInput, weightsInput) {
  const boundary=boundaryInput&&normalizeOrganicBoundary(boundaryInput)
  check(distribution === undefined || distribution === 'neighbor' || distribution === 'quiet', 'Unknown authored distribution')
  sourceIndex(backgroundTileId)
  check(Array.isArray(assignments) && assignments.length <= blob.masks.length, 'Too many authored assignments')
  const changed = new Map()
  for (const entry of assignments) {
    check(entry && typeof entry === 'object' && !Array.isArray(entry) &&
      Object.keys(entry).length === 2 && Object.hasOwn(entry, 'mask') && Object.hasOwn(entry, 'tileId') &&
      maskSet.has(entry.mask), 'Invalid authored mask assignment')
    check(!changed.has(entry.mask), 'Duplicate authored mask')
    changed.set(entry.mask, sourceIndex(entry.tileId))
  }
  const resolved = blob.masks.map((mask, i) => ({ mask, tileId: changed.get(mask) ?? i }))
  const used = new Set([backgroundTileId, ...resolved.map(({ tileId }) => tileId)])
  check(used.size === blob.masks.length + 1, 'Duplicate authored source tile or background conflicts with an assignment')
  check(Array.isArray(variants) && variants.length <= 7, 'Too many authored variation slots')
  const variantList = variants.map(entry => {
    check(entry && Object.keys(entry).length === 2 && (maskSet.has(entry.mask) || (entry.mask === null && !!distribution)), 'Invalid authored variation mask')
    const tileId = sourceIndex(entry.tileId)
    check(!used.has(tileId), 'Variation source tile conflicts with a role or another variation')
    used.add(tileId)
    return { mask: entry.mask, tileId }
  }).sort((a, b) => (a.mask ?? -1) - (b.mask ?? -1) || a.tileId - b.tileId)
  const variantWeights=normalizeVariantDistribution(distribution,weightsInput,1+variantList.filter(v=>v.mask===255).length,1+variantList.filter(v=>v.mask===null).length)
  const { source, sourceBytes } = decodeAuthoredPng(data)
  const tiles = new Map()
  const palette = new Set()
  for (const id of used) {
    const tile = extract(source, id)
    for (let p = 0; p < tile.data.length; p += 4) {
      check(tile.data[p + 3] === 255, 'Active authored tile ' + id + ' must be opaque')
      palette.add(tile.data.readUIntBE(p, 3))
      check(palette.size <= 64, 'Active authored tiles exceed 64 colors')
    }
    tiles.set(id, tile)
  }
  const background = tiles.get(backgroundTileId)
  const image = bitmap(width, tileSize * Math.ceil(blob.masks.length / columns))
  const shore = []
  let shorePairsChecked = 0
  resolved.forEach(({ mask, tileId }, i) => {
    const tile = tiles.get(tileId)
    blit(image, tile, i % columns * tileSize, Math.floor(i / columns) * tileSize)
    for (let k = 0; k < sides.length; k++) {
      if (mask & (1 << k)) continue
      shorePairsChecked++
      const offset = mismatch(tile, k, background)
      if (offset >= 0) shore.push({ tile: i, sourceTile: tileId, mask, side: sides[k], neighbor: backgroundTileId, offset })
    }
  })
  const repeat = []
  for (const k of [0, 1]) {
    const offset = mismatch(background, k, background)
    if (offset >= 0) repeat.push({ sourceTile: backgroundTileId, side: sides[k], neighbor: backgroundTileId, offset })
  }
  const variantErrors = []
  let variantPairs = 0
  const alternativeTiles = variantList.map(({ mask, tileId }) => {
    const canonical = mask === null ? {tileId:backgroundTileId} : resolved.find(role => role.mask === mask)
    const tile = tiles.get(tileId), baseTile = tiles.get(canonical.tileId)
    for (const [sideIndex, side] of sides.entries()) {
      variantPairs++
      const coords = positions[sideIndex]
      for (let offset = 0; offset < tileSize; offset++) {
        if (pixel(tile, ...coords(offset)) === pixel(baseTile, ...coords(offset))) continue
        variantErrors.push({ sourceTile: tileId, side, neighbor: canonical.tileId, offset })
        break
      }
    }
    return { mask, tileId, tile }
  })
  const legacy = validateTiles(image, { ...blob, tileSize })
  const validation = {
    ...legacy,
    status: legacy.errors.length ? 'Failed' : legacy.seams || shore.length || repeat.length || variantErrors.length ? 'Warning' : 'Passed',
    pairsChecked: legacy.pairsChecked + shorePairsChecked + 2 + variantPairs,
    seams: legacy.seams + shore.length + repeat.length + variantErrors.length,
    examples: [...legacy.examples, ...shore, ...repeat, ...variantErrors].slice(0, 8),
    foregroundSeams: legacy.seams,
    backgroundSeams: shore.length,
    repeatSeams: repeat.length,
    backgroundExamples: shore.slice(0, 8),
    repeatExamples: repeat,
    palette: [...palette].sort((a, b) => a - b).map((rgb) => '#' + rgb.toString(16).padStart(6, '0')),
  }
  return { image, background, source, sourceBytes, assignments: resolved, backgroundTileId, variants: variantList, alternativeTiles, validation, ...(distribution ? {distribution} : {}), ...(variantWeights ? {variantWeights} : {}), ...(boundary ? {boundary} : {}) }
}
