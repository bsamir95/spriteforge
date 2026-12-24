import { inflateRawSync } from 'node:zlib'
import { validateVectorSvg, MAX_VECTOR_BYTES } from './safe-vector-svg.js'
import {
  register,
  tools,
  z,
  int,
  label,
  id,
  point,
  coord,
  rgb,
  ink,
  unit,
  asset,
  result,
  frameIndex,
  update,
} from './registry.js'
import { bitmap, blit, resize, png, check, bounds } from './raster.js'
import { findAsset, findLayer, editable, digest } from './store.js'
import { framePlacements } from './layer-placement.js'
import { renderArt, svgRaster, documentSVG, styles, subjects } from './illustration.js'
import { zip, pack, jsonFile } from './pack.js'
import { isNativeMaterial } from './native-material.js'
import { snapshotRenderProfile } from './asset-contract.js'
import { generatorCatalog, generatorGroupPixels, illustrationDefaults } from './generator-catalog.js'
import { itemKitCamera, itemKitCameras, itemKitPerspective } from './item-kit.js'

const kind = z.enum(Object.keys(subjects)),
  renderer = z.enum(Object.keys(styles))
const dimension = int(16, 1024)
const cameraShape=z.union(Object.values(itemKitCameras).map(({yaw,pitch,projection})=>
  z.strictObject({yaw:z.literal(yaw),pitch:z.literal(pitch),projection:z.literal(projection)})))
const settings = {
  kind,
  projection: z.literal('item-kit').optional(),
  camera: cameraShape.optional(),
  framing: z.enum(['original', 'full']).optional(),
  revision: int(1, 2).default(2),
  style: renderer.optional(),
  seed: int(0, 2147483647).default(42),
  width: dimension.default(illustrationDefaults.width),
  height: dimension.default(illustrationDefaults.height),
  season: z.enum(['spring', 'summer', 'autumn', 'winter']).default('summer'),
  mood: z.enum(['day', 'dusk', 'frost']).default('day'),
  light: z.enum(['left', 'right']).optional(),
  accent: rgb.optional(),
  shadow: z.boolean().default(true),
  resolution: int(16, 512).default(illustrationDefaults.resolution),
  detail: z.number().min(0).max(2).default(1),
  density: z.number().min(0.1).max(2).default(1),
  trunk: z.number().min(0.36).max(0.54).default(0.46),
  wind: z.number().min(-1).max(1).default(0),
  thickness: z.number().min(0.65).max(1.45).default(1),
  name: label.optional(),
  description: z.string().max(300).optional(),
}
export const recipe = z.strictObject(settings)
const requestSettings={...settings,width:dimension.optional(),height:dimension.optional(),resolution:int(16,512).optional(),
  geometrySource:z.literal('project').optional()}
