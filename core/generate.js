import {
  z,
  register,
  edit,
  asset,
  layer,
  result,
  label,
  id,
  int,
  size,
  coord,
  unit,
  frameIndex,
  clipFields,
} from './registry.js'
import { findAsset, findLayer, editable, frame, uid, now } from './store.js'
import { bitmap, resize, blit, check, map, adjust, region, nearest, line } from './raster.js'
import { createArt } from './studio.js'
import { styles, subjects } from './illustration.js'
import { sample, adapt, materials, texture, library, random } from './content.js'
import { tiles, validateTiles, renderMap, environment, layout } from './terrain.js'
import { updateClipOrders, validateClip, validateClips } from './clip-edit.js'
import { terrainStamp, terrainFill, terrainMotifPoints } from '../public/draw-geometry.js'
import {writeVariantOverrides,retainCompatibleVariantOverrides} from './tile-variant-overrides.js'
import { linkedScenesToRefresh, verifyLinkedSceneSnapshot, refreshLinkedScenePreview } from './scene-linked-refresh.js'
import { gameBoxSchema, resolvedSocketSchema, validateGameMetadata } from './game-metadata.js'

const seed = int(0, 2147483647).default(42),
  name = label.optional(),
  material = z.enum(Object.keys(materials))
const options = {
  style: z.enum(Object.keys(styles)).optional(),
  name,
  seed,
  width: int(16, 512).default(96),
  height: int(16, 512).default(96),
  density: z.number().min(0.1).max(2).default(1),
  trunk: z.number().min(0.36).max(0.54).default(0.46),
  season: z.enum(['spring', 'summer', 'autumn', 'winter']).default('summer'),
  species: z.enum(['oak', 'pine']).default('oak'),
}
function generate({ p, store }, o) {
  const subject = o.kind === 'tree' ? o.species : o.kind
  if (o.kind === 'grass-material') o.kind = 'grass'
  if (!o.material && Object.hasOwn(subjects, subject)) {
    const { species, prompt, kind, ...settings } = o
    return createArt({ p, store }, { ...settings, kind: subject }, { description: prompt || '' })
  }
  let parts, title, category
  let { kind, width: w, height: h } = o
  if (Object.hasOwn(materials, kind)) {
    parts = [{ name: kind, image: texture(kind, w, h, o.seed, p.style) }]
    category = 'Terrain'
    title = kind + ' texture'
  } else {
    let template = library.find((t) => t[0] === kind)
    check(
      template,
      'No matching local generator. Try tree, pine, cottage, chest, campfire, mushrooms, well, barrel, rocks, sign, grass, stone, snow, soil, wood or water.',
      'NO_GENERATOR',
    )
    title = template[1]
    category = template[2]
    parts = sample(kind, w, h)
    let rand = random(o.seed),
      hue = Math.round(rand() * 52 - 26),
      flip = rand() < 0.5
    parts = parts.map(({ name, image: b }) => ({
      name,
      image: map(b, (_, x, y) => {
        let j = (y * w + (flip ? w - 1 - x : x)) * 4
        return adjust(b.data.subarray(j, j + 4), { hue })
      }),
    }))
  }
  const a = store.add(p, o.name || title, category, adapt(parts, p.style), {
    source: Object.hasOwn(materials, kind) ? 'Procedural' : 'Sample variation',
    generator: o,
    seed: o.seed,
    status: 'Generated',
    description: o.prompt || '',
  })
  a.status = 'Generated'
  return result(a)
}
register(
  'generator.create_tree',
  'Grow a seeded canopy, branching trunk and shadow as editable layers.',
  options,
  { seed: 822 },
  (c, o) => generate(c, { ...o, kind: 'tree' }),
)
register(
  'generator.create_building',
  'Grow a layered cottage with a seeded roof, windows, walls and garden.',
  {
    name,
    seed,
    style: z.enum(Object.keys(styles)).optional(),
    width: int(16, 1024).default(192),
    height: int(16, 1024).default(144),
  },
  { seed: 2 },
  (c, o) => generate(c, { ...o, kind: 'cottage' }),
)
register(
  'texture.create_seamless',
  'Generate a periodic material with matching opposing borders.',
  { name, seed, material, width: size.default(32), height: size.default(32) },
  { material: 'wood' },
  (c, o) => generate(c, { ...o, kind: o.material }),
)
register(
  'material.list',
  'Read registered material ramps and project overrides.',
  { defaultsOnly: z.boolean().default(false) },
  {},
  ({ p }, { defaultsOnly }) => ({ materials: defaultsOnly ? materials : { ...materials, ...p.style.materials } }),
  'read',
)
const aliases = {
  cherry: /cherry|sakura|albalı/i,
  palm: /palm|palma/i,
  bush: /bush|kol\b/i,
  flower: /flower|çiçək|gül/i,
  cactus: /cactus|kaktus/i,
  cloud: /cloud|bulud/i,
  tower: /tower|qüllə/i,
  fence: /fence|çəpər/i,
  lantern: /lantern|fənər/i,
  potion: /potion|elixir|iksir/i,
  gem: /crystal|gem|kristal/i,
  grass: /meadow|blades|çəmən/i,
  cottage: /cottage|house|cabin|ev\b/i,
  tree: /pine|tree|oak|ağac|şam/i,
  well: /well|quyu/i,
  rock: /rock|boulder|qaya/i,
  campfire: /fire|ocaq/i,
  sign: /sign|lövhə/i,
  mushroom: /mushroom|göbələk/i,
  chest: /chest|sandıq/i,
  barrel: /barrel|çəllək/i,
  grassTexture: /grass|otlaq/i,
  water: /water|su\b/i,
  wood: /wood|taxta/i,
  stone: /stone|daş/i,
  snow: /snow|qar/i,
}
// An expected route is an assertion, not a fuzzy prompt or override. Accept
// unknown canonical-looking IDs so unsupported requests return useful mismatch.
export const expectedDescriptionKind=z.string().regex(/^[a-z][a-z0-9-]{0,63}$/).optional()
register(
  'asset.create_from_description',
  'Local keyword routing to procedural generators and template variants. An optional expectedKind assertion (oak/pine, grass-material, or actual route ID) rejects mismatches before generation. Does not contact a model.',
  {
    ...options,
    width: int(16, 512).optional(),
    height: int(16, 512).optional(),
    prompt: z.string().trim().min(1).max(2000),
    expectedKind: expectedDescriptionKind,
  },
  { prompt: 'Autumn oak tree' },
  (c, {expectedKind,...o}) => {
    let kind =
      Object.keys(aliases).find((k) => aliases[k].test(o.prompt)) ||
      Object.keys(materials).find((k) => o.prompt.toLowerCase().includes(k))
    const species=/pine|şam/i.test(o.prompt)?'pine':o.species
    const resolvedKind=kind==='tree'?species:kind==='grassTexture'?'grass-material':kind
    if(expectedKind!==undefined){
      check(resolvedKind===expectedKind,
        'Keyword route mismatch: expected '+expectedKind+'; resolved '+(resolvedKind??'none')+
        '. No asset created. Choose an explicit supported generator or draw the intended subject.','ROUTE_MISMATCH')
    }
    const routed=made=>expectedKind===undefined?made:{...made,route:{expectedKind,resolvedKind,method:'local-keyword',verified:'explicit-assertion-only'}}
    if (kind === 'grassTexture')
      return routed(generate(
        { p: c.p, store: c.store },
        { ...o, kind: 'grass-material', width: o.width || 96, height: o.height || 96 },
      ))
    const style =
      Object.keys({ pixel: 1, flat: 1, cartoon: 1, watercolor: 1, ink: 1, neon: 1 }).find((k) =>
        new RegExp('(^|[^a-z])' + k + '([^a-z]|$)', 'i').test(o.prompt),
      ) ||
      (/akvarel/i.test(o.prompt)
        ? 'watercolor'
        : /vektor/i.test(o.prompt)
          ? 'flat'
          : /cizgi/i.test(o.prompt)
            ? 'cartoon'
            : o.style)
    const season = /winter|snow|qış/i.test(o.prompt)
      ? 'winter'
      : /autumn|fall|payız/i.test(o.prompt)
        ? 'autumn'
        : /spring|yaz/i.test(o.prompt)
          ? 'spring'
          : o.season
    return routed(generate(c, {
      ...o,
      kind,
      style,
      season,
      species,
      width: o.width || (kind === 'cottage' ? 192 : 96),
      height: o.height || (kind === 'cottage' ? 144 : 96),
    }))
  },
)
register(
  'asset.generate_variants',
  'Make seeded color variants as new drafts without touching the original.',
  {
    ...asset,
    seed,
    count: int(1, 16).default(3),
    hueRange: int(1, 180).default(45),
  },
  { assetId: 'oak', count: 2 },
  ({ p, store }, o) => {
    let a = findAsset(p, o.assetId),
      rand = random(o.seed),
      assets = []
    check(a.width * a.height * a.layers.length * o.count <= 16777216, 'Reduce variant count')
    for (let i = 0; i < o.count; i++) {
      let hue = Math.round((rand() * 2 - 1) * o.hueRange)
      let b = structuredClone(a)
      const match = p.style.locked ? nearest(p.style.palette) : (c) => c
      for (let l of b.layers)
        for (let v of [l, ...b.frames.map((f) => f.overrides[l.id])]) {
          if (v?.pixels)
            v.pixels = store.put(
              map(store.pixels(b, v.pixels), (c) => (c[3] ? match(adjust(c, { hue })) : null)),
            )
        }
      Object.assign(b, {
        name: a.name + ' ' + (i + 1),
        id: uid(),
        approved: false,
        status: 'Generated',
        created: now(),
        modified: now(),
        version: 1,
        source: 'Hue variant',
        references: [a.id],
        seed: o.seed,
        generator: { hue, index: i },
      })
      delete b.validation
      p.assets[b.id] = b
      assets.push(b.id)
    }
    return { ...result(p.assets[assets[0]]), assets }
  },
)
const edgeStyle = z.enum(['rounded', 'classic']).default('rounded')
const tile = {
  edgeStyle,
  tileSize: int(8, 64).default(16),
  foreground: material.default('grass'),
  background: material.default('water'),
  seed,
}
function build({ store, p }, o) {
  const { image, info } = tiles(o, p.style)
  const a = store.add(p, o.name || o.system + ' tiles', 'Terrain', [{ name: 'Tiles', image }], {
    tileSize: o.tileSize,
    tileset: info,
    source: 'Autotile',
    seed: o.seed,
  })
  return { ...result(a), validation: validateTiles(image, info) }
}
register(
  'autotile.build_blob47',
  'Build a 47-mask atlas and complete raw neighbor lookup.',
  { ...tile, name },
  { tileSize: 16 },
  (c, o) => build(c, { ...o, system: 'blob47' }),
)
register(
  'autotile.build',
  'Build a 4-bit, blob or raw adjacency atlas.',
  { ...tile, name, system: z.enum(['edge16', 'blob47', 'raw256']) },
  { system: 'edge16' },
  build,
)
register(
  'autotile.validate_tileset',
  'Check masks, sizes, missing centers and edge compatibility.',
  asset,
  { assetId: 'tiles' },
  ({ p, store }, o) => {
    const a = findAsset(p, o.assetId)
    check(a.tileset, 'Select an autotile asset')
    return { validation: validateTiles(store.render(a), a.tileset) }
  },
  'read',
)
register(
  'tilemap.create',
  'Paint rows of 0/1 using the selected atlas and its lookup.',
  {
    ...asset,
    name,
    grid: z
      .array(z.string().regex(/^[01]{1,128}$/))
      .min(1)
      .max(128),
  },
  { assetId: 'tiles', grid: ['010', '111', '010'] },
  ({ store, p }, o) => {
    let a = findAsset(p, o.assetId)
    check(a.tileset, 'Select an autotile asset')
    const image = renderMap(o.grid, store.render(a), a.tileset, p.style)
    return result(
      store.add(p, o.name || 'Tile map', 'Environments', [{ name: 'Terrain', image }], {
        grid: o.grid,
        tileSize: a.tileSize,
        atlasId: a.id,
        references: [a.id],
      }),
    )
  },
)
register(
  'scene.generate_environment',
  'Generate grass and water and Y-sorted object placements from library sprites.',
  {
    name,
    seed,
    cols: int(4, 64).default(24),
    rows: int(4, 64).default(16),
    tileSize: int(8, 32).default(16),
    edgeStyle,
    extend: z.boolean().default(true),
    water: unit.default(0.18),
    density: unit.default(0.1),
    sources: z.array(id).max(24).optional(),
  },
  { seed: 2 },
  ({ store, p }, o) => {
    let ids =
      o.sources ||
      Object.values(p.assets)
        .filter((a) => a.category === 'Nature')
        .slice(0, 8)
        .map((a) => a.id)
    const { layers, placements, grid } = environment(
      o,
      p.style,
      ids.map((id) => {
        const asset = findAsset(p, id)
        return { id, kind: asset.generator?.kind || asset.id, b: store.render(asset) }
      }),
    )
    return result(
      store.add(p, o.name || 'River valley', 'Environments', layers, {
        placements,
        grid,
        tileSize: o.tileSize,
        source: 'Environment',
        references: ids,
        generator: o,
        seed: o.seed,
      }),
    )
  },
)
edit(
  'tilemap.paint',
  'Paint cells in a scene or linked tilemap and retile their immediate neighbors. Optional diamond radius 0–2 or four-connected fill of one seed. For a saved 32px Tileset Creator map, terrain:{motif:[rows]} stamps 0 erase, 1 paint, . skip at up to 16 points.',
  {
    points: z
      .array(z.tuple([int(0, 127), int(0, 127)]))
      .min(1)
      .max(4096),
    terrain: z.union([int(0, 1),z.strictObject({motif:z.array(z.string().regex(/^[01.]{1,16}$/)).min(1).max(16)})]),
    continuous: z.boolean().default(false),
    radius: int(0, 2).default(0),
    mode: z.enum(['stroke','fill']).default('stroke'),
  },
  { points: [[2, 1]], terrain: 1 },
  (ctx, o, a) => {
    const {p,store}=ctx
    check(a.grid, 'Open a tilemap or a generated environment')
    const layer = a.layers[0],
      s = a.tileSize
    editable(a, layer)
    check(a.width === a.grid[0].length * s && a.height === a.grid.length * s, 'Map dimensions changed')
    const affected = new Set(),grid=[...a.grid],motif=typeof o.terrain==='object'
    function paint(x, y, terrain=o.terrain) {
      check(grid[y]?.[x], 'Tile coordinate outside map')
      const row = grid[y]
      if (row[x] === String(terrain)) return
      grid[y] = row.slice(0, x) + String(terrain) + row.slice(x + 1)
      for (let v = y - 1; v <= y + 1; v++)
        for (let u = x - 1; u <= x + 1; u++) if (grid[v]?.[u]) affected.add(v * grid[0].length + u)
    }
    // Validate all supplied centers before any brush operation. Unlike the
    // centers, the outer cells of a radius stamp can safely clip at map bounds.
    o.points.forEach(([x,y]) => check(grid[y]?.[x] !== undefined, 'Tile coordinate outside map'))
    if (motif) {
      check(a.atlasId&&s===32&&!o.continuous&&o.radius===0&&o.mode==='stroke',
        'Terrain motif requires a saved 32px Tileset Creator map and no radius, continuous or fill mode')
      try { terrainMotifPoints(grid,o.terrain.motif,o.points,paint) }
      catch(error){check(false,error.message)}
    } else if (o.mode === 'fill') {
      check(o.points.length === 1 && !o.continuous && o.radius === 0, 'Fill requires one seed and no radius or continuous stroke')
      terrainFill(grid,...o.points[0],o.terrain,paint)
    } else {
      const stamp = (x,y) => terrainStamp(grid,x,y,o.radius,paint)
      o.points.forEach((point, i) => {
        if (o.continuous && i) line(...o.points[i - 1], ...point, stamp)
        else stamp(...point)
      })
    }
    let image, info
    if (a.atlasId) {
      const atlas = findAsset(p, a.atlasId)
      image = store.render(atlas)
      info = atlas.tileset
      check(info && s === info.tileSize && image.w === s * info.columns, 'Atlas no longer compatible')
    } else {
      ;({ image, info } = tiles(
        { ...a.generator, foreground: 'grass', background: 'water', system: 'blob47' },
        p.style,
      ))
    }
    let retained
    const blitPins=(target,pins,cells)=>{
      for(const {x,y,tileId} of pins)if(!cells||cells.has(y*grid[0].length+x))
        blit(target,region(image,(tileId%info.columns)*s,Math.floor(tileId/info.columns)*s,s,s),x*s,y*s)
      return target
    }
    if(motif){
      check(info.renderProfile&&a.layers.length===1&&a.frames.length===1&&!Object.keys(a.frames[0].overrides).length&&
        !layer.mask&&!layer.vector&&!layer.attachment&&!layer.x&&!layer.y&&layer.visible&&layer.opacity===1&&layer.blend==='normal',
        'Restore the saved Tileset Creator map before stamping')
      retained=retainCompatibleVariantOverrides(a.variantOverrides??[],a.grid,grid,info)
      const prior=blitPins(renderMap(a.grid,image,info,p.style),a.variantOverrides??[])
      check(prior.data.equals(store.render(a).data),'Saved terrain pixels differ from the linked atlas; restore before stamping')
    }
    const scenes=affected.size?linkedScenesToRefresh(ctx,new Set([a.id])):[]
    for(const scene of scenes)verifyLinkedSceneSnapshot(ctx,scene)
    a.grid=grid
    if(a.variantOverrides?.length)writeVariantOverrides(a,motif?retained:a.variantOverrides.filter(({x,y})=>!affected.has(y*a.grid[0].length+x)))
    const base = renderMap(a.grid, image, info, p.style, store.pixels(a, layer.pixels), affected)
    if(motif)blitPins(base,retained,affected)
    layer.pixels = store.put(base)
    for(const scene of scenes)refreshLinkedScenePreview(ctx,scene)
    return { changedLayers: [layer.id], cells: affected.size }
  },
)
edit(
  'scene.place',
  'Place a scaled library sprite on a new editable layer. Top left coordinates.',
  { source: id, x: coord, y: coord, width: size.optional() },
  { source: 'oak', x: 0, y: 0 },
  ({ store, p }, o, a) => {
    let src = findAsset(p, o.source)
    check(src !== a, 'Choose another object')
    let b = store.render(src),
      w = o.width || b.w,
      h = Math.max(1, Math.round((w * b.h) / b.w))
    let l = store.layer(src.name, blit(bitmap(a.width, a.height), resize(b, w, h), o.x, o.y))
    a.layers.push(l)
    a.references = [...new Set([...a.references, src.id])]
    return { layerId: l.id }
  },
)
edit(
  'animation.create_loop',
  'Animate only one layer using cyclic offsets or a light pulse. Replaces the timeline.',
  {
    layerId: id.optional(),
    frames: int(2, 120).default(8),
    fps: int(1, 60).default(8),
    amount: int(1, 64).default(2),
    mode: z.enum(['sway', 'bob', 'pulse']).default('sway'),
    tag: label.default('Loop'),
  },
  { mode: 'pulse' },
  (_, o, a, l) => {
    delete a.clips
    a.frames = Array.from({ length: o.frames }, (_, i) => {
      let s = Math.sin((2 * Math.PI * i) / o.frames),
        n = Math.round(s * o.amount)
      return {
        tag: o.tag,
        duration: Math.round(1000 / o.fps),
        overrides: {
          [l.id]: o.mode === 'pulse' ? { opacity: 0.7 + 0.3 * s } : o.mode === 'sway' ? { x: n } : { y: n },
        },
      }
    })
  },
)
edit(
  'timeline.frame',
  'Duplicate, insert, move, delete or retime a frame. Indices begin at zero.',
  {
    index: frameIndex,
    action: z.enum(['duplicate', 'insert', 'move', 'delete', 'update']),
    to: frameIndex.optional(),
    duration: int(10, 60000).optional(),
    tag: label.optional(),
    event: z.string().optional(),
  },
  { index: 0, action: 'duplicate' },
  (_, o, a) => {
    let frames = a.frames,
      f = frames[o.index]
    check(f, 'Frame not found')
    const previousFrames = a.clips?.length ? frames.slice() : null
    if (o.action === 'delete') {
      check(frames.length > 1, 'Keep one frame')
      frames.splice(o.index, 1)
    } else if (o.action === 'move') {
      check(frames[o.to], 'Invalid target')
      frames.splice(o.to, 0, ...frames.splice(o.index, 1))
    } else if (o.action === 'update') {
      for (let k of ['duration', 'tag', 'event']) if (o[k] !== undefined) f[k] = o[k]
    } else {
      check(frames.length < 240, '240 frame maximum')
      frames.splice(o.index + 1, 0, o.action === 'duplicate' ? structuredClone(f) : frame())
    }
    if (previousFrames) updateClipOrders(a, previousFrames)
  },
)
edit(
  'timeline.clip',
  'Set a named clip’s facing direction, loop behavior and optional playback order. Frame indices begin at zero. Omit order to follow the timeline.',
  clipFields,
  { tag: 'Idle', direction: 'down', loop: true },
  (_, { tag, direction, loop, order }, a) => {
    const clip = { tag, direction, loop, ...(order ? { order } : {}) }
    validateClip(a, clip)
    const clips = (a.clips ??= [])
    const index = clips.findIndex((item) => item.tag === tag)
    if (index < 0) clips.push(clip)
    else clips[index] = clip
  },
)
edit(
  'timeline.keyframe',
  'Place a layer key and optionally interpolate to another frame.',
  {
    layerId: id.optional(),
    index: frameIndex,
    to: frameIndex.optional(),
    x: coord.default(0),
    y: coord.default(0),
    opacity: unit.default(1),
    ease: z.enum(['linear', 'smooth']).default('linear'),
  },
  { index: 0, x: 1 },
  (_, o, a, l) => {
    let end = o.to ?? o.index
    check(a.frames[end] && end >= o.index, 'Invalid frame range')
    let start = { x: 0, y: 0, opacity: 1, ...a.frames[o.index].overrides[l.id] }
    for (let i = o.index; i <= end; i++) {
      let t = end === o.index ? 1 : (i - o.index) / (end - o.index)
      if (o.ease === 'smooth') t = t * t * (3 - 2 * t)
      let v = (a.frames[i].overrides[l.id] ??= {})
      for (let key of ['x', 'y', 'opacity']) {
        let val = start[key] + (o[key] - start[key]) * t
        v[key] = key === 'opacity' ? val : Math.round(val)
      }
    }
  },
)
register(
  'spritesheet.restore',
  'Reconstruct an animation from an imported Spriteforge sheet and its JSON metadata.',
  {
    ...asset,
    metadata: z.object({
      width: size,
      height: size,
      scale: int(1, 16),
      clips: z.array(z.object(clipFields)).max(240).optional(),
      frames: z
        .array(
          z.object({
            id,
            rect: z.tuple([int(0, 2048), int(0, 2048), size, size]),
            sourceSize: z.tuple([size, size]),
            trim: z.tuple([int(0, 2048), int(0, 2048), size, size]),
            duration: int(10, 60000),
            tag: z.string().max(96),
            event: z.string().max(4096).optional(),
            anchor: z.tuple([z.number(), z.number()]).optional(),
            pivot: z.tuple([z.number(), z.number()]).optional(),
            rotated: z.literal(false),
            hitboxes: z.array(gameBoxSchema).max(32).optional(),
            hurtboxes: z.array(gameBoxSchema).max(32).optional(),
            sockets: z.array(resolvedSocketSchema).max(32).optional(),
          }),
        )
        .min(1)
        .max(240),
    }),
  },
  {
    assetId: 'sheet',
    metadata: {
      width: 32,
      height: 32,
      scale: 1,
      frames: [
        {
          id: 'hero',
          rect: [0, 0, 32, 32],
          sourceSize: [32, 32],
          trim: [0, 0, 32, 32],
          duration: 100,
          tag: 'idle',
          rotated: false,
        },
      ],
    },
  },
  ({ p, store }, o) => {
    const source = findAsset(p, o.assetId),
      image = store.render(source),
      meta = o.metadata
    check(image.w === meta.width && image.h === meta.height, 'Sheet dimensions do not match metadata')
    const first = meta.frames[0],
      [w, h] = first.sourceSize
    check(w * h * meta.frames.length <= 16777216, 'Restored animation exceeds 16 megapixels')
    check(
      meta.frames.every((f) => f.id === first.id && f.sourceSize[0] === w && f.sourceSize[1] === h),
      'Frames must belong to one asset with one canvas size',
    )
    const restored = meta.frames.map((f) => {
      const [x, y, rw, rh] = f.rect,
        [tx, ty, tw, th] = f.trim
      check(
        x + rw <= image.w &&
          y + rh <= image.h &&
          tx + tw <= w &&
          ty + th <= h &&
          rw === tw * meta.scale &&
          rh === th * meta.scale,
        'Invalid frame bounds in metadata',
      )
      return blit(bitmap(w, h), resize(region(image, x, y, rw, rh), tw, th), tx, ty)
    })
    const a = store.add(
      p,
      source.name + ' animation',
      source.category,
      [{ name: 'Sprite', image: restored[0] }],
      {
        source: 'Sheet import',
        references: [source.id],
        anchor: first.anchor || [0.5, 1],
        pivot: first.pivot || [0.5, 0.5],
      },
    )
    a.frames = meta.frames.map((f, i) => ({
      tag: f.tag,
      duration: f.duration,
      ...(f.event === undefined ? {} : { event: f.event }),
      ...((f.hitboxes || f.hurtboxes || f.sockets) ? { gameplay: {
        hitboxes: f.hitboxes ?? [], hurtboxes: f.hurtboxes ?? [],
        ...(f.sockets ? { resolvedSockets: f.sockets } : {}),
      } } : {}),
      overrides: { [a.layers[0].id]: { pixels: store.put(restored[i]) } },
    }))
    if (meta.clips) {
      a.clips = meta.clips
      validateClips(a)
    }
    validateGameMetadata(a)
    return result(a)
  },
)
register(
  'spritesheet.slice',
  'Slice a uniform grid into animation frames, with optional margins and spacing.',
  {
    ...asset,
    width: size,
    height: size,
    margin: int(0, 2048).default(0),
    spacing: int(0, 2048).default(0),
    duration: int(10, 60000).default(100),
  },
  { assetId: 'oak', width: 48, height: 48 },
  ({ p, store }, o) => {
    const a = findAsset(p, o.assetId),
      src = store.render(a),
      w = o.width,
      h = o.height,
      innerW = src.w - 2 * o.margin,
      innerH = src.h - 2 * o.margin,
      cols = (innerW + o.spacing) / (w + o.spacing),
      rows = (innerH + o.spacing) / (h + o.spacing)
    check(
      Number.isInteger(cols) && Number.isInteger(rows) && cols > 0 && rows > 0 && cols * rows <= 240,
      'Grid must divide the sheet into 1–240 frames',
    )
    let b = store.add(
      p,
      a.name + ' animation',
      a.category,
      [{ name: 'Sprite', image: region(src, o.margin, o.margin, w, h) }],
      { source: 'Slice', references: [a.id] },
    )
    b.frames = []
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++)
        b.frames.push({
          duration: o.duration,
          tag: 'Loop',
          overrides: {
            [b.layers[0].id]: {
              pixels: store.put(
                region(src, o.margin + col * (w + o.spacing), o.margin + row * (h + o.spacing), w, h),
              ),
            },
          },
        })
    return result(b)
  },
)
