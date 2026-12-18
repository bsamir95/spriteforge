import { asset, id, int, label, register, result, rgb, tools, z } from './registry.js'
import { describe, findAsset, uid } from './store.js'
import { bitmap, blit, check, decode, png, resize } from './raster.js'
import { jsonFile, zip } from './pack.js'
import { clipOrder, clipSettings } from './clips.js'

export const characterDirections = ['down', 'left', 'right', 'up']
const directionLabels = { down: 'Front', left: 'Left', right: 'Right', up: 'Back' }

export function directionName(name, direction) {
  const suffix = ` · ${directionLabels[direction]}`
  return name.slice(0, 96 - suffix.length) + suffix
}

export function linkDirectionSet(assets, facings = assets.map((a) => a.generator.facing)) {
  const group = { id: uid(), members: Object.fromEntries(assets.map((a, index) => [facings[index], a.id])) }
  check(assets.length === 4 && characterDirections.every((direction) => group.members[direction]), 'A direction set needs all four views')
  for (const a of assets) a.directionSet = structuredClone(group)
  return { ...result(assets[0]), assets: assets.map(describe), directionSet: group }
}

function members(project, assetId) {
  const selected = findAsset(project, assetId), group = selected.directionSet
  check(Object.values(group?.members ?? {}).includes(selected.id), 'Choose a linked four-direction character')
  return characterDirections.map((direction) => {
    const member = findAsset(project, group.members[direction])
    check(member.directionSet?.id === group.id &&
      characterDirections.every((view) => member.directionSet.members?.[view] === group.members[view]), 'The direction set is incomplete')
    return member
  })
}

function groupResult(assets) {
  return { ...result(assets[0]), assets: assets.map(describe), directionSet: assets[0].directionSet }
}

const viewsSpec = z.object(Object.fromEntries(characterDirections.map((direction) => [direction, z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('asset'), assetId: id, layerMap: z.record(id, id).optional() }),
  z.object({ kind: z.literal('png'), png: z.string().min(1).max(5000000) }),
  z.object({ kind: z.literal('blank') }),
])])))
const customSet = {
  name: label, views: viewsSpec, templateId: id.optional(),
  width: int(8, 512).default(32), height: int(8, 512).default(32),
}
const example = { name: 'Custom humanoid', views: Object.fromEntries(characterDirections.map((direction) => [direction, { kind: 'blank' }])) }

function buildCustomSet(c, o, preview) {
  const donor = o.templateId ? members(c.p, o.templateId) : null
  const sources = characterDirections.map((direction) => o.views[direction])
  const existing = sources.filter((view) => view.kind === 'asset').map((view) => view.assetId)
  check(new Set(existing).size === existing.length, 'Choose a different source asset for each direction')
  const size = ([w, h]) => w + 'x' + h
  const reports = []
  const assets = sources.map((view, index) => {
    const direction = characterDirections[index], name = directionName(o.name, direction)
    const title = directionLabels[direction]
    const source = view.kind === 'asset' ? findAsset(c.p, view.assetId) : null
    const image = view.kind === 'png' ? decode(Buffer.from(view.png, 'base64'), 512) : null
    const [w, h] = source ? [source.width, source.height] : image ? [image.w, image.h] : [o.width, o.height]
    check(w <= 512 && h <= 512, title + ' exceeds 512 by 512 pixels')
    if (source?.generator?.motion === 'modular-study')
      check(source.generator.facing === direction, title + ': select artwork facing this direction')
    check(!view.layerMap || donor, 'Layer mapping requires a rig template')
    if (index) check(size([w, h]) === reports[0].size, title + ' must match the front canvas size')
    const rig = donor?.[index]
    if (rig) {
      check(rig.skeleton && rig.width === w && rig.height === h, title + ' must match the template canvas size')
      check(source && source.frames.length === 1 && !source.skeleton && !source.rigs?.length &&
        source.layers.every((layer) => !layer.attachment) && !Object.keys(source.frames[0].overrides).length,
      title + ': use static, separate artwork layers with the rig template; or keep the source animation without a template')
    }
    let a
    if (rig) {
      const tags = ['idle', 'walk'].filter((tag) => clipOrder(rig, tag).length)
      check(tags.length, title + ': choose a template with idle or walk')
      const fork = tools.get('skeleton.reuse').run(c, { assetId: source.id, templateId: rig.id, name, layerMap: view.layerMap, tags })
      a = findAsset(c.p, fork.assetId)
    } else if (source) {
      const fork = tools.get('asset.duplicate').run(c, { assetId: source.id, name })
      a = findAsset(c.p, fork.assetId)
    } else {
      a = c.store.add(c.p, name, 'Characters', [{ name: 'Artwork', image: image ?? bitmap(w, h) }], {
        source: image ? 'Local PNG' : 'Drawing',
      })
    }
    // A manual source can contain untagged frames; keep them exportable as Idle.
    for (const frame of a.frames) if (!frame.tag) frame.tag = 'Idle'
    const tags = [...new Set([...(a.clips ?? []).map(({ tag }) => tag), ...a.frames.map(({ tag }) => tag)])]
    a.clips = tags.map((tag) => ({ loop: true, ...clipSettings(a, tag), tag, direction }))
    const bound = new Set(a.skeleton?.bindings.map(({ layerId }) => layerId))
    reports.push({ direction, size: size([w, h]), layers: a.layers.length, boundLayers: bound.size,
      unboundLayers: rig ? a.layers.filter(({ id }) => !bound.has(id)).map(({ name }) => name) : [],
      clips: a.clips.map(({ tag }) => tag) })
    return a
  })
  const first = assets[0]
  const commonClips = reports[0].clips.filter((tag) => reports.every(({ clips }) => clips.includes(tag)))
  const anchorsDiffer = assets.some(({ anchor }) => anchor[0] !== first.anchor[0] || anchor[1] !== first.anchor[1])
  const linked = linkDirectionSet(assets, characterDirections)
  const diagnostics = { views: reports, commonClips, anchorsDiffer }
  if (!preview) return { ...linked, diagnostics }
  const factor = Math.min(1, 160 / Math.max(first.width, first.height))
  const width = Math.max(1, Math.round(first.width * factor)), height = Math.max(1, Math.round(first.height * factor))
  const sheet = bitmap(width * 4, height)
  assets.forEach((a, index) => blit(sheet, resize(c.store.render(a), width, height), index * width, 0))
  return { mimeType: 'image/png', data: png(sheet).toString('base64'), fileName: 'character-preview.png', diagnostics }
}
register('character.preview_direction_set',
  'Preview a custom four-direction character and its layer bindings without saving. The image order is front, left, right, back.',
  customSet, example, (c, o) => buildCustomSet(c, o, true), 'preview')