const requestRecipe=z.strictObject(requestSettings)
const example = { kind: 'oak', style: 'cartoon', seed: 221 }
const sample = (data, name = 'preview.png') => ({
  mimeType: 'image/png',
  fileName: name,
  data: png(data).toString('base64'),
})
function options(input, profile) {
  const { projectId, expectedVersion, geometrySource, ...raw } = input
  if (raw.framing === 'original') delete raw.framing
  if(geometrySource!==undefined){
    check(geometrySource==='project'&&raw.projection==='item-kit','Project camera and pixel scale are available only for Item Kit')
    check([raw.camera,raw.width,raw.height,raw.resolution].every(v=>v===undefined),
      'Omit camera, width, height and resolution when using project geometry')
    const name=typeof profile.perspective==='string'?profile.perspective.trim().toLowerCase():''
    const perspective=Object.keys(itemKitCameras).find(key=>key.toLowerCase()===name)
    check(perspective,'Item Kit project perspective must be Three-quarter or Front')
    check([1,2].includes(profile.pixelScale),'Item Kit project pixel scale must be 1 or 2')
    Object.assign(raw,{camera:itemKitCameras[perspective],width:32*profile.pixelScale,height:32*profile.pixelScale,resolution:32})
  }
  check(!raw.camera||raw.projection==='item-kit','Explicit camera is available only for Item Kit')
  return recipe.parse({ ...raw, style: raw.style || (geometrySource==='project'?'pixel':profile.renderer) || 'pixel' })
}
function geometryOf(config,source){
  if(config.projection!=='item-kit')return undefined
  const camera=config.camera??itemKitCamera
  return {source,perspective:itemKitPerspective(camera),camera,pixelScale:config.width/32,
    logicalResolution:32,width:config.width,height:config.height}
}
export function compose(input, profile = {}) {
  const config = options(input, profile)
  const geometry=geometryOf(config,input.geometrySource??'manual')
  const { image, svg, parts } = renderArt(config, profile)
  const [name, category] = subjects[config.kind]
  const box = bounds(image)
  check(box, 'Output is empty')
  const validation = {
    status: 'Passed',
    visual: 'Human Review Required',
    bounds: box,
    sha256: digest(image.data),
    warnings: [],
  }
  if (box.x === 0 || box.y === 0 || box.x + box.w === image.w || box.y + box.h === image.h) {
    validation.status = 'Warning'
    validation.warnings.push('Check edge clearance')
  }
  return { config, image, svg, parts, ...(geometry?{geometry}:{}), name: config.name || name, category, validation }
}
export function saveArt(c, art, extra = {}) {
  const { config, parts, category, name, svg } = art
  const a = c.store.add(c.p, name, category, parts, {
    generator: config,
    description: config.description ?? '',
    renderProfile: snapshotRenderProfile(c.p.style),
    generatedPixelHash: art.validation.sha256,
    ...(config.projection === 'item-kit' ? { pivot: [.5, 25 / 32], perspective: itemKitPerspective(config.camera),
      ...(config.camera?{pixelScale:config.width/32}:{}),
    } : {}),
    source: 'Procedural',
    seed: config.seed,
    renderer: config.style,
    artVersion: config.revision,
    tags: [config.kind, config.style, config.season],
    ...extra,
  })
  a.status = 'Generated'
  for(let i=0;i<parts.length;i++)if(isNativeMaterial(parts[i].material)){
    const layer=a.layers[i]
    layer.nativeMaterial={kind:parts[i].material,sourcePixels:layer.pixels}
  }
  if (svg)
    for (let i = 0; i < parts.length; i++) {
      let l = a.layers[i]
      l.vector = { blob: c.store.put({ data: Buffer.from(parts[i].vector) }), original: l.pixels }
    }
  const { validation } = tools.get('quality.validate_asset').run(c, { assetId: a.id })
  return { ...result(a), validation: { ...validation, sha256: art.validation.sha256 } }
}
export function createArt(c, config, extra) {
  return saveArt(c, compose(config, c.p.style), extra)
}
register(
  'generator.catalog',
  'List Generator Lab recipes, source families, and actual tool parameters. Does not call external providers.',
  {},
  {},
  ({ p }) => generatorCatalog(p.style),
  'read',
)
register(
  'generator.preview',
  'Render a seeded transparent PNG in memory. No project changes. Pass the same recipe to generator.create.',
  requestSettings,
  example,
  (c, o) => {
    const art = compose(o, c.p.style)
    return {
      ...sample(art.image),
      ...(c.actor === 'ui' && art.svg ? { vectorPreview: Buffer.from(art.svg).toString('base64') } : {}),
      recipe: art.config,
      ...(art.geometry?{geometry:art.geometry}:{}),
      layers: art.parts.map((p) => p.name),
      validation: art.validation,
      ...(art.config.projection==='item-kit'?{materialLayers:art.parts.map(({name,material})=>({name,material}))}:{}),
      vector: !!art.svg,
    }
  },
  'read',
)
register(
  'generator.create',
  'Create an editable draft from a local recipe, validate its pixels and return a preview reference. See generator.catalog.',
  requestSettings,
  example,
  createWithoutExtras,
)
function createWithoutExtras(c, o) {
  return createArt(c, o)
}
register(
  'generator.remix',
  'Regenerate an editable design in a new style or change its parameters, preserving the source and all manual edits on the original.',
  {
    ...asset,
    patch: z.strictObject(
      Object.fromEntries(
        Object.entries(requestSettings).map(([k, v]) => [
          k,
          (v instanceof z.ZodDefault ? v.unwrap() : v).optional(),
        ]),
      ),
    ),
  },
  { assetId: 'oak', patch: { style: 'ink' } },
  (c, o) => {
    const source = findAsset(c.p, o.assetId)
    const spec = source.artVersion
      ? { revision: source.artVersion, ...source.generator }
      : Object.hasOwn(subjects, source.id)
        ? { kind: source.id }
        : {}
    const kind = o.patch.kind || spec.kind
    check(kind, 'Supply patch.kind for assets without a procedural recipe')
    const patch = Object.fromEntries(Object.entries(o.patch).filter(([k]) => Object.hasOwn(o.patch, k)))
    if(patch.geometrySource==='project'){
      for(const field of ['camera','width','height','resolution'])
        if(!Object.hasOwn(patch,field))delete spec[field]
    }
    return createArt(c, { ...spec, ...patch, kind }, { references: [source.id] })
  },
)
const groupSettings = { items: z.array(requestRecipe).min(1).max(32) }
const groupExample = { items: [example, { kind: 'pine', style: 'cartoon', seed: 19 }] }
function group(c, o) {
  check(
    o.items.reduce((n, item) => {
      const r=options(item,c.p.style)
      return n+r.width*r.height
    }, 0) <= generatorGroupPixels,
    'Group exceeds 4 megapixels. Reduce dimensions or batch size.',
  )
  return o.items.map((item) => compose(item, c.p.style))
}
function contact(arts) {
  const n = arts.length,
    s = n > 12 ? 144 : 208,
    cols = Math.min(n, n <= 4 ? 4 : Math.ceil(Math.sqrt(n * 1.4)))
  const board = bitmap(cols * s, Math.ceil(n / cols) * s)
  arts.forEach(({ image }, i) => {
    const factor = (s - 12) / Math.max(image.w, image.h)
    const b = resize(
      image,
      Math.max(1, Math.round(image.w * factor)),
      Math.max(1, Math.round(image.h * factor)),
    )
    blit(
      board,
      b,
      (i % cols) * s + Math.floor((s - b.w) / 2),
      Math.floor(i / cols) * s + Math.floor((s - b.h) / 2),
    )
  })
  return board
}
function summarize(a) {
  return { name: a.name, category: a.category, recipe: a.config, ...(a.geometry?{geometry:a.geometry}:{}), validation: a.validation, vector: !!a.svg }
}
register(
  'generator.compare',
  'Preview up to 32 variations side by side as a single PNG without saving.',
  groupSettings,
  groupExample,
  (c, o) => {
    const arts = group(c, o)
    return { ...sample(contact(arts)), items: arts.map(summarize) }
  },
  'read',
)
register(
  'generator.variants',
  'Create several recipes as editable drafts in one transaction with QA and a PNG contact sheet.',
  groupSettings,
  groupExample,
  (c, o) => {
    const arts = group(c, o)
    const assets = arts.map((a) => {
      const { assetId, preview, validation } = saveArt(c, a)
      return { assetId, preview, validation }
    })
    return { assets, assetId: assets[0].assetId, contactSheet: sample(contact(arts)).data }
  },
)
export function buildPack(arts) {
  const files = {},
    manifest = { version: 1, items: [] }
  let entries = arts.map((a, i) => {
    const key = `${String(i + 1).padStart(2, '0')}-${a.config.kind}-${a.config.style}`
    files[key + '.png'] = png(a.image)
    if (a.svg) files[key + '.svg'] = Buffer.from(a.svg)
    const pivot = a.config.camera && a.config.projection==='item-kit' ? [.5, 25/32] : [0.5, 0.5],
      anchor = [0.5, 1]
    manifest.items.push({ ...summarize(a), id: key, pivot, anchor })
    return {
      asset: { id: key, name: a.name, pivot, anchor, frames: [{ duration: 100, tag: 'Still' }] },
      frame: 0,
      image: a.image,
    }
  })
  const atlas = pack(entries, { padding: 1, extrude: 1, trim: true, atlas: true })
  files['atlas.png'] = png(atlas.image)
  files['atlas.json'] = jsonFile(atlas.metadata)
  files['manifest.json'] = jsonFile(manifest)
  files['preview.png'] = png(contact(arts))
  return { files, manifest }
}
register(
  'generator.pack',
  'Render local recipes directly into a ZIP of PNGs, eligible SVGs, atlas, metadata and contact sheet. Does not change any project.',
  groupSettings,
  groupExample,
  (c, o) => {
    const { files, manifest } = buildPack(group(c, o))
    return {
      mimeType: 'application/zip',
      fileName: 'spriteforge-pack.zip',
      data: zip(files).toString('base64'),
      metadata: manifest,
      contactSheet: files['preview.png'].toString('base64'),
    }
  },
  'read',
)

