import {distributionSchema,variantWeightsSchema} from './quiet-variant-distribution.js'
import { z, id, int, register, edit } from './registry.js'
import { bitmap, blit, check, png, decode, region } from './raster.js'
import { findAsset, digest, editable } from './store.js'
import { authoredTerrainChoice, layout, maskAt, renderMap, terrainBackgroundTile, terrainSurfaceChoice, terrainVariants, tiles, validateTiles } from './terrain.js'
import { jsonFile, zip } from './pack.js'
import { readPackage, decodeReusableZip, reusableData } from './reusable-asset-import.js'
import { godotEditableFilenames, tilesetGodotProjectFiles } from './tileset-godot-project.js'
import { tilesetTiledFiles } from './tileset-tiled.js'
import { decodeAuthoredPng, readAuthoredAtlas } from './authored-tileset.js'
import { baseTileAtlas, repairBaseTile } from './base-tile-atlas.js'
import { organicBoundarySchema } from './organic-boundary.js'
import {normalizeVariantOverrides,variantOverridesSchema,pruneVariantOverrides,writeVariantOverrides} from './tile-variant-overrides.js'
import {linkedScenesToRefresh,verifyLinkedSceneSnapshot,refreshLinkedScenePreview} from './scene-linked-refresh.js'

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
const stonePilotGrid = Object.freeze([
  '000000000000000000000000',
  '000000000000000110000000',
  '000000000000001110000000',
  '000000000000011110000000',
  '000000110000111100000000',
  '000011111111111110000000',
  '111111111111111111000000',
  '111111111111111111111111',
  '001111110000111111111111',
  '000001100000111110001100',
  '000001100000011100000000',
  '000000110000001100000000',
  '000000110000000100000000',
  '000000000000000000000000',
])
const tileSize = 32
const systemSchema = z.enum(['edge16', 'blob47'])
const styleSchema = z.enum(['rounded', 'classic'])
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const tuple = z.tuple([hex, hex, hex, hex])
// Project palettes may have 256 colors; the generated atlas remains capped at 64 used colors.
const paletteSchema = z.array(hex).min(1).max(256)
const profileSchema = z.strictObject({
  palette: paletteSchema, locked: z.boolean(),
  materials: z.strictObject({ grass: tuple.optional(), water: tuple.optional(), stone: tuple.optional(), soil: tuple.optional() }),
})
const recipeSchema = z.strictObject({
  version: z.literal(1), rendererRevision: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7), z.literal(8), z.literal(9)]), tileSize: z.literal(tileSize),
  foreground: z.enum(['grass','stone','soil']), background: z.enum(['water','grass']),
  system: systemSchema, edgeStyle: styleSchema, seed: int(0, 2147483647), extend: z.boolean(),
  preset: z.enum(['shore', 'project']), profile: profileSchema,
}).refine(r => r.rendererRevision < 2 || r.edgeStyle === 'rounded', 'Natural surface requires rounded edges')
  .refine(r => (r.rendererRevision >= 3 && r.rendererRevision <= 7 || r.rendererRevision === 9) ? r.system === 'blob47' && r.foreground === ([7,9].includes(r.rendererRevision) ? 'soil' : 'stone') && r.background === 'grass'
    : r.foreground === 'grass' && r.background === 'water' && (r.rendererRevision !== 8 || r.system === 'blob47'), 'Trail presets require rounded Blob47 and a compatible foreground over grass')
const shore = {
  locked: true,
  palette: ['#35582e','#477438','#639440','#79a94a','#98bf56','#b6d27c',
    '#294f56','#215988','#277ea5','#3da4c1','#7cd4df','#95e0d2','#abdfe4'],
  materials: {},
}
const naturalShore = {
  locked: true,
  palette: ['#344d30', '#48633a', '#587a44', '#62874b', '#739453', '#829f5e', '#94aa6c',
    '#666c46', '#7e8257', '#929573', '#254c61', '#2c586b', '#326474', '#3b707d',
    '#487b85', '#579096', '#719f9d', '#92b8b1'],
  materials: {
    grass: ['#48633a', '#587a44', '#62874b', '#739453'],
    water: ['#254c61', '#2c586b', '#326474', '#487b85'],
  },
}
const sandyShore = {
  ...naturalShore,
  palette: [...naturalShore.palette, '#716447', '#95845a', '#af9c6b', '#718d80', '#4c8b87', '#397480', '#465d36'],
}
const mossyShore = {
  locked: true,
  palette: ['#394832','#485834','#52683a','#5f7541','#6c8148','#7b8d51','#89955a','#9b9c64',
    '#4b493e','#5e594b','#716957','#857b64','#958a73','#a79a82','#b6aa90','#c2b79c'],
  materials: { grass: ['#485834','#5f7541','#6c8148','#7b8d51'],
    stone: ['#514e42','#756c59','#94866d','#a99c80'] },
}
const earthenTrail = {
  locked: true,
  palette: [...mossyShore.palette, '#63503f', '#81694e', '#947956', '#a88a61', '#70593f', '#8b7250'],
  materials: { ...mossyShore.materials, soil: ['#63503f','#81694e','#947956','#a88a61'] },
}
const organicTrail = { ...earthenTrail, palette: [...earthenTrail.palette, '#5c7240', '#647944', '#7b644b', '#886f51'] }
function profile(style, stonePath = false, organic = false) {
  const { palette, locked, materials: { grass, water, stone, soil } = {} } = style
  return profileSchema.parse({ palette: palette.map(c => c.toLowerCase()), locked, materials: {
    ...(grass ? { grass: grass.map(c => c.toLowerCase()) } : {}),
    ...(water && !stonePath ? { water: water.map(c => c.toLowerCase()) } : {}),
    ...(stone && stonePath ? { stone: stone.map(c => c.toLowerCase()) } : {}),
    ...(soil && organic ? { soil: soil.map(c => c.toLowerCase()) } : {}),
  } })
}
const gridSchema = z.array(z.string().regex(/^[01]{1,32}$/)).min(1).max(32)
  .refine(grid => grid.every(row => row.length === grid[0].length), 'Map rows must share one width')
