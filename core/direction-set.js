import { asset, id, int, label, register, result, rgb, tools, z } from './registry.js'
import { describe, findAsset, uid } from './store.js'
import { bitmap, blit, check, png } from './raster.js'
import { jsonFile, zip } from './pack.js'
import { clipOrder } from './clips.js'

export const characterDirections = ['down', 'left', 'right', 'up']
const directionLabels = { down: 'Front', left: 'Left', right: 'Right', up: 'Back' }

export function directionName(name, direction) {
  const suffix = ` · ${directionLabels[direction]}`
  return name.slice(0, 96 - suffix.length) + suffix
}

export function linkDirectionSet(assets) {
  const group = { id: uid(), members: Object.fromEntries(assets.map((a) => [a.generator.facing, a.id])) }
  check(assets.length === 4 && characterDirections.every((direction) => group.members[direction]), 'A direction set needs all four views')
  for (const a of assets) a.directionSet = structuredClone(group)
  return { ...result(assets[0]), assets: assets.map(describe), directionSet: group }
}

function members(project, assetId) {
  const selected = findAsset(project, assetId), group = selected.directionSet
  check(group?.members?.[selected.generator?.facing] === selected.id, 'Choose a character generated as a four-direction set')
  return characterDirections.map((direction) => {
    const member = findAsset(project, group.members[direction])
    check(member.directionSet?.id === group.id && member.generator?.facing === direction &&
      characterDirections.every((view) => member.directionSet.members[view] === group.members[view]) && member.skeleton, 'The direction set is incomplete')
    return member
  })
}

function groupResult(assets) {
  return { ...result(assets[0]), assets: assets.map(describe), directionSet: assets[0].directionSet }
}

register(
  'character.duplicate_direction_set',
  'Duplicate the four editable views of a character as a new independent direction set.',
  { ...asset, name: label },
  { assetId: 'front', name: 'Farmer variant' },
  (c, o) => linkDirectionSet(members(c.p, o.assetId).map((a) => {
    const duplicate = tools.get('asset.duplicate').run(c, { assetId: a.id, name: directionName(o.name, a.generator.facing) })
    return findAsset(c.p, duplicate.assetId)
  })),
)

register(
  'character.swap_direction_set',
  'Swap chosen appearance slots from a source character set in all four directions in one atomic edit.',
  { ...asset, sourceAssetId: id, slots: z.array(z.enum(['hair', 'outfit', 'headwear', 'footwear', 'trousers', 'scarf', 'backpack', 'prop', 'weapon'])).min(1).max(9),
    replaceCels: z.boolean().default(false) },
  { assetId: 'front', sourceAssetId: 'wardrobe-front', slots: ['hair', 'outfit'] },
  (c, o) => {
    const target = members(c.p, o.assetId), donor = members(c.p, o.sourceAssetId)
    for (const [index, a] of target.entries()) {
      for (const slot of new Set(o.slots)) tools.get('character.swap_attachment').run(c, {
        assetId: a.id, sourceAssetId: donor[index].id, slot, replaceCels: o.replaceCels,
      })
    }
    return groupResult(target)
  },
)

register(
  'character.map_hair_direction_set',
  'Apply an exact hair color map in all four character views, including painted hair cels.',
  { ...asset, mapping: z.array(z.object({ from: rgb, to: rgb })).min(1).max(256) },
  { assetId: 'front', mapping: [{ from: '#895039', to: '#6a4f8d' }] },
  (c, o) => {
    const assets = members(c.p, o.assetId)
    for (const a of assets) {
      const layerIds = a.layers.filter(({ name }) => ['Hair', 'Braid upper', 'Braid end'].includes(name)).map(({ id }) => id)
      check(layerIds.length, `Missing hair layers in ${a.generator.facing}`)
      tools.get('palette.map_layers').run(c, { assetId: a.id, layerIds, mapping: o.mapping })
    }
    return groupResult(assets)
  },
)

