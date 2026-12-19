import { z, id, int, register } from './registry.js'
import { bitmap, blit, check, png, decode, region } from './raster.js'
import { findAsset, digest } from './store.js'
import { layout, maskAt, renderMap, terrainBackgroundTile, tiles, validateTiles } from './terrain.js'
import { jsonFile, zip } from './pack.js'
import { readPackage, decodeReusableZip, reusableData } from './reusable-asset-import.js'
import { tilesetGodotProjectFiles } from './tileset-godot-project.js'
import { tilesetTiledFiles } from './tileset-tiled.js'

export const pilotGrid = Object.freeze([
  '11111111000000000000',
  '11111111100000000000',
  '11110011110000011100',
  '11100011110000111110',
  '11110011100000110110',
  '11111111000000111110',
  '01111111000000011100',
  '00111110000000000000',
  '00111111000000000000',
  '00011111111000000000',
  '00001110011110000000',
  '00000000001111100000',
])
const tileSize = 32
const systemSchema = z.enum(['edge16', 'blob47'])
const styleSchema = z.enum(['rounded', 'classic'])
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const tuple = z.tuple([hex, hex, hex, hex])
const paletteSchema = z.array(hex).min(1).max(64)
const profileSchema = z.strictObject({
  palette: paletteSchema, locked: z.boolean(),
  materials: z.strictObject({ grass: tuple.optional(), water: tuple.optional() }),
})
const recipeSchema = z.strictObject({
  version: z.literal(1), rendererRevision: z.literal(1), tileSize: z.literal(tileSize),
  foreground: z.literal('grass'), background: z.literal('water'),
  system: systemSchema, edgeStyle: styleSchema, seed: int(0, 2147483647), extend: z.boolean(),
  preset: z.enum(['shore', 'project']), profile: profileSchema,
})
const shore = {
  locked: true,
  palette: ['#35582e','#477438','#639440','#79a94a','#98bf56','#b6d27c',
    '#294f56','#215988','#277ea5','#3da4c1','#7cd4df','#95e0d2','#abdfe4'],
  materials: {},
}
function profile(style) {
  const { palette, locked, materials: { grass, water } = {} } = style
  return profileSchema.parse({ palette: palette.map(c => c.toLowerCase()), locked, materials: {
    ...(grass ? { grass: grass.map(c => c.toLowerCase()) } : {}),
    ...(water ? { water: water.map(c => c.toLowerCase()) } : {}),
  } })
}
const gridSchema = z.array(z.string().regex(/^[01]{1,32}$/)).min(1).max(32)
  .refine(grid => grid.every(row => row.length === grid[0].length), 'Map rows must share one width')