const authoredSchema = z.strictObject({
  png: z.string().min(4).max(699_052),
  extendEdges: z.boolean().optional(),
  assignments: z.array(z.strictObject({ mask: int(0,255), tileId: int(0,55) })).max(47).optional(),
  backgroundTileId: int(0,55).optional(),
  variants: z.array(z.strictObject({ mask: z.union([int(0,255),z.null()]), tileId: int(0,55) })).max(7).optional(),
  distribution: distributionSchema.optional(),
  variantWeights:variantWeightsSchema.optional(),
  boundary: organicBoundarySchema.optional(),
})
const basePng = z.string().min(4).max(87_384)
const baseOptions = { repairEdges: z.boolean().optional(), variants: z.boolean().optional(), boundary:organicBoundarySchema.optional(), distribution:distributionSchema.optional(), variantWeights:variantWeightsSchema.optional() }
const baseTilesSchema = z.union([
  z.strictObject({ foregroundPng: basePng, backgroundPng: basePng, foregroundVariantPngs:z.array(basePng).max(3).optional(), backgroundVariantPngs:z.array(basePng).max(3).optional(), ...baseOptions }),
  z.strictObject({ foregroundAssetId: id, backgroundAssetId: id, foregroundVariantAssetIds:z.array(id).max(3).optional(), backgroundVariantAssetIds:z.array(id).max(3).optional(), ...baseOptions }),
])
const fields = {
  system: systemSchema.optional(), edgeStyle: styleSchema.optional(),
  seed: int(0, 2147483647).optional(), preset: z.enum(['shore', 'project']).optional(),
  assetId: id.optional(), grid: gridSchema.optional(), recipe: recipeSchema.optional(),
  surface: z.enum(['original', 'natural', 'sandy']).optional(),
  materialPair: z.enum(['grass-water', 'grass-stone', 'grass-flagstone', 'grass-soil', 'grass-soil-organic']).optional(),
  authored: authoredSchema.optional(), baseTiles: baseTilesSchema.optional(), variantOverrides:variantOverridesSchema.optional(),
}
const example = { system: 'blob47', seed: 37 }
function source(ctx, o) {
  if(o.variantOverrides?.length)check(o.authored||o.baseTiles||o.assetId,'Manual variants require an authored 32px Blob47 map')
  const explicit = o.system !== undefined || o.edgeStyle !== undefined || o.seed !== undefined || o.preset !== undefined || o.surface !== undefined || o.materialPair !== undefined
  check([explicit, !!o.assetId, !!o.recipe, !!o.authored, !!o.baseTiles].filter(Boolean).length <= 1,
    'Choose a pair of base tiles, PNG atlas, stored map, standalone recipe, or generator settings')
  if (o.authored || o.baseTiles) {
    let { png: data, assignments, backgroundTileId, variants, distribution, boundary,variantWeights } = o.authored ?? {}
    let baseTileRepair
    if (o.baseTiles) {
      const input = o.baseTiles
      const resolve = (key, label) => {
        if (input[key + 'Png']) return decodeAuthoredPng(input[key + 'Png'], tileSize, tileSize, label).source
        const asset = findAsset(ctx.p, input[key + 'AssetId'])
        check(asset.width === tileSize && asset.height === tileSize, label + ' must be 32×32')
        return ctx.store.render(asset)
      }
      const labels = { foreground: 'Foreground tile', background: 'Background tile' }
      const bases = { foreground: resolve('foreground', labels.foreground), background: resolve('background', labels.background) }
      if (input.repairEdges) {
        baseTileRepair = {}
        for (const key of ['foreground', 'background']) {
          const before = bases[key]
          const { image, changedPixels } = repairBaseTile(before, labels[key])
          baseTileRepair[key] = { beforePng: png(before).toString('base64'), afterPng: png(image).toString('base64'), changedPixels }
          bases[key] = image
        }
      }
      const alternatives = key => (input[key+'VariantPngs'] ?? input[key+'VariantAssetIds'] ?? []).map((value,index)=>{
        const label=labels[key]+' alternative '+(index+1)
        if(input[key+'VariantPngs'])return decodeAuthoredPng(value,tileSize,tileSize,label).source
        const asset=findAsset(ctx.p,value)
        check(asset.width===tileSize&&asset.height===tileSize,label+' must be 32×32')
        return ctx.store.render(asset)
      })
      const generated = baseTileAtlas(bases.foreground, bases.background, {
        ...input, foregroundVariants:alternatives('foreground'), backgroundVariants:alternatives('background')
      })
      data = png(generated.atlas)
      variants = generated.alternatives
      distribution=generated.distribution
      variantWeights=generated.variantWeights
      boundary=generated.boundary
    }
    const authored = readAuthoredAtlas(data, assignments, backgroundTileId, variants, distribution, boundary,variantWeights)
    if (o.baseTiles) check(authored.validation.status === 'Passed', 'Generated Blob47 seams failed validation')
    return { image: authored.image, authored, baseTileRepair, grid: o.grid ?? stonePilotGrid, variantOverrides:o.variantOverrides,
      recipe: recipeSchema.parse({ version: 1, rendererRevision: 4, tileSize, foreground: 'stone', background: 'grass',
        system: 'blob47', edgeStyle: 'rounded', seed: 0, extend: o.authored?.extendEdges??false, preset: 'project', profile: profile(ctx.p.style, true) }) }
  }
  if (o.assetId) {
    const map = findAsset(ctx.p, o.assetId)
    check(map.grid && map.atlasId, 'Choose a linked tilemap with a compatible atlas')
    const asset = findAsset(ctx.p, map.atlasId)
    const info = asset.tileset
    const isStone = ['stone','soil'].includes(info?.foreground) && info.background === 'grass' && info.rendererRevision >= 3
    check(info && map.tileSize === tileSize && info.tileSize === tileSize &&
      (isStone ? info.system === 'blob47' : info.foreground === 'grass' && info.background === 'water' &&
        ['edge16','blob47'].includes(info.system)), 'Existing map must use a supported 32px terrain pair')
    const recipe = recipeSchema.parse({ version: 1, rendererRevision: info.rendererRevision ?? 1, tileSize,
      foreground: info.foreground, background: info.background, preset: info.preset ?? 'project', system: info.system,
      seed: info.seed, extend: Boolean(info.extend), edgeStyle: info.edgeStyle, profile: profile(info.renderProfile ?? ctx.p.style, isStone, info.rendererRevision === 9) })
    const grid = gridSchema.parse(o.grid ?? map.grid)
    const storedAtlas = ctx.store.render(asset)
    if (recipe.rendererRevision === 4) {
      const layer = asset.layers.find(l => l.id === info.authoredSourceLayer)
      check(layer && info.authored, 'Stored source atlas is missing')
      const authored = readAuthoredAtlas(png(ctx.store.pixels(asset, layer.pixels)),
        info.authored.assignments, info.authored.backgroundTileId, info.authored.variants, info.authored.distribution, info.authored.boundary,info.authored.variantWeights)
      return { image: authored.image, authored, grid, recipe, storedMap: map, originalInfo: info, storedAtlas, variantOverrides:o.variantOverrides??pruneVariantOverrides(map.variantOverrides,map.grid,grid) }
    }
    return { image: storedAtlas, grid, recipe, storedMap: map, originalInfo: info, variantOverrides:o.variantOverrides }
  }
  const isPath = ['grass-stone', 'grass-flagstone', 'grass-soil', 'grass-soil-organic'].includes(o.materialPair)
  const isSoil = ['grass-soil', 'grass-soil-organic'].includes(o.materialPair)
  const preset = o.preset ?? 'shore'
  const revision = o.materialPair === 'grass-soil-organic' ? 9 : isSoil ? 7 : o.materialPair === 'grass-flagstone' ? 6 : isPath ? 5 : o.surface === 'sandy' ? 8 : o.surface === 'natural' ? 2 : 1
  check(!isPath || (o.surface !== 'original' && o.surface !== 'sandy'), 'Trail presets require Natural surface')
  const recipe = o.recipe ?? recipeSchema.parse({
    version: 1, rendererRevision: revision, tileSize, foreground: isPath ? (isSoil ? 'soil' : 'stone') : 'grass',
    background: isPath ? 'grass' : 'water',
    system: o.system ?? 'blob47', seed: o.seed ?? 37, edgeStyle: o.edgeStyle ?? 'rounded',
    extend: false, preset, profile: profile(preset === 'shore' ? (revision === 9 ? organicTrail : isSoil ? earthenTrail : isPath ? mossyShore : revision === 8 ? sandyShore : revision === 2 ? naturalShore : shore) : ctx.p.style, isPath, revision === 9),
  })
  check(recipe.rendererRevision !== 4, 'An authored recipe requires its source PNG and tile assignments')
  return { image: tiles(recipe, recipe.profile).image, grid: o.grid ?? (recipe.background === 'grass' ? stonePilotGrid : pilotGrid), recipe }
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
function appendRows(recipe, columns) {
  // Original adds one base water tile. Natural adds six water and five interior grass alternatives.
  return Math.ceil((recipe.rendererRevision === 8 ? 19 : recipe.rendererRevision >= 6 ? 17 : recipe.rendererRevision === 5 ? 19 : [2, 3].includes(recipe.rendererRevision) ? 11 : 1) / columns)
}
function edgePixels(tile, side) {
  const { w, h, data } = tile
  return Array.from({ length: side % 2 ? h : w }, (_, i) => {
    const x = side === 1 ? w - 1 : side === 3 ? 0 : i
    const y = side === 2 ? h - 1 : side === 0 ? 0 : i
    return data.readUInt32BE((y * w + x) * 4)
  })
}
function variantQa(entries, byId, choices, lookup, recipe, transitionIds) {
  const variantBorders = new Map()
  const side = (id, n) => {
    if (!variantBorders.has(id)) variantBorders.set(id, Array.from({ length: 4 }, (_, i) => edgePixels(byId.get(id), i)))
    return variantBorders.get(id)[n]
  }
  let pairsChecked = 0, seams = 0
  function match(a, b, s, openEdge = false) {
    pairsChecked++
    const first = side(a,s), second = side(b,(s+2)%4)
    // Edge16 never encodes diagonal endpoints. Preserve the orthogonal
    // connection at those two vertices rather than opening grass pinholes.
    const crop = openEdge && recipe.system === 'edge16'
    if (!same(crop ? first.slice(1,-1) : first, crop ? second.slice(1,-1) : second)) seams++
  }
  const foreground = choices[recipe.foreground], background = choices[recipe.background]
  for (const ids of [foreground, background])
    for (const a of ids) for (const b of ids) for (let side = 0; side < 2; side++) match(a, b, side)
  const grass = entries.filter(e => e.material === recipe.foreground && e.id < background[0])
  for (const e of grass) for (let side = 0; side < 4; side++) {
    if (!(e.mask & (1 << side))) for (const id of background) match(e.id, id, side, true)
    // validateTiles already checked that each compatible adjacent grass tile
    // matches the canonical full grass in all tested configurations.
    if (e.id === lookup[255]) for (const id of foreground) match(e.id, id, side)
  }
  const distinct = ids => new Set(ids.map(id => rgba(byId.get(id)))).size
  // Validate same-oriented borders against the canonical role, not an
  // opposite border: that role alone may intentionally have different sides.
  for (const [baseId, ids] of transitionIds)
    for (const id of ids.slice(1)) for (let sideIndex = 0; sideIndex < 4; sideIndex++) {
      pairsChecked++
      if (!same(side(baseId, sideIndex), side(id, sideIndex))) seams++
    }
  return recipe.background === 'grass'
    ? { pairsChecked, seams, [recipe.foreground === 'soil' ? 'distinctSoil' : 'distinctStone']: distinct(foreground), distinctGrass: distinct(background),
      ...(transitionIds.size ? { distinctTransitions: Object.fromEntries([...transitionIds].map(([id, ids]) => [id, distinct(ids)])) } : {}) }
    : { pairsChecked, seams, distinctGrass: distinct(foreground), distinctWater: distinct(background) }
}
function inspect(input) {
  const { image, grid, recipe, authored } = input
  const info = { ...recipe, ...layout(recipe.system), renderProfile: recipe.profile }
  const validation = authored ? structuredClone(authored.validation) : validateTiles(image, info)
  if (input.originalInfo) check(
    same(input.originalInfo.masks, info.masks) && same(input.originalInfo.lookup, info.lookup) &&
    input.originalInfo.columns === info.columns, 'Stored tile mapping is not compatible with the pilot')
  check(!validation.errors.length, validation.errors.join('; '))
  const { columns, masks, lookup, directions } = info
  const grassRows = image.h / tileSize, rows = grassRows + appendRows(recipe, columns)
  const backgroundTileId = grassRows * columns
  const variants = terrainVariants(info, recipe.profile)
  const water = authored ? [authored.background] : variants?.water ?? [terrainBackgroundTile(info, recipe.profile)]
  const grass = variants?.grass ?? []
  const atlas = blit(bitmap(image.w, rows * tileSize), image)
  const entries = masks.map((mask, id) => ({ id, col: id % columns, row: Math.floor(id / columns), mask, material: recipe.foreground }))
  const variantIds = { [recipe.background]: [], [recipe.foreground]: [lookup[255]] }
  const addTiles = (images, material, offset, mask) => images.forEach((tile, i) => {
    const id = offset + i, col = id % columns, row = Math.floor(id / columns)
    blit(atlas, tile, col * tileSize, row * tileSize)
    entries.push({ id, col, row, mask, material })
    variantIds[material].push(id)
  })
  addTiles(water, recipe.background, backgroundTileId, null)
  addTiles(grass, recipe.foreground, backgroundTileId + water.length, masks[lookup[255]])
  const transitionIds = new Map()
  for (const [baseId, alternatives] of variants?.transitions ?? []) {
    const ids = [baseId]
    for (const tile of alternatives) {
      const id = backgroundTileId + entries.length - masks.length
      const col = id % columns, row = Math.floor(id / columns)
      entries.push({ id, col, row, mask: masks[baseId], material: recipe.foreground })
      blit(atlas, tile, col * tileSize, row * tileSize)
      ids.push(id)
    }
    transitionIds.set(baseId, ids)
  }
  if (authored?.variants.length) {
    info.authored = { variants: authored.variants, ...(authored.distribution ? {distribution:authored.distribution} : {}), ...(authored.variantWeights?{variantWeights:authored.variantWeights}:{}) }
    for (const [index, { mask, tile }] of authored.alternativeTiles.entries()) {
      const id = backgroundTileId + 1 + index, col = id % columns, row = Math.floor(id / columns)
      entries.push({ id, col, row, mask, material: mask === null ? recipe.background : recipe.foreground })
      blit(atlas, tile, col * tileSize, row * tileSize)
      if(mask === null)variantIds[recipe.background].push(id)
      else {
        const baseId = lookup[mask]
        if (!transitionIds.has(baseId)) transitionIds.set(baseId, [baseId])
        transitionIds.get(baseId).push(id)
        if(authored.distribution&&mask===255)variantIds[recipe.foreground].push(id)
      }
    }
  }
  const width = grid[0].length, height = grid.length
  const cells = grid.flatMap((row,y) => [...row].map((v,x) => {
    const baseId = lookup[maskAt(grid,x,y,recipe.extend)]
    if (v === '1' && (baseId !== lookup[255] || authored?.variants.length)) {
      const ids = transitionIds.get(baseId)
      return ids ? ids[authoredTerrainChoice(info,baseId,x,y,ids.length)] : baseId
    }
    const ids = variantIds[v === '1' ? recipe.foreground : recipe.background]
    return ids[authored ? authoredTerrainChoice(info,v==='1'?lookup[255]:backgroundTileId,x,y,ids.length) : terrainSurfaceChoice(x,y,recipe.seed,ids.length)]
  }))
  if (input.storedAtlas) check(input.storedAtlas.data.equals(atlas.data),
    'Saved normalized atlas differs from its source PNG and role assignments', 'CONFLICT')
  const preview = renderMap(grid, authored ? atlas : image, info, recipe.profile, undefined, undefined, variants)
  const recomposed = bitmap(preview.w, preview.h)
  const byId = new Map(entries.map(e => [e.id, region(atlas, e.col * tileSize, e.row * tileSize, tileSize, tileSize)]))
  if (variants) {
    validation.variants = variantQa(entries, byId, variantIds, lookup, recipe, transitionIds)
    if (validation.variants.seams) validation.errors.push('Natural variants have incompatible edges')
  }
  cells.forEach((id,i) => blit(recomposed, byId.get(id), (i%width)*tileSize, Math.floor(i/width)*tileSize))
  check(recomposed.data.equals(preview.data), 'Tile IDs do not reproduce the editor preview')
  const variantOverrides=normalizeVariantOverrides(input.variantOverrides,grid,info)
  if(variantOverrides.length){
    check(validation.seams===0&&!validation.errors.length,'Manual variants need a seam-validated atlas')
    for(const {x,y,tileId} of variantOverrides){
      cells[y*width+x]=tileId
      blit(preview,byId.get(tileId),x*tileSize,y*tileSize)
    }
  }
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
  const sourceBytes = authored ? png(authored.source) : null
  const authoredMeta = authored ? { image: 'source-atlas.png', assignments: authored.assignments,
    backgroundTileId: authored.backgroundTileId,
    ...(authored.variants.length ? { variants: authored.variants } : {}),
    ...(authored.distribution ? { distribution: authored.distribution } : {}),
    ...(authored.variantWeights ? { variantWeights: authored.variantWeights } : {}),
    ...(authored.boundary ? { boundary: authored.boundary } : {}),
    sha256: { png: digest(sourceBytes), rgba: rgba(authored.source) } } : null
  if (authoredMeta) info.authored = authoredMeta
  const tileset = { schemaVersion: 1, tileSize, system: recipe.system, columns, rows, ...(recipe.background === 'grass' ? { backgroundTileId } : { waterTileId: backgroundTileId }),
    image: 'atlas.png', lookup, directions, tiles: entries, ...(variants || authored?.distribution ? { variants: variantIds } : {}), ...(transitionIds.size ? { transitionVariants: Object.fromEntries(transitionIds) } : {}), ...(authoredMeta ? { authored: authoredMeta } : {}), recipe, palette: colors.colors, sha256 }
  const map = { schemaVersion: 1, width, height, tileSize, tileset: 'tileset.json', grid, cells, ...(variantOverrides.length?{variantOverrides}:{}),
    atlasSha256: sha256.png, sha256: { png: digest(mapBytes), rgba: rgba(preview) } }
  return { ...input, info, validation, tileset, map, preview, atlas, atlasBytes, mapBytes, sourceBytes }
}
function permitted(pilot) {
  const { errors, seams } = pilot.validation
  check(!errors.length && seams === 0, errors[0] || 'Atlas has ' + seams + ' incompatible edges', 'TILESET_QA_FAILED')
}
function publicResult({ tileset, map, validation }) { return { tileset, map, validation } }

function assertMatchingMap(ctx, pilot, o) {
  if (!pilot.storedMap || o.grid || o.variantOverrides!==undefined) return
  const { storedMap, preview } = pilot
  const layer = storedMap.layers[0]
  check(storedMap.width === preview.w && storedMap.height === preview.h &&
    ctx.store.pixels(storedMap, layer.pixels).data.equals(preview.data),
    'Saved terrain pixels differ from its linked atlas; preview an explicit grid or repair the saved map', 'CONFLICT')
}

// Use the same verified cell IDs, atlas, and terrain metadata for both
// standalone terrain exports and playable Scene Editor exports.
export function linkedTerrainExport(ctx, map, rendered) {
  const atlas = findAsset(ctx.p, map.atlasId)
  // tilemap.create also accepts legacy generator atlases, which did not
  // save a Tileset Creator render profile. Keep their existing PNG path.
  if (!atlas.tileset?.renderProfile) return null
  const request = { assetId: map.id }
  const pilot = inspect(source(ctx, request))
  permitted(pilot)
  assertMatchingMap(ctx, pilot, request)
  check(pilot.preview.data.equals(rendered.data),
    'Scene terrain has edits not represented by its tile grid; save a matching Tileset Creator map first', 'CONFLICT')
  return { atlas: pilot.atlasBytes, tileset: pilot.tileset, map: pilot.map }
}

// Rebuild from the saved authored source and its exact role mapping, never from painted map pixels.
export function prepareLinkedRecolor(ctx, atlasId, { from, to, sourceTile }) {
  const atlas = findAsset(ctx.p, atlasId)
  check(atlas.tileset?.rendererRevision === 4 && atlas.tileset.authoredSourceLayer,
    'Linked recolor needs a saved authored Blob 47 atlas')
  const maps = Object.values(ctx.p.assets).filter(a => a.atlasId === atlasId && a.grid)
  check(maps.length && maps.length <= 24 && maps.reduce((sum, a) => sum + a.width * a.height, 0) <= 12_582_912,
    'Linked recolor needs 1–24 saved maps within the pixel budget')
  const inputs = maps.map(a => source(ctx, { assetId:a.id }))
  const first = inputs[0]
  const artwork = { ...first.authored.source, data:Buffer.from(first.authored.source.data) }
  const rawIds = [first.authored.backgroundTileId, ...first.authored.assignments.map(a=>a.tileId),
    ...first.authored.variants.map(a=>a.tileId)]
  check(sourceTile === undefined || rawIds.includes(sourceTile), 'Choose an active source tile')
  const fromRgb = parseInt(from.slice(1),16), toRgb = parseInt(to.slice(1),16)
  check(fromRgb !== toRgb, 'Pick two different colors')
  let changedPixels = 0
  for (const id of sourceTile === undefined ? rawIds : [sourceTile]) {
    // Single-tile edits intentionally spare the outermost seam pixels.
    const inset = sourceTile === undefined ? 0 : 1
    const col = id % first.originalInfo.columns * tileSize, row = Math.floor(id / first.originalInfo.columns) * tileSize
    for (let y = inset; y < tileSize-inset; y++) for (let x = inset; x < tileSize-inset; x++) {
      const at = ((row+y)*artwork.w + col+x) * 4
      if (artwork.data[at+3] === 255 && artwork.data.readUIntBE(at,3) === fromRgb) {
        artwork.data.writeUIntBE(toRgb,at,3)
        changedPixels++
      }
    }
  }
  check(changedPixels > 0, 'No matching color in the selected tile artwork')
  const authored = readAuthoredAtlas(png(artwork), first.authored.assignments, first.authored.backgroundTileId, first.authored.variants, first.authored.distribution, first.authored.boundary,first.authored.variantWeights)
  const updates = inputs.map(input => {
    const { storedMap } = input
    const before = inspect(input)
    assertMatchingMap(ctx, before, {})
    const after = inspect({ ...input, storedAtlas:undefined, image:authored.image, authored })
    permitted(after)
    check(same(before.map.cells, after.map.cells), 'Tile IDs changed during tile recolor')
    return { map:storedMap, before, after, changed:!before.preview.data.equals(after.preview.data) }
  })
  return { atlas, changes:updates, artwork, changedPixels }
}

function save(ctx, pilot, name) {
  permitted(pilot)
  const { p, store } = ctx
  const nameBase = name ?? (pilot.authored ? 'Imported PNG' : pilot.recipe.rendererRevision === 6 ? 'Grass + Flagstone' : pilot.recipe.foreground === 'soil' ? 'Grass + Soil'
    : pilot.recipe.foreground === 'stone' ? 'Grass + Mossy Stone' : 'Grass + Water') + ' (' + pilot.recipe.system + ')'
  const layers = pilot.authored
    ? [{ name: 'Resolved tiles', image: pilot.atlas }, { name: 'Imported source atlas', image: pilot.authored.source }]
    : [{ name: 'Tiles', image: pilot.image }]
  const a = store.add(p, nameBase.slice(0, 88) + ' atlas', 'Terrain', layers, {
    source: pilot.authored ? 'Imported PNG autotile' : 'Autotile', seed: pilot.recipe.seed, tileSize, tileset: pilot.info,
  })
  if (pilot.authored) {
    a.layers[0].locked = true
    a.layers[1].visible = false
    a.layers[1].locked = true
    a.tileset.authoredSourceLayer = a.layers[1].id
  }
  const map = store.add(p, nameBase, 'Environments', [{ name: 'Terrain', image: pilot.preview }], {
    grid: [...pilot.grid], tileSize, atlasId: a.id, references: [a.id],
    ...(pilot.map.variantOverrides?.length?{variantOverrides:pilot.map.variantOverrides}:{}),
  })
  return { assetId: map.id, atlasId: a.id, ...publicResult(pilot) }
}

register('tileset.preview', 'Preview 32px terrain without changing the project. Use grass-flagstone or grass-soil for five grass and five path variations. For a new Blob47 atlas from two seamless opaque 32px tiles, pass baseTiles with foregroundAssetId/backgroundAssetId or foregroundPng/backgroundPng. Opt into repairEdges or variants to preview safe edge repair or additional visuals. Add up to three native matching-border alternatives per material via foregroundVariantPngs/backgroundVariantPngs or foregroundVariantAssetIds/backgroundVariantAssetIds. Manual alternatives use bounded neighborhood distribution and take priority in the seven variation slots. Optional boundary:{mode:organic,strength:1–3,seed,foregroundGuideColors,backgroundGuideColors,contact} shapes interior contours while preserving canonical joins and component topology.',
  fields, example, (ctx,o) => {
    const p = inspect(source(ctx,o))
    assertMatchingMap(ctx,p,o)
    return { ...publicResult(p), data: p.mapBytes.toString('base64'), atlasData: p.atlasBytes.toString('base64'),
      ...(p.sourceBytes ? { sourceAtlasData: p.sourceBytes.toString('base64') } : {}),
      ...(p.baseTileRepair ? { baseTileRepair: p.baseTileRepair } : {}),
      fileName: 'preview.png', mimeType: 'image/png' }
  }, 'read')
register('tileset.export', 'Export a validated atlas and stable map, plus editable Godot terrain and native Tiled Wang rules.',
  fields, example, (ctx,o) => {
    const p = inspect(source(ctx,o))
    assertMatchingMap(ctx,p,o)
    permitted(p)
    const bytes = zip({ 'atlas.png': p.atlasBytes, 'preview.png': p.mapBytes, 'tileset.json': jsonFile(p.tileset),
      'map.json': jsonFile(p.map), ...(p.sourceBytes ? { 'source-atlas.png': p.sourceBytes } : {}), ...tilesetTiledFiles(p.tileset, p.map), ...Object.fromEntries(Object.entries(tilesetGodotProjectFiles(p.tileset, p.map))
        .map(([name, content]) => [name, Buffer.from(content, 'utf8')])) }, { mtime: new Date(2000, 0, 1) })
    return { ...publicResult(p), data: bytes.toString('base64'), fileName: (p.authored ? 'authored-atlas-' : p.recipe.rendererRevision === 6 ? 'grass-flagstone-' : p.recipe.foreground === 'soil' ? 'grass-soil-' : p.recipe.foreground === 'stone' ? 'grass-mossy-stone-' : 'grass-water-') + p.recipe.system + '.zip',
      mimeType: 'application/zip' }
  }, 'read')
const name = z.string().trim().min(1).max(96).optional()
register('tileset.save', 'Save validated atlas and linked map as two new editable assets in one revision.',
  { ...fields, name }, example, (ctx,o) => {
    const p = inspect(source(ctx,o))
    assertMatchingMap(ctx,p,o)
    return save(ctx,p,o.name)
  })
edit('tilemap.set_variant', 'Set a visual tile choice for one cell in a saved authored Blob47 map. Use null for automatic selection. The grid and other cells are unchanged.',
  {x:int(0,31),y:int(0,31),tileId:z.union([int(0,55),z.null()])},{x:1,y:1,tileId:49},(ctx,o,a)=>{
    const before=inspect(source(ctx,{assetId:a.id}))
    permitted(before);assertMatchingMap(ctx,before,{})
    check(before.authored,'Manual variants require a saved authored Blob47 map')
    editable(a,a.layers[0])
    check(a.grid[o.y]?.[o.x]!==undefined,'Manual variant cell is outside the map')
    const entries=(a.variantOverrides??[]).filter(v=>v.x!==o.x||v.y!==o.y)
    if(o.tileId!==null)entries.push({x:o.x,y:o.y,tileId:o.tileId})
    const after=inspect({...source(ctx,{assetId:a.id}),variantOverrides:entries})
    permitted(after)
    // Use the same bounded, transactional scene-cache refresh as terrain
    // paint. A same-raster override changes only map metadata, not its scenes.
    const scenes=before.preview.data.equals(after.preview.data)?[]:linkedScenesToRefresh(ctx,new Set([a.id]))
    for(const scene of scenes)verifyLinkedSceneSnapshot(ctx,scene)
    writeVariantOverrides(a,after.map.variantOverrides??[])
    a.layers[0].pixels=ctx.store.put(after.preview)
    for(const scene of scenes)refreshLinkedScenePreview(ctx,scene)
    return {changedLayers:[a.layers[0].id],map:after.map}
  })
register('tileset.import', 'Import a SpriteForge terrain package after verifying pixels, mapping and metadata; never execute bundled project scripts.',
  { data: reusableData, name }, { data: '<ZIP base64>' }, (ctx,o) => {
    const allowed = new Map([
      ['atlas.png', 2_000_000], ['preview.png', 5_000_000], ['tileset.json', 96_000], ['map.json', 96_000],
      ...Object.keys(tilesetGodotProjectFiles()).map(file => [file, 64_000]),
    ])
    const withTiled = new Map([...allowed, ['tiled.tmj', 128_000]])
    const withSource = entries => new Map([...entries, ['source-atlas.png', 1_050_000]])
    const withNative = new Map([...withTiled, ...godotEditableFilenames.map(file => [file, 256_000])])
    const allowedByCount = new Map([allowed, withTiled, withSource(withTiled), withNative, withSource(withNative)]
      .map(entries => [entries.size, entries]))
    const files = readPackage(decodeReusableZip(o.data), count => allowedByCount.get(count) ?? allowed, 9_000_000)
    let tilesetMeta, mapMeta, full
    try {
      tilesetMeta = JSON.parse(files['tileset.json'].toString('utf8'))
      mapMeta = JSON.parse(files['map.json'].toString('utf8'))
      full = decode(files['atlas.png'], 1024)
    } catch { check(false,'Invalid terrain package metadata or PNG') }
    const recipe = recipeSchema.parse(tilesetMeta?.recipe)
    const { columns, masks } = layout(recipe.system)
    const h = Math.ceil(masks.length / columns) * tileSize
    check(full.w === columns * tileSize && full.h === h + appendRows(recipe, columns) * tileSize, 'Invalid terrain atlas size')
    const grid = gridSchema.parse(mapMeta?.grid)
    const isAuthored = recipe.rendererRevision === 4
    check(isAuthored === Boolean(files['source-atlas.png']) && isAuthored === Boolean(tilesetMeta.authored),
      'Terrain package does not include its authored atlas and role assignments')
    const input = { recipe, grid, image: region(full,0,0,full.w,h), variantOverrides:mapMeta.variantOverrides }
    if (isAuthored) {
      input.authored = readAuthoredAtlas(files['source-atlas.png'], tilesetMeta.authored.assignments, tilesetMeta.authored.backgroundTileId, tilesetMeta.authored.variants, tilesetMeta.authored.distribution, tilesetMeta.authored.boundary,tilesetMeta.authored.variantWeights)
      input.image = input.authored.image
    }
    const p = inspect(input)
    const mapImage = decode(files['preview.png'], 1024)
    check(same(p.tileset, tilesetMeta) && same(p.map, mapMeta) &&
      digest(files['atlas.png']) === p.tileset.sha256.png && atlasMatches(full, p) &&
      digest(files['preview.png']) === p.map.sha256.png && rgba(mapImage) === p.map.sha256.rgba,
      'Terrain package metadata, IDs or pixels do not match')
    return save(ctx,p,o.name)
  })
function atlasMatches(image,pilot) { return rgba(image) === pilot.tileset.sha256.rgba }