// Accept path commands only. User-supplied SVG attributes, URLs and scripts cannot enter the document.
const pathShape = z.strictObject({
  d: z
    .string()
    .max(8192)
    .regex(/^[Mm][MmZzLlHhVvCcSsQqTtAa0-9eE., +\-]*$/),
  fill: z.union([ink, z.literal('none')]).default('none'),
  stroke: z.union([ink, z.literal('none')]).default('#201c34'),
  width: z.number().min(0).max(128).default(1),
  opacity: unit.default(1),
})
register(
  'vector.draw',
  'Add a vector path layer or replace the paths on an existing vector layer. Coordinates are canvas pixels. Supports cubic and quadratic curves.',
  {
    ...asset,
    layerId: id.optional(),
    name: label.default('Paths'),
    paths: z.array(pathShape).min(1).max(128),
  },
  { assetId: 'cottage', paths: [{ d: 'M10 12 Q25 2 34 16', stroke: '#ffc542', width: 2 }] },
  ({ p, store }, o) => {
    let a = findAsset(p, o.assetId),
      l = o.layerId ? findLayer(a, o.layerId) : null
    editable(a, l)
    check(!l || l.vector, 'Choose a vector layer or omit layerId to create one')
    const body = o.paths
      .map(
        (v) =>
          `<path d="${v.d}" fill="${v.fill}" stroke="${v.stroke}" stroke-width="${v.width}" opacity="${v.opacity}"/>`,
      )
      .join('')
    const svg = documentSVG(a.width, a.height, body, `0 0 ${a.width} ${a.height}`)
    const image = svgRaster(svg)
    check(bounds(image), 'No visible path. Check fill, stroke and coordinates.')
    if (!l) {
      l = store.layer(o.name, image)
      a.layers.push(l)
    } else l.pixels = store.put(image)
    l.vector = { blob: store.put({ data: Buffer.from(svg) }), original: l.pixels, paths: o.paths }
    return { ...update(a, [l.id]), layerId: l.id }
  },
)
const xml = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
register(
  'export.svg',
  'Export vector layers as grouped SVG paths. Edited raster tracks, masks and painterly styles are embedded as PNG with a layer report.',
  {
    ...asset,
    frame: frameIndex.default(0),
  },
  { assetId: 'oak' },
  ({ store, p }, o) => {
    const a = findAsset(p, o.assetId),
      frame = a.frames[o.frame]
    check(frame, 'No such frame')
    const layers = [],
      width = a.width,
      height = a.height
    check(Number.isInteger(width)&&width>=1&&width<=2048&&Number.isInteger(height)&&height>=1&&height<=2048,'Invalid SVG canvas dimensions')
    const raster = (b) =>
      `<image width="${width}" height="${height}" href="data:image/png;base64,${png(b).toString('base64')}"/>`
    let content = ''
    if (a.skeleton || a.rigs?.length || a.layers.some((l) => l.visible && l.blend !== 'normal')) {
      content = raster(store.render(a, o.frame))
      layers.push({ name: 'Composite', type: 'png' })
    } else
      for (const { layer: l, over, x, y } of framePlacements(a, frame)) {
        if (!l.visible) continue
        const vector = l.vector && !l.mask && (over.pixels || l.pixels) === l.vector.original
        const op = l.opacity * (over.opacity ?? 1)
        check(/^[A-Za-z0-9_-]{1,64}$/.test(l.id)&&Number.isFinite(op)&&op>=0&&op<=1,'Invalid SVG layer metadata')
        let body
        if (vector) {
          check(Number.isFinite(x) && Number.isFinite(y),
            'Invalid vector layer placement')
          const row = store.db.prepare('SELECT data FROM blobs WHERE id=?').get(l.vector.blob)
          check(row,'Missing vector SVG blob')
          const data=inflateRawSync(row.data,{maxOutputLength:MAX_VECTOR_BYTES})
          check(digest(data)===l.vector.blob,'Invalid vector SVG blob')
          body = validateVectorSvg(data,{prefix:'l'+l.id+'-'})
          body = `<g transform="translate(${x} ${y})">${body}</g>`
        } else body = raster(store.render(a, o.frame, l.id))
        content += `<g id="layer-${l.id}" opacity="${op}"><title>${xml(l.name)}</title>${body}</g>`
        layers.push({ name: l.name, type: vector ? 'vector' : 'png' })
      }
    const svg = documentSVG(width, height, content, `0 0 ${width} ${height}`)
    return {
      data: Buffer.from(svg).toString('base64'),
      mimeType: 'image/svg+xml',
      fileName: a.id + '.svg',
      metadata: { layers },
    }
  },
  'read',
)