const fields = {
  system: systemSchema.optional(), edgeStyle: styleSchema.optional(),
  seed: int(0, 2147483647).optional(), preset: z.enum(['shore', 'project']).optional(),
  assetId: id.optional(), grid: gridSchema.optional(), recipe: recipeSchema.optional(),
}
const example = { system: 'blob47', seed: 37 }
function source(ctx, o) {
  const explicit = o.system !== undefined || o.edgeStyle !== undefined || o.seed !== undefined || o.preset !== undefined
  check(!(o.recipe && (explicit || o.assetId)) && !(o.assetId && explicit), 'Choose a stored map, a standalone recipe, or generator settings')
  if (o.assetId) {
    const map = findAsset(ctx.p, o.assetId)
    check(map.grid && map.atlasId, 'Choose a linked tilemap with a Grass + Water atlas')
    const asset = findAsset(ctx.p, map.atlasId)
    const info = asset.tileset
    check(info && map.tileSize === tileSize && info.tileSize === tileSize &&
      info.foreground === 'grass' && info.background === 'water' && ['edge16','blob47'].includes(info.system),
      'Existing map must use the 32px Grass + Water 16/47 layout')
    return { image: ctx.store.render(asset), grid: gridSchema.parse(o.grid ?? map.grid),
      recipe: recipeSchema.parse({ version: 1, rendererRevision: 1, tileSize, foreground: 'grass', background: 'water',
        preset: info.preset ?? 'project', system: info.system, seed: info.seed, extend: Boolean(info.extend),
        edgeStyle: info.edgeStyle, profile: profile(info.renderProfile ?? ctx.p.style) }),
      storedMap: map, originalInfo: info }
  }
  const preset = o.preset ?? 'shore'
  const recipe = o.recipe ?? recipeSchema.parse({
    version: 1, rendererRevision: 1, tileSize, foreground: 'grass', background: 'water',
    system: o.system ?? 'blob47', seed: o.seed ?? 37, edgeStyle: o.edgeStyle ?? 'rounded',
    extend: false, preset, profile: profile(preset === 'shore' ? shore : ctx.p.style),
  })
  return { image: tiles(recipe, recipe.profile).image, grid: o.grid ?? pilotGrid, recipe }
}
const rgba = image => digest(image.data)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
function paletteOf(image, allowed) {
  const seen = new Set(), locked = allowed.locked ? new Set(allowed.palette.map(c => parseInt(c.slice(1), 16))) : null
  let partial = 0, outside = 0, opaque = 0
  for (let i = 0; i < image.data.length; i += 4) {
    const a = image.data[i + 3]
    if (!a) continue
    if (a === 255) opaque++
    else partial++
    const c = image.data.readUIntBE(i, 3)
    if (seen.size <= 64) seen.add(c)
    if (locked && !locked.has(c)) outside++
  }
  return { colors: [...seen].sort((a,b)=>a-b).map(c => '#' + c.toString(16).padStart(6,'0')), partial, outside, opaque }
}
function inspect(input) {
  const { image, grid, recipe } = input
  const info = { ...recipe, ...layout(recipe.system), renderProfile: recipe.profile }
  const validation = validateTiles(image, info)
  if (input.originalInfo) check(
    same(input.originalInfo.masks, info.masks) && same(input.originalInfo.lookup, info.lookup) &&
    input.originalInfo.columns === info.columns, 'Stored tile mapping is not compatible with the pilot')
  check(!validation.errors.length, validation.errors.join('; '))
  const { columns, masks, lookup, directions } = info
  const grassRows = image.h / tileSize, rows = grassRows + 1
  const waterTileId = grassRows * columns
  const water = terrainBackgroundTile(info, recipe.profile)
  const atlas = blit(bitmap(image.w, image.h + tileSize), image)
  blit(atlas, water, 0, image.h)
  const entries = masks.map((mask, id) => ({ id, col: id % columns, row: Math.floor(id / columns), mask, material: 'grass' }))
  entries.push({ id: waterTileId, col: 0, row: grassRows, mask: null, material: 'water' })
  const width = grid[0].length, height = grid.length
  const cells = grid.flatMap((row,y) => [...row].map((v,x) =>
    v === '1' ? lookup[maskAt(grid,x,y,recipe.extend)] : waterTileId))
  const preview = renderMap(grid, image, info, recipe.profile)
  const recomposed = bitmap(preview.w, preview.h)
  const byId = new Map(entries.map(e => [e.id, region(atlas, e.col * tileSize, e.row * tileSize, tileSize, tileSize)]))
  cells.forEach((id,i) => blit(recomposed, byId.get(id), (i%width)*tileSize, Math.floor(i/width)*tileSize))
  check(recomposed.data.equals(preview.data), 'Tile IDs do not reproduce the editor preview')
  const colors = paletteOf(atlas, recipe.profile)
  const occupied = new Set(entries.map(e => e.id))
  let wrongAlpha = Boolean(colors.partial || colors.opaque !== entries.length * tileSize * tileSize)
  for (let y = 0; !wrongAlpha && y < atlas.h; y++) for (let x = 0; x < atlas.w; x++) {
    const tile = Math.floor(y / tileSize) * columns + Math.floor(x / tileSize)
    if (atlas.data[(y * atlas.w + x) * 4 + 3] !== (occupied.has(tile) ? 255 : 0)) {
      wrongAlpha = true
      break
    }
  }
  if (wrongAlpha) validation.errors.push('Atlas has missing tile pixels, partial alpha or filled padding')
  if (colors.outside || colors.colors.length > 64) validation.errors.push('Atlas exceeds the pilot palette')
  if (validation.errors.length) validation.status = 'Failed'
  const atlasBytes = png(atlas), mapBytes = png(preview)
  const sha256 = { png: digest(atlasBytes), rgba: rgba(atlas) }
  const tileset = { schemaVersion: 1, tileSize, system: recipe.system, columns, rows, waterTileId,
    image: 'atlas.png', lookup, directions, tiles: entries, recipe, palette: colors.colors, sha256 }
  const map = { schemaVersion: 1, width, height, tileSize, tileset: 'tileset.json', grid, cells,
    atlasSha256: sha256.png, sha256: { png: digest(mapBytes), rgba: rgba(preview) } }
  return { ...input, info, validation, tileset, map, preview, atlasBytes, mapBytes }
}
function permitted(pilot) {
  const { errors, seams } = pilot.validation
  check(!errors.length && seams === 0, errors[0] || 'Atlas has ' + seams + ' incompatible edges', 'TILESET_QA_FAILED')
}
function publicResult({ tileset, map, validation }) { return { tileset, map, validation } }

