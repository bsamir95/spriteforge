import { z, register, asset, layer, result, label, id, int, frameIndex, list } from './registry.js'
import { findAsset, digest, now, describe, visualKey } from './store.js'
import { check, png, resize, bounds, hex, palette, region } from './raster.js'
import { validateTiles } from './terrain.js'
import { capabilities } from './providers.js'
import { apng, gif, pack, zip, jsonFile } from './pack.js'
import { partsPlayer } from './parts-player.js'
import { frameGameMetadata } from './game-metadata.js'
import { clipOrder, clipSettings } from './clips.js'
import { framePlacements } from './layer-placement.js'
import { layerMeshGeometry } from './layer-mesh.js'
import pkg from '../package.json' with { type: 'json' }

const sample = { assetId: 'cottage' }
function validate({ store, p }, a) {
  let errors = [],
    warnings = [],
    unique = new Set(),
    seen = new Set(),
    orphans = 0,
    diagonalOnly = 0,
    transparent = false,
    frames = []
  check(a.width * a.height * a.frames.length <= 48000000, 'Validate fewer frames or a smaller canvas')
  for (let i = 0; i < a.frames.length; i++) {
    let b = store.render(a, i),
      box = bounds(b),
      hash = a.frames[i].tag + '/' + digest(b.data)
    if (!box) errors.push('Empty frame ' + (i + 1))
    if (seen.has(hash)) warnings.push('Duplicate frame ' + (i + 1))
    seen.add(hash)
    frames.push({ bounds: box, duration: a.frames[i].duration })
    for (let j = 3; j < b.data.length; j += 4) {
      if (!b.data[j]) {
        transparent = true
        continue
      }
      unique.add(b.data.readUIntBE(j - 3, 3))
      let x = (j >> 2) % b.w
      if (!(
        (x && b.data[j - 4]) ||
        (x < b.w - 1 && b.data[j + 4]) ||
        b.data[j - b.w * 4] ||
        b.data[j + b.w * 4]
      )) {
        const diagonal =
          (x > 0 && (b.data[j - b.w * 4 - 4] || b.data[j + b.w * 4 - 4])) ||
          (x < b.w - 1 && (b.data[j - b.w * 4 + 4] || b.data[j + b.w * 4 + 4]))
        if (diagonal) diagonalOnly++
        if (!diagonal || !a.renderer || a.renderer === 'pixel') orphans++
      }
    }
  }
  const allowed = new Set(p.style.palette.map((c) => parseInt(c.slice(1), 16)))
  let mismatch = 0
  for (let n of unique) if (!allowed.has(n)) mismatch++
  if (mismatch && p.style.locked) errors.push(mismatch + ' colors outside locked palette')
  if (orphans) warnings.push(orphans + ' isolated pixels')
  if (a.pixelScale !== p.style.pixelScale) warnings.push('Pixel scale differs from style')
  if (a.perspective !== p.style.perspective) warnings.push('Perspective differs from style')
  for (let id of a.references) if (!Object.hasOwn(p.assets, id)) errors.push('Broken reference ' + id)
  const b = a.collision
  if (b && (b.x < 0 || b.y < 0 || b.x + b.width > a.width || b.y + b.height > a.height))
    errors.push('Collision box out of bounds')
  let tiles
  if (a.tileset) {
    tiles = validateTiles(store.render(a), a.tileset)
    errors.push(...tiles.errors)
    if (tiles.seams) warnings.push(tiles.seams + ' incompatible edges')
  }
  return {
    status: errors.length ? 'Failed' : warnings.length ? 'Warning' : 'Passed',
    visual: a.approved ? 'Approved' : 'Human Review Required',
    errors,
    warnings,
    dimensions: [a.width, a.height],
    colors: unique.size,
    outsidePalette: mismatch,
    transparent,
    orphans,
    diagonalOnly,
    connectivity: a.renderer && a.renderer !== 'pixel' ? 8 : 4,
    frames,
    tiles,
    rgbaBytes: a.width * a.height * 4 * a.frames.length,
    visibleLayers: a.layers.filter((l) => l.visible).length,
  }
}
register(
  'quality.validate_asset',
  'Check frame pixels, palette, grid, references, collision, masks and memory. Art direction requires visual review.',
  asset,
  sample,
  (c, o) => ({ validation: validate(c, findAsset(c.p, o.assetId)) }),
  'read',
)
register(
  'quality.compare_style',
  'Compare dominant colors and perspective metadata with another asset.',
  { ...asset, reference: id },
  { ...sample, reference: 'oak' },
  ({ p, store }, o) => {
    let a = findAsset(p, o.assetId),
      b = findAsset(p, o.reference)
    let colors = [a, b].map((x) => palette(store.render(x), 24).colors)
    return {
      colors,
      perspective: [a.perspective, b.perspective],
      pixelScale: [a.pixelScale, b.pixelScale],
      visual: 'Human Review Required',
    }
  },
  'read',
)
register(
  'asset.approve',
  'After visual inspection, validate and lock this version. To revoke, pass approved=false and confirm=true.',
  {
    ...asset,
    approved: z.boolean(),
    confirm: z.literal(true),
  },
  { ...sample, approved: true, confirm: true },
  (c, o) => {
    let a = findAsset(c.p, o.assetId)
    if (o.approved) {
      let qa = validate(c, a)
      check(!qa.errors.length, 'Resolve QA failures before approval: ' + qa.errors.join(', '))
    } else c.p.style.masters = c.p.style.masters.filter((key) => key !== a.id)
    a.status = o.approved ? 'Approved' : 'Under Review'
    a.approved = o.approved
    a.version++
    a.modified = now()
    return { ...result(a, []), validation: validate(c, a) }
  },
)
register(
  'history.list',
  'Read recent commands, revisions and snapshots.',
  { limit: int(1, 200).default(40) },
  {},
  ({ db, p, row }, { limit }) => ({
    head: row.head,
    history: db
      .prepare('SELECT n,parent,operation,created FROM revisions WHERE project=? ORDER BY n DESC LIMIT ?')
      .all(p.id, limit),
    snapshots: db.prepare('SELECT name,head FROM snapshots WHERE project=?').all(p.id),
    audit: db
      .prepare('SELECT detail FROM audit WHERE project=? ORDER BY n DESC LIMIT ?')
      .all(p.id, limit)
      .map((r) => JSON.parse(r.detail)),
  }),
  'read',
)
register(
  'history.snapshot',
  'Save a named pointer to this project revision.',
  { name: label },
  { name: 'First pass' },
  ({ db, p, row }, o) => {
    db.prepare('INSERT INTO snapshots VALUES(?,?,?)').run(p.id, o.name, row.head)
    return { head: row.head }
  },
  'control',
)
for (let action of ['undo', 'redo', 'rollback']) {
  register(
    'history.' + action,
    'Restore a project revision. Changes to approved assets are blocked.',
    action === 'rollback' ? { head: int(1, 2147483647) } : {},
    action === 'rollback' ? { head: 1 } : {},
    (c, o) => {
      let redo = JSON.parse(c.row.redo),
        head = action === 'undo' ? c.r.parent : action === 'redo' ? redo.pop() : o.head
      check(head, 'No history available')
      if (action === 'undo') redo.push(c.row.head)
      if (action === 'rollback') redo = [c.row.head]
      c.store.restore(c, head, redo)
      return { head, previous: c.row.head }
    },
    'control',
  )
}
const payload = (data, mimeType, fileName, metadata) => ({
  data: Buffer.from(data).toString('base64'),
  mimeType,
  fileName,
  metadata,
})
const pngFile = (b, name, metadata) => payload(png(b), 'image/png', name + '.png', metadata)
const scale = int(1, 16).default(1)
for (let name of ['render.preview', 'scene.render_preview']) {
  register(
    name,
    'Return a nearest-neighbor PNG of a composite or layer, optionally at a prior revision.',
    {
      ...layer,
      frame: frameIndex.default(0),
      scale,
      head: int(1, 2147483647).optional(),
      selection: z.boolean().default(false),
    },
    sample,
    ({ store, p }, o) => {
      if (o.head) p = store.load(p.id, o.head).p
      const a = findAsset(p, o.assetId)
      const b =
        o.selection && a.selection ? store.pixels(a, a.selection) : store.render(a, o.frame, o.layerId)
      return { ...pngFile(resize(b, b.w * o.scale, b.h * o.scale), a.id), previewKey: visualKey(a) }
    },
    'read',
  )
}
const packing = {
  scale,
  padding: int(0, 64).default(0),
  extrude: int(0, 16).default(0),
  columns: int(0, 240).default(0),
  trim: z.boolean().default(false),
}
function collect(c, ids, scale, tag, playback = false) {
  let items = [],
    area = 0
  for (let key of ids) {
    const asset = findAsset(c.p, key)
    const indices = playback && tag
      ? clipOrder(asset, tag)
      : asset.frames.flatMap((f, i) => (!tag || f.tag === tag ? [i] : []))
    area += asset.width * asset.height * indices.length * scale * scale
    check(area <= 16777216, 'Export exceeds 16 megapixels')
    indices.forEach((frame) => items.push({ asset, frame, image: c.store.render(asset, frame) }))
  }
  check(items.length, 'No frames match the selected animation clip')
  return items
}
function packSheet(items, options) {
  const packed = pack(items, options)
  const a = items[0].asset
  if (a.clips?.length && items.every(({ asset }) => asset === a)) {
    const indices = new Map(packed.metadata.frames.map(({ frame }, index) => [frame, index]))
    const tags = new Set(packed.metadata.frames.map(({ tag }) => tag))
    packed.metadata.clips = a.clips
      .filter((clip) => tags.has(clip.tag))
      .map((clip) => {
        const order = clipOrder(a, clip.tag).map((index) => indices.get(index))
        return clip.order || order.some((index, i) => index < order[i - 1]) ? { ...clip, order } : clip
      })
  }
  return packed
}
function sheet(c, o, atlas) {
  let items = collect(c, o.ids || [o.assetId], o.scale, o.tag)
  let { image, metadata } = packSheet(items, { ...o, atlas })
  const name = atlas ? 'atlas' : 'sheet'
  return o.bundle
    ? payload(
        zip({ [name + '.png']: png(image), [name + '.json']: jsonFile(metadata) }),
        'application/zip',
        name + '.zip',
        metadata,
      )
    : pngFile(image, name, metadata)
}
register(
  'spritesheet.build',
  'Pack animation frames as a grid with duration, pivot, tags and trim metadata.',
  { ...asset, ...packing, bundle: z.boolean().default(false) },
  { assetId: 'campfire', columns: 3 },
  (c, o) => sheet(c, o, false),
  'read',
)
const ids = z.array(id).min(1).max(128)
register(
  'atlas.pack',
  'Pack selected assets using trimmed shelves and optional extruded edges.',
  { ids, ...packing, bundle: z.boolean().default(true) },
  { ids: ['oak', 'well'], padding: 2, trim: true },
  (c, o) => sheet(c, o, true),
  'read',
)
register(
  'export.asset',
  'Download a frame, GIF, APNG, PNG frames, sheet or reusable parts atlas with per-frame placements.',
  {
    ...asset,
    ...packing,
    frame: frameIndex.default(0),
    tag: label.optional(),
    format: z.enum(['png', 'apng', 'gif', 'frames', 'sheet', 'clips', 'parts', 'json']).default('png'),
  },
  sample,
  (c, o) => {
    const a = findAsset(c.p, o.assetId)
    if (o.format === 'png') {
      let b = c.store.render(a, o.frame)
      return pngFile(resize(b, b.w * o.scale, b.h * o.scale), a.id, describe(a))
    }
    if (o.format === 'json') return payload(jsonFile(describe(a)), 'application/json', a.id + '.json')
    if (o.format === 'sheet') return sheet(c, { ...o, bundle: true }, false)
    if (o.format === 'clips') {
      const tags = [...new Set(a.frames.map((f) => f.tag).filter(Boolean))]
      check(tags.length, 'No named animation clips')
      const files = {},
        index = []
      tags.forEach((tag, i) => {
        const name = String(i + 1).padStart(3, '0')
        const { image, metadata } = packSheet(collect(c, [a.id], o.scale, tag), o)
        files[name + '.png'] = png(image)
        files[name + '.json'] = jsonFile(metadata)
        const settings = clipSettings(a, tag)
        index.push({
          tag,
          direction: settings?.direction ?? 'none',
          loop: settings?.loop ?? true,
          image: name + '.png',
          metadata: name + '.json',
        })
      })
      files['clips.json'] = jsonFile({ asset: a.name, clips: index })
      return payload(zip(files), 'application/zip', a.id + '-clips.zip', { clips: index })
    }
    if (o.format === 'parts') return partsAtlas(c.store, a, o.scale)
    if (o.format === 'apng' || o.format === 'gif') {
      const tag = o.tag ?? (a.frames.every((frame) => frame.tag === a.frames[0].tag) ? a.frames[0].tag : '')
      const items = collect(c, [a.id], o.scale, tag, true)
      const loop = clipSettings(a, tag)?.loop ?? true
      return o.format === 'apng'
        ? payload(apng(items, o.scale, loop), 'image/apng', a.id + '.apng')
        : payload(gif(items, o.scale, loop), 'image/gif', a.id + '.gif')
    }
    const items = collect(c, [a.id], o.scale, o.tag)
    let files = {
      'metadata.json': jsonFile({
        ...describe(a),
        frames: items.map(({ frame }) => ({ ...describe(a).frames[frame], index: frame })),
        exportScale: o.scale,
      }),
    }
    for (let { frame, image: b } of items)
      files[frame + '.png'] = png(resize(b, b.w * o.scale, b.h * o.scale))
    return payload(zip(files), 'application/zip', a.id + '.zip')
  },
  'read',
)
// One trimmed texture per unique cel. Keep the layer stack and animation
// transforms separate so a runtime can replace equipment without rebaking.
function partsAtlas(store, asset, scale) {
  const cache = new Map(),
    items = []
  const layerIndices = new Map(asset.layers.map((layer, index) => [layer.id, index]))
  let area = 0, rotationWork = 0
  const frames = asset.frames.map((source, frame) => {
    const { tag, duration, event } = source
    const parts = framePlacements(asset, source).flatMap((placement) => {
      const { layer, over, x, y, rig, bone, degrees, mesh } = placement
      const transformed = bone || degrees
      const pose = bone ? [x, y, ...bone.pivot, bone.joint.x, bone.joint.y, bone.joint.angle]
        : degrees ? [x, y, ...rig.pivot, degrees] : []
      // A secondary-bone pose can move mesh vertices without changing the
      // primary rigid pose. Build the key from the same geometry as the renderer.
      const meshPose = mesh ? ['mesh', Boolean(bone.mirrorX),
        ...layerMeshGeometry(asset.width, asset.height, placement).posed.flat()] : []
      const key = [over.pixels || layer.pixels, layer.mask || '', ...pose, ...meshPose].join('/')
      if (!cache.has(key)) {
        if (transformed) {
          rotationWork += asset.width * asset.height
          check(rotationWork <= 48000000, 'Parts atlas rotation exceeds work limit')
        }
        const { image: b } = store.placedLayer(asset, placement)
        const box = bounds(b)
        if (box) {
          const { x, y, w, h } = box
          area += w * h * scale * scale
          check(area <= 16777216, 'Parts atlas exceeds 16 megapixels')
          cache.set(key, { x, y, cel: items.length })
          items.push({ asset, frame, cel: items.length, image: region(b, x, y, w, h) })
        } else cache.set(key, null)
      }
      const entry = cache.get(key)
      if (!entry) return []
      return [
        {
          layer: layerIndices.get(layer.id),
          cel: entry.cel,
          x: (entry.x + (transformed ? 0 : x)) * scale,
          y: (entry.y + (transformed ? 0 : y)) * scale,
          opacity: layer.opacity * (over.opacity ?? 1),
        },
      ]
    })
    return { tag, duration, event, parts, ...frameGameMetadata(asset, frame) }
  })
  const { image, metadata } = pack(items, { atlas: true, scale })
  // Shelf packing can reorder textures. Restore the indices used by parts.
  const rects = []
  for (const { cel, rect } of metadata.frames) rects[cel] = rect
  const manifest = {
    version: 1,
    scale,
    size: [asset.width * scale, asset.height * scale],
    anchor: asset.anchor,
    pivot: asset.pivot,
    layers: asset.layers.map(({ id, name, blend, visible }) => ({ id, name, blend, visible })),
    ...(asset.clips?.length ? { clips: asset.clips } : {}),
    rects,
    frames,
  }
  const texture = png(image),
    metadataFile = jsonFile(manifest)
  return payload(
    zip({
      'parts.png': texture,
      'parts.json': metadataFile,
      'preview.html': partsPlayer(texture, metadataFile),
    }),
    'application/zip',
    asset.id + '-parts.zip',
    manifest,
  )
}
register(
  'export.export_project',
  'Export project metadata, style, all frame PNGs and tileset mappings. Can filter to approved assets.',
  {
    approvedOnly: z.boolean().default(false),
    ids: ids.optional(),
  },
  {},
  (c, o) => {
    let selected = Object.values(c.p.assets).filter(
      (a) => (!o.approvedOnly || a.approved) && (!o.ids || o.ids.includes(a.id)),
    )
    check(selected.length, 'No assets match')
    let files = {
      'manifest.json': jsonFile({ name: c.p.name, style: c.p.style, assets: selected.map(describe) }),
    }
    for (let { asset, frame, image } of collect(
      c,
      selected.map((a) => a.id),
      1,
    ))
      files[asset.id + '/' + frame + '.png'] = png(image)
    return payload(zip(files), 'application/zip', c.p.id + '.zip')
  },
  'read',
)
register(
  'system.capabilities',
  'Discover namespaces, tools, local limits and supported providers.',
  {},
  {},
  () => ({
    version: pkg.version,
    tools: list().map((t) => t.name),
    maxDimension: 2048,
    maxFrames: 240,
    formats: ['png', 'apng', 'gif', 'svg', 'json', 'zip'],
    providers: [
      'local-keywords',
      ...capabilities()
        .filter((v) => v.enabled)
        .map((v) => v.id),
    ],
  }),
  'read',
)
