import { asset, frameIndex, register } from './registry.js'
import { bounds, check, png } from './raster.js'
import { digest, findAsset } from './store.js'
import { zip, jsonFile } from './pack.js'
import { validateBuildingConstruction } from './building-constructor-schema.js'
import { itemKitCamera } from './item-kit.js'

export function snapshotRenderProfile(style) {
  const { palette, locked, lighting, outlineColor, materials } = style
  return structuredClone({ palette, locked, lighting, outlineColor, materials })
}

function pixelGrid(a) {
  if (Number.isSafeInteger(a.kitPixelGrid) && a.kitPixelGrid > 0 &&
    a.kitPixelGrid <= Math.min(a.width, a.height)) {
    const step = a.kitPixelGrid
    return { step, span: [a.width, a.height].map(n => Math.floor(n / step) * step), origin: [0, 0] }
  }
  const { style, revision, width, height, resolution } = a.generator ?? {}
  if (style !== 'pixel' || revision !== 2 || width !== a.width || height !== a.height || !resolution) return null
  const step = Math.max(1, Math.min(Math.floor(Math.min(width, height) / 16), Math.round(Math.max(width, height) / resolution)))
  const span = [width, height].map(d => Math.floor(d / step) * step)
  return { step, span, origin: [width, height].map((d, i) => Math.floor((d - span[i]) / 2)) }
}

function aligned({ data, w, h }, { step, origin: [ox, oy], span: [sw, sh] }) {
  if (step === 1) return true
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const current = (y * w + x) * 4
    if (x < ox || y < oy || x >= ox + sw || y >= oy + sh) {
      if (data[current + 3]) return false
      continue
    }
    const reference = ((y - (y - oy) % step) * w + x - (x - ox) % step) * 4
    if (data[current + 3] !== data[reference + 3] ||
      (data[current + 3] && data.readUIntBE(current, 3) !== data.readUIntBE(reference, 3))) return false
  }
  return true
}

export function describeAssetContract(a, image, bytes, style, frame) {
  const box = bounds(image)
  check(box, 'Cannot export an empty reusable asset')
  const palette = new Set()
  let transparent = 0, partial = 0
  const profile = a.renderProfile ?? null
  const allowed = new Set((style.palette ?? []).map(hex => parseInt(hex.slice(1), 16)))
  let outsidePalettePixels = 0, tooManyColors = false
  for (let i = 0; i < image.data.length; i += 4) {
    const alpha = image.data[i + 3]
    if (!alpha) { transparent++; continue }
    if (alpha < 255) partial++
    const c = image.data.readUIntBE(i, 3)
    if (style.locked && !allowed.has(c)) outsidePalettePixels++
    if (palette.size < 257) palette.add(c)
    tooManyColors ||= palette.size > 256
  }
  const paletteColors = [...palette].sort((x, y) => x - y).slice(0, 256)
    .map(n => '#' + n.toString(16).padStart(6, '0'))
  const { w: width, h: height } = image
  const margin = { left: box.x, top: box.y, right: width - box.x - box.w, bottom: height - box.y - box.h }
  const normalized = a.pivot ?? [0.5, 0.5]
  check(normalized.length === 2 && normalized.every(n => Number.isFinite(n) && n >= 0 && n <= 1), 'Pivot is outside the canvas')
  const pixelHash = digest(image.data)
  const grid = pixelGrid(a)
  const collision = a.collision
  if (collision) {
    const { x, y, width: w, height: h } = collision
    check([x, y, w, h].every(Number.isFinite) && x >= 0 && y >= 0 && w > 0 && h > 0 &&
      x + w <= width && y + h <= height, 'Collision box is outside the canvas')
  }
  return {
    schemaVersion: 1, name: a.name, description: a.description || '',
    image: 'asset.png', width, height, pivot: [normalized[0] * width, normalized[1] * height],
    coordinateSpace: 'top-left-canvas-pixels', frame,
    source: a.source, seed: a.seed ?? null, renderer: a.renderer ?? null, rendererRevision: a.artVersion ?? null,
    ...(collision ? { collision } : {}),
    recipe: a.generator ?? null, renderProfile: profile,
    ...(a.generator?.projection === 'item-kit' ? { camera: a.generator.camera??itemKitCamera } : {}),
    generatorPixelsChanged: a.generatedPixelHash ? a.generatedPixelHash !== pixelHash : null,
    bounds: box, margin,
    alpha: { transparent, partial, opaque: width * height - transparent - partial },
    pixelGrid: grid ? { ...grid, aligned: aligned(image, grid) } : null,
    palette: { colors: paletteColors, truncated: tooManyColors, locked: style.locked, outsidePalettePixels },
    sha256: { ...(bytes===null?{}:{png:digest(bytes)}), rgba: pixelHash },
    ...(a.kitEdit ? { kitEdit: a.kitEdit } : {}),
    ...(a.buildingConstruction ? { buildingConstruction: validateBuildingConstruction(a.buildingConstruction),
      buildingConstructionPixelsMatch: a.buildingConstruction.originalPixelSha256===pixelHash &&
        a.buildingConstruction.originalWidth===width && a.buildingConstruction.originalHeight===height &&
        a.buildingConstruction.originalPivot.every((n,i)=>Math.abs(n-normalized[i]*[width,height][i])<1e-9) } : {}),
    ...(a.importedContract ? { originalProvenance: a.importedContract.originalProvenance ?? { source: a.importedContract.source, sha256: a.importedContract.sha256 } } : {}),
  }
}

// Raster-only validation for read-only QA. Existing exports always supply the PNG
// bytes and retain their original metadata shape and hash ordering.
export function describeAssetRasterContract(a,image,style,frame){
  return describeAssetContract(a,image,null,style,frame)
}

register(
  'export.reusable_asset',
  'Export one full-canvas frame as asset.png and asset.json with pixel-space pivot, provenance, actual palette, bounds and PNG/RGBA hashes.',
  { ...asset, frame: frameIndex.default(0) },
  { assetId: 'cottage' },
  ({ p, store }, { assetId, frame }) => {
    const a = findAsset(p, assetId)
    check(a.frames[frame], 'No such frame')
    const image = store.render(a, frame)
    const bytes = png(image)
    const metadata = describeAssetContract(a, image, bytes, p.style, frame)
    return { fileName: a.id + '-asset.zip', mimeType: 'application/zip', metadata,
      data: zip({ 'asset.png': bytes, 'asset.json': jsonFile(metadata) }).toString('base64') }
  },
  'read',
)