register('character.create_direction_set',
  'Create a linked character from four existing assets, PNG files or blank canvases. Optional linked template reuses idle/walk from static layers. Original assets stay unchanged.',
  customSet, example, (c, o) => buildCustomSet(c, o, false))

register(
  'character.duplicate_direction_set',
  'Duplicate the four editable views of a character as a new independent direction set.',
  { ...asset, name: label },
  { assetId: 'front', name: 'Farmer variant' },
  (c, o) => linkDirectionSet(members(c.p, o.assetId).map((a, index) => {
    const duplicate = tools.get('asset.duplicate').run(c, { assetId: a.id, name: directionName(o.name, characterDirections[index]) })
    return findAsset(c.p, duplicate.assetId)
  }), characterDirections),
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
    for (const [index, a] of assets.entries()) {
      const layerIds = a.layers.filter(({ name }) => ['Hair', 'Braid upper', 'Braid end'].includes(name)).map(({ id }) => id)
      check(layerIds.length, `Missing hair layers in ${characterDirections[index]}`)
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
  (c, o) => linkDirectionSet(members(c.p, o.assetId).map((a, index) => {
    const variant = tools.get('character.retarget_body').run(c, { assetId: a.id, shape: o.shape, name: directionName(o.name, characterDirections[index]) })
    return findAsset(c.p, variant.assetId)
  }), characterDirections),
)

register(
  'character.export_direction_set',
  'Export aligned directional sprite sheet PNG and animation manifest from a four-direction character set.',
  { ...asset, tags: z.array(label).min(1).max(32).optional(), columns: int(1, 240).default(16) },
  { assetId: 'front', tags: ['idle', 'walk'], columns: 12 },
  ({ p, store }, o) => {
    const assets = members(p, o.assetId), first = assets[0]
    const tags = o.tags ?? [...new Set([...(first.clips ?? []).map(({ tag }) => tag), ...first.frames.map(({ tag }) => tag)])]
    check(tags.length === new Set(tags).size, 'Choose each clip once')
    const sequences = assets.map((a, view) => {
      check(a.width === first.width && a.height === first.height, 'Direction views must have identical cell sizes')
      return tags.flatMap((tag) => {
        const order = clipOrder(a, tag)
        check(order.length, `Missing ${tag} in ${characterDirections[view]}`)
        return order.map((index) => ({ index, tag, loop: clipSettings(a, tag)?.loop ?? true, duration: a.frames[index].duration, event: a.frames[index].event ?? null }))
      })
    })
    // Reserve the same band height for every view; shorter views leave transparent cells.
    const longest = Math.max(...sequences.map((sequence) => sequence.length))
    const columns = Math.min(o.columns, longest), rows = Math.ceil(longest / columns)
    const width = columns * first.width, height = rows * assets.length * first.height
    check(width <= 4096 && height <= 4096 && width * height <= 16777216, 'Choose fewer clips or a smaller cell size for this sheet')
    const sheet = bitmap(width, height)
    const metadata = { schemaVersion: 1, size: [width, height], cell: [first.width, first.height], columns,
      rowsPerDirection: rows, directions: characterDirections, frames: [], clips: [] }
    for (const [row, a] of assets.entries()) {
      const direction = characterDirections[row]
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