register(
  'character.secondary_direction_set',
  'Apply hair, coat and scarf motion strength to all four character views.',
  { ...asset, hair: int(0, 150).default(100), coat: int(0, 150).default(100), scarf: int(0, 150).default(100) },
  { assetId: 'front', hair: 110, coat: 95, scarf: 120 },
  (c, o) => {
    const assets = members(c.p, o.assetId)
    for (const a of assets) tools.get('character.secondary_motion').run(c, { assetId: a.id, hair: o.hair, coat: o.coat, scarf: o.scarf })
    return groupResult(assets)
  },
)

register(
  'character.retarget_direction_set',
  'Create four compatible body variants from a standard modular direction set.',
  { ...asset, shape: z.enum(['compact', 'slender']), name: label },
  { assetId: 'front', shape: 'compact', name: 'Compact farmer' },
  (c, o) => linkDirectionSet(members(c.p, o.assetId).map((a) => {
    const variant = tools.get('character.retarget_body').run(c, { assetId: a.id, shape: o.shape, name: directionName(o.name, a.generator.facing) })
    return findAsset(c.p, variant.assetId)
  })),
)

register(
  'character.export_direction_set',
  'Export aligned directional sprite sheet PNG and animation manifest from a four-direction character set.',
  { ...asset, tags: z.array(label).min(1).max(32).optional(), columns: int(1, 240).default(16) },
  { assetId: 'front', tags: ['idle', 'walk'], columns: 12 },
  ({ p, store }, o) => {
    const assets = members(p, o.assetId), first = assets[0]
    const tags = o.tags ?? first.clips.map(({ tag }) => tag)
    check(tags.length === new Set(tags).size, 'Choose each clip once')
    const sequences = assets.map((a) => {
      check(a.width === first.width && a.height === first.height, 'Direction views must have identical cell sizes')
      return tags.flatMap((tag) => {
        const clip = a.clips.find((c) => c.tag === tag)
        check(clip, `Missing ${tag} in ${a.generator.facing}`)
        return clipOrder(a, tag).map((index) => ({ index, tag, loop: clip.loop, duration: a.frames[index].duration, event: a.frames[index].event ?? null }))
      })
    })
    const timing = (sequence) => JSON.stringify(sequence.map(({ tag, loop, duration, event }) => [tag, loop, duration, event]))
    check(sequences.every((sequence) => timing(sequence) === timing(sequences[0])), 'Clip frame order, events and durations must match across directions')
    const columns = Math.min(o.columns, sequences[0].length), rows = Math.ceil(sequences[0].length / columns)
    const width = columns * first.width, height = rows * assets.length * first.height
    check(width <= 4096 && height <= 4096 && width * height <= 16777216, 'Choose fewer clips or a smaller cell size for this sheet')
    const sheet = bitmap(width, height)
    const metadata = { schemaVersion: 1, size: [width, height], cell: [first.width, first.height], columns,
      rowsPerDirection: rows, directions: characterDirections, frames: [], clips: [] }
    for (const [row, a] of assets.entries()) {
      const direction = a.generator.facing
      const clips = new Map()
      for (const [index, entry] of sequences[row].entries()) {
        const x = index % columns * a.width, y = (row * rows + Math.floor(index / columns)) * a.height
        blit(sheet, store.render(a, entry.index), x, y)
        const frameIndex = metadata.frames.length
        metadata.frames.push({ ...entry, assetId: a.id, direction, rect: [x, y, a.width, a.height], anchor: a.anchor })
        if (!clips.has(entry.tag)) clips.set(entry.tag, { tag: entry.tag, direction, loop: entry.loop, frames: [] })
        clips.get(entry.tag).frames.push(frameIndex)
      }
      metadata.clips.push(...clips.values())
    }
    return { mimeType: 'application/zip', fileName: `${first.directionSet.id}-directions.zip`,
      data: zip({ 'sheet.png': png(sheet), 'animations.json': jsonFile(metadata) }).toString('base64'), metadata }
  },
  'read',
)
