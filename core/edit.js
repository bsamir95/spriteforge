import { setCelPixels } from './cels.js'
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
  point,
  unit,
  rect,
  ink,
  rgb,
  frameIndex,
} from './registry.js'
import { findAsset, describe, uid, editable, now } from './store.js'
import { framePlacements, mapAttachmentPoints } from './layer-placement.js'
import { layerMeshCoordinates } from './layer-mesh.js'
import { scaleGameMetadata } from './game-metadata.js'
import { protectedRasterMask } from './protected-regions.js'
import { skeletonPixel, skeletonToLocal, skeletonToWorld } from './skeleton.js'
import {
  bitmap,
  blit,
  get,
  set,
  map,
  line,
  stroke,
  adjust,
  inside,
  nearest,
  palette,
  check,
  color,
  hex,
  resize,
  region,
  decode,
  flood,
} from './raster.js'
import { styles } from './illustration.js'
import { newProject, materials } from './content.js'
import { metadataText, metadataRules } from './metadata-budget.js'

register(
  'project.create',
  'Create an empty project with an independent style profile.',
  { name: label },
  { name: 'Forest' },
  (c, o) => {
    c.p = newProject(uid(), o.name)
    c.store.save(c.p, null, 'Initialize')
    return { id: c.p.id, name: o.name }
  },
  'control',
)
register(
  'workspace.inspect',
  'Read the current project, asset index, style and history availability.',
  {},
  {},
  ({ db, p, row, r }) => ({
    id: p.id,
    name: p.name,
    categories: p.categories,
    style: p.style,
    assets: Object.values(p.assets).map(describe),
    projects: db
      .prepare("SELECT id,json_extract(doc,'$.name') AS name FROM projects JOIN revisions ON head=n")
      .all(),
    undo: !!r.parent,
    redo: JSON.parse(row.redo).length > 0,
    head: row.head,
  }),
  'read',
)
register(
  'project.update',
  'Rename a project or add nested categories using slash separators.',
  { name: label.optional(), categories: z.array(label).max(100).optional() },
  { categories: ['Nature/Plants'] },
  ({ p }, o) => {
    if (o.name) p.name = o.name
    p.categories = [...new Set([...p.categories, ...(o.categories || [])])]
    return { categories: p.categories, name: p.name }
  },
)
register(
  'style.get',
  'Read active art direction, palette, references and approved masters.',
  {},
  {},
  ({ p }) => ({ style: p.style }),
  'read',
)
const colors = z.array(rgb).min(1).max(256)
register(
  'style.update',
  'Version art direction. Palette locking constrains generation and subsequent strokes.',
  {
    patch: z
      .strictObject({
        name: label,
        primary: label,
        renderer: z.enum(Object.keys(styles)),
        secondary: metadataText('secondary'),
        atmosphere: label,
        perspective: label,
        palette: colors,
        locked: z.boolean(),
        tileSize: size,
        pixelScale: size,
        worldScale: size,
        lighting: label,
        shadow: label,
        outline: int(0, 64),
        outlineColor: rgb,
        shading: label,
        references: z.array(id),
        masters: z.array(id),
        constraints: z.array(label),
        forbidden: z.array(label),
        notes: metadataText('notes'),
        materials: z.partialRecord(z.enum(Object.keys(materials)), z.array(rgb).length(4)),
        rules: metadataRules,
      })
      .partial(),
  },
  { patch: { perspective: 'Isometric' } },
  ({ p }, { patch }) => {
    for (let key of patch.references || []) findAsset(p, key)
    for (let key of patch.masters || []) check(findAsset(p, key).approved, 'Master must be approved')
    Object.assign(p.style, patch)
    p.style.version++
    return { style: p.style }
  },
)
register(
  'asset.create',
  'Create a transparent RGBA canvas.',
  {
    name: label,
    width: size.default(64),
    height: size.default(64),
    category: label.default('Items'),
    id: id.optional(),
  },
  { name: 'Apple' },
  ({ store, p }, o) => {
    return result(
      store.add(
        p,
        o.name,
        o.category,
        [{ name: 'Layer 1', image: bitmap(o.width, o.height) }],
        o.id ? { id: o.id } : {},
      ),
    )
  },
)
register(
  'asset.inspect',
  'Read metadata, frame overrides and layers, ordered bottom to top.',
  asset,
  { assetId: 'cottage' },
  ({ p }, o) => result(findAsset(p, o.assetId), []),
  'read',
)
register(
  'library.search',
  'Search by category, tag, name, or favorites.',
  { query: z.string().default(''), category: label.optional(), favorites: z.boolean().default(false) },
  { query: 'tree' },
  ({ p }, o) => ({
    assets: Object.values(p.assets)
      .filter(
        (a) =>
          (!o.category || a.category === o.category) &&
          (!o.favorites || a.favorite) &&
          [a.name, ...a.tags].join(' ').toLowerCase().includes(o.query.toLowerCase()),
      )
      .map(describe),
  }),
  'read',
)
const anchor = z.tuple([unit, unit])
edit(
  'asset.update',
  'Update metadata, normalized pivot, tags, collision rectangle, or review state.',
  {
    patch: z
      .strictObject({
        name: label,
        description: metadataText('description'),
        license: metadataText('license'),
        category: label,
        tags: z.array(label),
        favorite: z.boolean(),
        references: z.array(id),
        status: z.enum(['Draft', 'Under Review', 'Needs Revision', 'Archived']),
        collision: z.strictObject(rect).nullable(),
        nineSlice: z.tuple([coord, coord, coord, coord]),
        anchor,
        pivot: anchor,
        pixelScale: size,
        worldScale: size,
        tileSize: size,
        perspective: label,
      })
      .partial(),
  },
  { patch: { tags: ['cozy'] } },
  ({ p }, o, a) => {
    for (let ref of o.patch.references || []) findAsset(p, ref)
    if (!p.categories.includes(o.patch.category) && o.patch.category) p.categories.push(o.patch.category)
    Object.assign(a, o.patch)
  },
)
register(
  'asset.duplicate',
  'Fork an editable draft including layers and animation.',
  { ...asset, name: label.optional() },
  { assetId: 'cottage' },
  ({ p }, o) => {
    const src = findAsset(p, o.assetId)
    let a = {
      ...structuredClone(src),
      id: uid(),
      name: o.name || src.name + ' copy',
      approved: false,
      status: 'Draft',
      source: 'Duplicate',
      references: [src.id],
      version: 1,
      created: now(),
      modified: now(),
    }
    delete a.validation
    delete a.materialExamples
    p.assets[a.id] = a
    return result(a)
  },
)
register(
  'asset.delete',
  'Remove an unapproved asset if nothing references it. Undo restores it.',
  asset,
  { assetId: 'barrel' },
  ({ p }, o) => {
    const a = findAsset(p, o.assetId)
    editable(a)
    check(
      !Object.values(p.assets).some((x) => x.references.includes(a.id)) && !p.style.references.includes(a.id),
      'Asset still referenced',
    )
    delete p.assets[a.id]
    return { assetId: a.id }
  },
)
register(
  'image.import',
  'Import base64 PNG pixels as a separate draft with provenance.',
  {
    name: label,
    png: z.string().max(24000000),
    category: label.default('Imports'),
    provenance: metadataText('provenance').default('Local PNG'),
    license: metadataText('license').default('Unspecified'),
  },
  {
    name: 'Dot',
    png: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  },
  ({ store, p }, o) => {
    const b = decode(Buffer.from(o.png, 'base64'), 2048)
    return result(
      store.add(p, o.name, o.category, [{ name: o.name, image: b }], {
        source: 'Import',
        provenance: o.provenance,
        license: o.license,
      }),
    )
  },
)
const layerKey = { layerId: id.optional() }
edit(
  'layer.create',
  'Add a transparent layer on top.',
  { name: label.default('Layer') },
  { name: 'Leaves' },
  ({ store }, o, a) => {
    const l = store.layer(o.name, bitmap(a.width, a.height))
    a.layers.push(l)
    return { layerId: l.id, changedLayers: [l.id] }
  },
)
edit(
  'layer.update',
  'Change visibility, lock, position, opacity, blend mode or stack index.',
  {
    ...layerKey,
    patch: z
      .strictObject({
        name: label,
        visible: z.boolean(),
        locked: z.boolean(),
        opacity: unit,
        blend: z.enum(['normal', 'multiply', 'add', 'screen']),
        x: coord,
        y: coord,
        index: int(0, 1024),
      })
      .partial(),
  },
  { patch: { opacity: 0.8 } },
  (_, o, a, l) => {
    let { index, ...patch } = o.patch
    if (l.locked)
      check(
        Object.keys(o.patch).every((k) => ['visible', 'locked'].includes(k)),
        'Unlock this layer first',
        'LOCKED',
      )
    Object.assign(l, patch)
    if (index !== undefined) {
      a.layers.splice(a.layers.indexOf(l), 1)
      a.layers.splice(index, 0, l)
    }
  },
)
edit('layer.duplicate', 'Copy a layer and its animation track.', layerKey, {}, (_, o, a, l) => {
  let dup = { ...l, id: uid(), name: l.name + ' copy' }
  a.layers.splice(a.layers.indexOf(l) + 1, 0, dup)
  const binding = a.skeleton?.bindings.find((part) => part.layerId === l.id)
  if (binding) a.skeleton.bindings.push({ ...binding, layerId: dup.id })
  for (const f of a.frames) {
    if (f.overrides[l.id]) f.overrides[dup.id] = { ...f.overrides[l.id] }
    if (f.layerOrder?.includes(l.id)) f.layerOrder.splice(f.layerOrder.indexOf(l.id) + 1, 0, dup.id)
  }
  return { layerId: dup.id, changedLayers: [dup.id] }
})
edit('layer.delete', 'Remove one unlocked layer and its track.', layerKey, {}, ({p}, o, a, l) => {
  check(!Object.values(p.assets).some(x=>x.sceneStage?.pathOverlay?.assetId===a.id && x.sceneStage.pathOverlay.layerId===l.id),
    'Layer still linked as a scene path overlay; remove the overlay from saved scenes first')
  check(a.layers.length > 1, 'Keep at least one layer')
  a.layers.splice(a.layers.indexOf(l), 1)
  if (a.skeleton) a.skeleton.bindings = a.skeleton.bindings.filter((part) => part.layerId !== l.id)
  for (const layer of a.layers) if (layer.attachment?.parentId === l.id) delete layer.attachment
  for (const frame of a.frames) {
    delete frame.overrides[l.id]
    if (frame.layerOrder) frame.layerOrder = frame.layerOrder.filter((id) => id !== l.id)
  }
  for (const rig of a.rigs || []) rig.layers = rig.layers.filter((key) => key !== l.id)
  const empty = (a.rigs || []).filter((r) => !r.layers.length).map((r) => r.id)
  a.rigs = (a.rigs || []).filter((r) => r.layers.length)
  for (const f of a.frames) for (const key of empty) if (f.rigAngles) delete f.rigAngles[key]
})
edit(
  'layer.mask',
  'Attach a selection as a layer mask, or clear the mask.',
  { ...layerKey, clear: z.boolean().default(false) },
  { clear: true },
  (_, o, a, l) => {
    check(o.clear || a.selection, 'Create a selection first')
    l.mask = o.clear ? undefined : a.selection
  },
)
edit(
  'selection.create_mask',
  'Select a rectangle, ellipse, alpha silhouette, connected region, or invert or clear the selection. A rectangle or ellipse can also add to or subtract from an existing mask.',
  {
    mode: z.enum(['rectangle', 'ellipse', 'alpha', 'wand', 'invert', 'clear']),
    combine: z.enum(['replace', 'add', 'subtract']).default('replace'),
    x: coord.default(0),
    y: coord.default(0),
    width: size.default(8),
    height: size.default(8),
  },
  { mode: 'rectangle' },
  ({ store }, o, a) => {
    const geometric = o.mode === 'rectangle' || o.mode === 'ellipse'
    if (o.combine !== 'replace') {
      check(geometric, 'Only a rectangle or ellipse can be added to or subtracted from a selection')
      check(a.selection, 'Create a selection first')
    }
    if (o.mode === 'clear') {
      delete a.selection
      return
    }
    let b = bitmap(a.width, a.height)
    const old = a.selection && (o.combine !== 'replace' || o.mode === 'invert') ? store.pixels(a, a.selection) : null
    const src = o.mode === 'alpha' || o.mode === 'wand' ? store.render(a) : null
    if (o.mode === 'wand') {
      check(inside(src, o.x, o.y), 'Outside image')
      flood(src, o.x, o.y, (x, y) => set(b, x, y, [255, 255, 255, 255]))
    } else {
      b = map(b, (_, x, y) => {
        const u = (x - o.x + 0.5) / o.width,
          v = (y - o.y + 0.5) / o.height
        const hit =
          o.mode === 'alpha'
            ? get(src, x, y)[3]
            : o.mode === 'invert'
              ? !old || !get(old, x, y)[3]
              : o.mode === 'ellipse'
                ? Math.hypot(u - 0.5, v - 0.5) <= 0.5
                : u >= 0 && v >= 0 && u < 1 && v < 1
        if (hit) return o.combine === 'subtract' ? null : [255, 255, 255, 255]
        if (o.combine !== 'replace') return get(old, x, y)
      })
    }
    a.selection = store.put(b)
  },
)
edit(
  'selection.trim_transparent',
  'Remove fully transparent composite pixels from the current selection for one frame. Keeps all visible pixels, including partial alpha; artwork is unchanged.',
  { frame: frameIndex.default(0) },
  { frame: 0 },
  ({ store }, { frame }, a) => {
    check(a.selection, 'Create a selection first')
    const mask = store.pixels(a, a.selection)
    const composite = store.render(a, frame, undefined, new Map())
    let removedPixels = 0, retainedPixels = 0
    for (let i = 3; i < mask.data.length; i += 4) {
      if (!mask.data[i]) continue
      if (composite.data[i]) retainedPixels++
      else {
        mask.data.writeUInt32BE(0, i - 3)
        removedPixels++
      }
    }
    check(removedPixels, 'No fully transparent pixels in this selection')
    a.selection = store.put(mask)
    return { frame, removedPixels, retainedPixels }
  },
)
edit(
  'selection.paint_mask',
  'Add or remove a connected one-pixel brush stroke from the canvas selection. Does not paint the sprite.',
  { mode: z.enum(['add','subtract']), points: z.array(point).min(1).max(8192) },
  { mode:'subtract', points:[[4,8],[7,8]] },
  ({ store },o,a)=>{
    check(a.selection,'Create a selection first')
    check(o.points.every(([x,y])=>x>=0&&x<a.width&&y>=0&&y<a.height),'Selection brush points must stay inside the canvas')
    const b=store.pixels(a,a.selection)
    const mark=o.mode==='add'?[255,255,255,255]:[0,0,0,0]
    const dot=(x,y)=>set(b,x,y,mark)
    dot(...o.points[0])
    for(let i=1;i<o.points.length;i++) line(...o.points[i-1],...o.points[i],dot)
    a.selection=store.put(b)
  },
)
export function paint({ store, p }, o, a, l) {
  let f =
    o.frame === undefined ? (a.frames[0].overrides[l.id]?.pixels ? a.frames[0] : null) : a.frames[o.frame]
  check(o.frame === undefined || f, 'No such frame')
  const part = framePlacements(a, f ?? a.frames[0], l)[0]
  const { over: off, x, y, bone } = part
  let b = store.pixels(a, off.pixels || l.pixels)
  const warp = part.mesh && layerMeshCoordinates(store.layerPixels(a, l, off), part)
  const guardedInk = o.inkMode === 'alpha-lock' || o.inkMode === 'shade-ramp'
  let guard
  if (guardedInk && a.protectedRegions?.length) {
    // Saved protection is defined in static canvas coordinates. Do not guess
    // how to project it onto a posed, attached or animated raster.
    check(a.frames.length === 1 && !a.skeleton && !a.rigs?.length && !a.directionSet &&
      !part.rig && !bone && !warp && !l.attachment && !l.vector &&
      Number.isInteger(x) && Number.isInteger(y),
      'Protected ink strokes require a static unposed raster with integer offsets')
    guard = protectedRasterMask(store,a)
  }
  const selection = a.selection && store.pixels(a, a.selection)
  const mask = selection && (bone
    ? map(bitmap(b.w, b.h), (_, u, v) => {
      const point = warp ? warp.toWorld(u, v) : skeletonPixel(...skeletonToWorld(bone, u + x, v + y), bone.mirrorX)
      return point ? get(selection, ...point) : [0, 0, 0, 0]
    })
    : region(selection, x, y, b.w, b.h))
  let style = p.style
  if (o.inkMode === 'shade-ramp' && style.locked) {
    check(o.shadeRamp?.every(value => style.palette.some(c => c.toLowerCase() === value.toLowerCase())),
      'Every shade-ramp color must belong to the locked project palette')
  }
  if (style.locked && o.kind !== 'eraser') {
    const match = nearest(style.palette)
    const source = color(o.color)
    o.color = hex(match(source) || [0, 0, 0])
    // Existing locked normal strokes retain legacy palette behavior.
    // Alpha-lock, however, explicitly uses source alpha as ink coverage.
    if (o.inkMode === 'alpha-lock' && source[3] !== 255) o.color += source[3].toString(16).padStart(2,'0')
  }
  const points = o.points.map(([u, v]) => {
    if (warp) {
      const point = warp.toLocal(u, v)
      check(point, 'This brush point is outside the posed mesh; choose a less folded frame or turn the mesh off while drawing')
      return point
    }
    if (!bone) return [u - x, v - y]
    const [px, py] = skeletonToLocal(bone, u, v)
    return skeletonPixel(px - x, py - y, bone.mirrorX)
  })
  const customAxis = o.mirrorX !== undefined || o.mirrorY !== undefined
  check(!customAxis || !bone, 'Custom mirror axes require an unposed layer')
  const original = (guard || (style.locked && o.kind !== 'eraser')) && store.pixels(a, off.pixels || l.pixels)
  stroke(b, { ...o, points, ...(o.mirrorX === undefined ? {} : { mirrorX: o.mirrorX - x }),
    ...(o.mirrorY === undefined ? {} : { mirrorY: o.mirrorY - y }), pixelPerfect: o.pixelPerfect && !bone && !l.mask }, mask)
  if (style.locked && o.kind !== 'eraser') {
    const match = nearest(style.palette)
    for (let j = 0; j < b.data.length; j += 4)
      if (b.data[j + 3] && b.data.readUInt32BE(j) !== original.data.readUInt32BE(j))
        b.data.set(match(b.data.subarray(j, j + 4)), j)
  }
  if (guard) {
    // Compare the final snapped RGBA bytes, not the requested brush area.
    // Crossing a protected transparent/non-ramp/endpoint pixel is harmless
    // if its bytes are unchanged. Reject the entire transaction on any real
    // protected write, including mirror/radial and offset canvas pixels.
    for (let j=0;j<b.data.length;j+=4) {
      if (b.data.readUInt32BE(j) === original.data.readUInt32BE(j)) continue
      const pos = j/4, u = pos%b.w+x, v = Math.floor(pos/b.w)+y
      check(!get(guard,u,v)[3], 'Ink stroke would change a saved protected region')
    }
  }
  let pixels = store.put(b)
  if (f) setCelPixels(a, f, l.id, pixels)
  else l.pixels = pixels
}
const brush = {
  ...layerKey,
  color: ink.default('#ffffff'),
  frame: frameIndex.optional(),
  size: int(1, 64).default(1),
  round: z.boolean().default(false),
  hardness: unit.default(1),
  spacing: int(1, 64).default(1),
  radial: int(1, 16).default(1),
  pattern: z.enum(['solid', 'dither', 'hatch', 'spray']).default('solid'),
  seed: int(0, 2147483647).default(1),
  opacity: unit.default(1),
  filled: z.boolean().default(false),
  mirror: z.enum(['none', 'x', 'y', 'both']).default('none'),
  mirrorX: z.number().min(-4096).max(4096).multipleOf(0.5).optional(),
  mirrorY: z.number().min(-4096).max(4096).multipleOf(0.5).optional(),
  pixelPerfect: z.boolean().default(false),
  inkMode: z.enum(['normal', 'alpha-lock', 'shade-ramp']).default('normal'),
  shadeRamp: z.array(rgb).min(2).max(16).optional(),
  shadeStep: z.union([z.literal(-1), z.literal(1)]).optional(),
}
const dots = z.array(point).min(1).max(8192)
edit(
  'draw.stroke',
  'Draw a path or primitive on a shared layer or a single frame. Coordinates use canvas pixels. Optional alpha-lock recolors existing pixels without changing alpha; shade-ramp shifts existing exact RGB colors one index per stroke in an ordered 2–16-color ramp, with hard solid full-opacity ink. Both new inks reject changes to saved protected canvas regions.',
  {
    ...brush,
    points: dots,
    kind: z
      .enum(['pencil', 'eraser', 'fill', 'line', 'rectangle', 'ellipse', 'gradient', 'polygon'])
      .default('pencil'),
    endColor: ink.optional(),
  },
  {
    points: [
      [4, 8],
      [10, 10],
    ],
  },
  paint,
)
for (let [name, kind] of [
  ['set_pixel', 'pencil'],
  ['draw_line', 'line'],
  ['fill_region', 'fill'],
  ['draw_polygon', 'polygon'],
]) {
  let poly = kind === 'polygon',
    single = !poly && kind !== 'line'
  edit(
    'draw.' + name,
    'Apply a ' + kind + ' stroke using canvas coordinates.',
    {
      ...brush,
      ...(poly ? { points: dots } : single ? { x: coord, y: coord } : { from: point, to: point }),
    },
    poly
      ? {
          points: [
            [8, 8],
            [16, 16],
            [8, 16],
          ],
        }
      : single
        ? { x: 10, y: 8 }
        : { from: [2, 5], to: [12, 10] },
    (c, o, a, l) =>
      paint(c, { ...o, kind, points: poly ? o.points : single ? [[o.x, o.y]] : [o.from, o.to] }, a, l),
  )
}
register(
  'canvas.read_region',
  'Read RGBA bytes, base64 encoded, from the composite or one layer.',
  { ...layer, ...rect, frame: frameIndex.default(0) },
  { assetId: 'oak', x: 0, y: 0, width: 8, height: 8 },
  ({ store, p }, o) => {
    let b = region(store.render(findAsset(p, o.assetId), o.frame, o.layerId), o.x, o.y, o.width, o.height)
    return { rgba: b.data.toString('base64'), width: b.w, height: b.h }
  },
  'read',
)
edit(
  'canvas.write_region',
  'Replace a rectangle in local layer coordinates with base64 RGBA bytes.',
  { ...layerKey, ...rect, rgba: z.string() },
  { x: 0, y: 0, width: 1, height: 1, rgba: '/wAA/w==' },
  ({ store }, o, a, l) => {
    let b = store.pixels(a, l.pixels),
      buf = Buffer.from(o.rgba, 'base64')
    check(
      buf.length === o.width * o.height * 4 &&
        inside(b, o.x, o.y) &&
        inside(b, o.x + o.width - 1, o.y + o.height - 1),
      'Invalid bytes or bounds',
    )
    for (let y = 0; y < o.height; y++)
      buf.copy(b.data, ((y + o.y) * b.w + o.x) * 4, y * o.width * 4, (y + 1) * o.width * 4)
    l.pixels = store.put(b)
  },
)
function transform(store, a, fn, layer) {
  for (let l of layer ? [layer] : a.layers) {
    editable(a, l)
    for (let target of [l, ...a.frames.map((f) => f.overrides[l.id])]) {
      if (target?.pixels) target.pixels = store.put(fn(store.pixels(a, target.pixels)))
    }
  }
}
edit(
  'transform.resize',
  'Resize all layers, masks and frames with nearest-neighbor sampling.',
  { width: size, height: size },
  { width: 96, height: 72 },
  ({ store }, o, a) => {
    check(!a.protectedRegions?.length||(o.width===a.width&&o.height===a.height), 'Remove protected regions before resizing the canvas')
    check(!a.materialMasks?.length||(o.width===a.width&&o.height===a.height), 'Remove named material masks before resizing the canvas')
    check(
      (!a.rigs?.length && !a.skeleton) || o.width * a.height === o.height * a.width,
      'Jointed assets require proportional resizing',
    )
    let scale = (b) => resize(b, o.width, o.height)
    transform(store, a, scale)
    const scalePoint = ([x, y]) => [
      Math.max(0, Math.min(o.width - 1, Math.round((x * o.width) / a.width))),
      Math.max(0, Math.min(o.height - 1, Math.round((y * o.height) / a.height))),
    ]
    for (let l of a.layers) {
      if (l.mask) l.mask = store.put(scale(store.pixels(a, l.mask)))
      if (l.attachment) {
        l.attachment = { ...l.attachment, socket: scalePoint(l.attachment.socket), grip: scalePoint(l.attachment.grip) }
      }
      for (let v of [l, ...a.frames.map((f) => f.overrides[l.id])])
        if (v) {
          if (v.x) v.x = Math.round((v.x * o.width) / a.width)
          if (v.y) v.y = Math.round((v.y * o.height) / a.height)
        }
    }
    if (a.selection) a.selection = store.put(scale(store.pixels(a, a.selection)))
    for (const rig of a.rigs || [])
      rig.pivot = [
        Math.round((rig.pivot[0] * o.width) / a.width),
        Math.round((rig.pivot[1] * o.height) / a.height),
      ]
    if (a.skeleton) {
      const factor = o.width / a.width
      const scalePair = ([x, y]) => [x * factor, y * factor]
      const scalePosition = ([x, y]) => [x * factor + (a.skeleton.mirrorX ? factor - 1 : 0), y * factor]
      for (const bone of a.skeleton.bones) bone.offset = (bone.parentId ? scalePair : scalePosition)(bone.offset)
      for (const binding of a.skeleton.bindings) binding.pivot = scalePosition(binding.pivot)
      for (const frame of a.frames) {
        for (const [key, target] of Object.entries(frame.ikTargets ?? {})) {
          frame.ikTargets[key] = Array.isArray(target) ? scalePosition(target) : { ...target, offset: scalePair(target.offset) }
        }
        for (const pose of Object.values(frame.bonePose ?? {})) {
          if (pose.x !== undefined) pose.x *= factor
          if (pose.y !== undefined) pose.y *= factor
        }
      }
    }
    scaleGameMetadata(a, o.width / a.width, o.height / a.height)
    a.width = o.width
    a.height = o.height
  },
)
edit(
  'transform.flip',
  'Reflect a single raster track.',
  { ...layerKey, axis: z.enum(['x', 'y']) },
  { axis: 'x' },
  ({ store }, o, a, l) => {
    let flip = (b) =>
      map(b, (_, x, y) => get(b, o.axis === 'x' ? b.w - 1 - x : x, o.axis === 'y' ? b.h - 1 - y : y))
    transform(store, a, flip, l)
    if (l.mask) l.mask = store.put(flip(store.pixels(a, l.mask)))
    mapAttachmentPoints(a, l, ([x, y]) =>
      o.axis === 'x' ? [a.width - 1 - x, y] : [x, a.height - 1 - y],
    )
  },
)
register(
  'palette.extract',
  'Extract distinct dominant colors and report visible color count.',
  { ...asset, count: int(1, 256).default(32) },
  { assetId: 'oak' },
  ({ p, store }, o) => palette(store.render(findAsset(p, o.assetId)), o.count),
  'read',
)
edit(
  'palette.replace_color',
  'Replace RGB across the asset while preserving alpha.',
  { from: rgb, to: rgb },
  { from: '#ffffff', to: '#ff0088' },
  ({ store }, o, a) => {
    transform(store, a, (b) =>
      map(b, (c) => (hex(c) === o.from.toLowerCase() ? [...color(o.to).slice(0, 3), c[3]] : c)),
    )
  },
)
edit(
  'palette.adjust',
  'Adjust hue, saturation, contrast, brightness and gamma across all layers.',
  {
    hue: z.number().min(-360).max(360).default(0),
    saturation: z.number().min(0).max(4).default(1),
    brightness: int(-255, 255).default(0),
    contrast: z.number().min(0).max(4).default(1),
    gamma: z.number().min(0.1).max(4).default(1),
  },
  { hue: 25 },
  ({ store }, o, a) => transform(store, a, (b) => map(b, (c) => adjust(c, o))),
)
edit(
  'style.normalize',
  'Quantize layer pixels to the active or supplied palette.',
  { palette: colors.optional() },
  {},
  ({ store, p }, o, a) => {
    let match = nearest(o.palette || p.style.palette)
    transform(store, a, (b) => map(b, match))
    a.styleVersion = p.style.version
  },
)
edit(
  'image.cleanup',
  'Remove low alpha pixels and optional isolated pixels.',
  { threshold: int(1, 255).default(64), orphans: z.boolean().default(false) },
  {},
  ({ store }, o, a) => {
    transform(store, a, (b) =>
      map(b, (c, x, y) => {
        if (c[3] < o.threshold) return
        if (
          o.orphans &&
          ![
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => get(b, x + dx, y + dy)[3])
        )
          return
        return c
      }),
    )
  },
)