function assertMatchingMap(ctx, pilot, o) {
  if (!pilot.storedMap || o.grid) return
  const { storedMap, preview } = pilot
  const layer = storedMap.layers[0]
  check(storedMap.width === preview.w && storedMap.height === preview.h &&
    ctx.store.pixels(storedMap, layer.pixels).data.equals(preview.data),
    'Saved terrain pixels differ from its linked atlas; preview an explicit grid or repair the saved map', 'CONFLICT')
}

function save(ctx, pilot, name) {
  permitted(pilot)
  const { p, store } = ctx
  const nameBase = name ?? 'Grass + Water (' + pilot.recipe.system + ')'
  const a = store.add(p, nameBase.slice(0, 88) + ' atlas', 'Terrain', [{ name: 'Tiles', image: pilot.image }], {
    source: 'Autotile', seed: pilot.recipe.seed, tileSize, tileset: pilot.info,
  })
  const map = store.add(p, nameBase, 'Environments', [{ name: 'Terrain', image: pilot.preview }], {
    grid: [...pilot.grid], tileSize, atlasId: a.id, references: [a.id],
  })
  return { assetId: map.id, atlasId: a.id, ...publicResult(pilot) }
}

register('tileset.preview', 'Preview a 32px Grass+Water pilot atlas and editable terrain grid without mutating the project.',
  fields, example, (ctx,o) => {
    const p = inspect(source(ctx,o))
    assertMatchingMap(ctx,p,o)
    return { ...publicResult(p), data: p.mapBytes.toString('base64'), atlasData: p.atlasBytes.toString('base64'),
      fileName: 'preview.png', mimeType: 'image/png' }
  }, 'read')
register('tileset.export', 'Export a validated terrain atlas, stable tile IDs, cell map, and complete Godot project.',
  fields, example, (ctx,o) => {
    const p = inspect(source(ctx,o))
    assertMatchingMap(ctx,p,o)
    permitted(p)
    const bytes = zip({ 'atlas.png': p.atlasBytes, 'preview.png': p.mapBytes, 'tileset.json': jsonFile(p.tileset),
      'map.json': jsonFile(p.map), ...tilesetTiledFiles(p.tileset, p.map), ...Object.fromEntries(Object.entries(tilesetGodotProjectFiles())
        .map(([name, content]) => [name, Buffer.from(content, 'utf8')])) }, { mtime: new Date(2000, 0, 1) })
    return { ...publicResult(p), data: bytes.toString('base64'), fileName: 'grass-water-' + p.recipe.system + '.zip',
      mimeType: 'application/zip' }
  }, 'read')
const name = z.string().trim().min(1).max(96).optional()
register('tileset.save', 'Save validated atlas and linked map as two new editable assets in one revision.',
  { ...fields, name }, example, (ctx,o) => {
    const p = inspect(source(ctx,o))
    assertMatchingMap(ctx,p,o)
    return save(ctx,p,o.name)
  })
register('tileset.import', 'Import a SpriteForge terrain package after verifying pixels, mapping and metadata; never execute bundled project scripts.',
  { data: reusableData, name }, { data: '<ZIP base64>' }, (ctx,o) => {
    const allowed = new Map([
      ['atlas.png', 2_000_000], ['preview.png', 5_000_000], ['tileset.json', 96_000], ['map.json', 96_000],
      ...Object.keys(tilesetGodotProjectFiles()).map(file => [file, 64_000]),
    ])
    const files = readPackage(decodeReusableZip(o.data), count => count === allowed.size + 1
      ? new Map([...allowed, ['tiled.tmj', 128_000]]) : allowed, 8_000_000)
    let tilesetMeta, mapMeta, full
    try {
      tilesetMeta = JSON.parse(files['tileset.json'].toString('utf8'))
      mapMeta = JSON.parse(files['map.json'].toString('utf8'))
      full = decode(files['atlas.png'], 1024)
    } catch { check(false,'Invalid terrain package metadata or PNG') }
    const recipe = recipeSchema.parse(tilesetMeta?.recipe)
    const { columns, masks } = layout(recipe.system)
    const h = Math.ceil(masks.length / columns) * tileSize
    check(full.w === columns * tileSize && full.h === h + tileSize, 'Invalid terrain atlas size')
    const grid = gridSchema.parse(mapMeta?.grid)
    const p = inspect({ recipe, grid, image: region(full,0,0,full.w,h) })
    const mapImage = decode(files['preview.png'], 1024)
    check(same(p.tileset, tilesetMeta) && same(p.map, mapMeta) &&
      digest(files['atlas.png']) === p.tileset.sha256.png && atlasMatches(full, p) &&
      digest(files['preview.png']) === p.map.sha256.png && rgba(mapImage) === p.map.sha256.rgba,
      'Terrain package metadata, IDs or pixels do not match')
    return save(ctx,p,o.name)
  })
function atlasMatches(image,pilot) { return rgba(image) === pilot.tileset.sha256.rgba }
