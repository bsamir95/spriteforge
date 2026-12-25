import { register, result, z, asset, tools, int, label } from './registry.js'
import { findAsset, editable, describe } from './store.js'
import { expectedDescriptionKind } from './generate.js'

function run(ctx, tool, args) {
  let entry = tools.get(tool)
  return entry.run(ctx, entry.schema.parse({ ...args, projectId: ctx.p.id }))
}

register(
  'workflow.generate_asset_pack',
  'Generate a bounded set of local prompt-based drafts. Each runs deterministic QA. Optional item expectedKind assertions reject a mismatched route atomically. Export explicitly after visual review.',
  {
    items: z
      .array(z.strictObject({ name: label, prompt: z.string().min(1).max(500), category: label.optional(), expectedKind: expectedDescriptionKind }))
      .min(1)
      .max(24),
    seed: int(0, 2147483600).default(42),
    collection: label.default('Pack'),
  },
  {
    items: [
      { name: 'Amber oak', prompt: 'autumn tree' },
      { name: 'Spring pine', prompt: 'spring pine' },
    ],
  },
  (c, o) => {
    let assets = o.items.map(({ name, prompt, category,expectedKind }, i) => {
      const made = run(c, 'asset.create_from_description', { prompt, name, seed: o.seed + i,...(expectedKind===undefined?{}:{expectedKind}) })
      const a = findAsset(c.p, made.assetId)
      if (category) {
        if (!c.p.categories.includes(category)) c.p.categories.push(category)
        a.category = category
      }
      a.tags.push(o.collection)
      const { validation } = run(c, 'quality.validate_asset', { assetId: a.id })
      return { assetId: a.id, name, preview: made.preview, validation,...(made.route?{route:made.route}:{}) }
    })
    return { assets, collection: o.collection, assetId: assets[0].assetId }
  },
)
register(
  'workflow.correct',
  'Apply limited deterministic corrections on a draft. Stops at visual review or first non-repairable issue. Never approves or calls a model.',
  {
    ...asset,
    iterations: int(1, 5).default(2),
    removeOrphans: z.boolean().default(false),
    normalize: z.boolean().default(false),
  },
  { assetId: 'oak', normalize: true },
  (c, o) => {
    const a = findAsset(c.p, o.assetId)
    editable(a)
    const ref = { assetId: a.id },
      changes = []
    const scan = () => run(c, 'quality.validate_asset', ref).validation
    const before = scan()
    let validation = before
    for (let i = 0; i < o.iterations; i++) {
      let tool
      if (o.normalize && validation.outsidePalette && !changes.includes('style.normalize'))
        tool = 'style.normalize'
      else if (o.removeOrphans && validation.orphans && !changes.includes('image.cleanup'))
        tool = 'image.cleanup'
      else break
      run(c, tool, tool === 'image.cleanup' ? { ...ref, orphans: true } : ref)
      changes.push(tool)
      validation = scan()
      if (validation.errors.some((e) => e.startsWith('Empty frame')))
        throw Error('Cleanup would leave an empty frame. No changes applied.')
    }
    return {
      ...result(a, changes.length ? undefined : []),
      priorRevision: c.row.head,
      before,
      validation,
      changes,
      next: validation.errors.length
        ? 'Resolve remaining technical failures'
        : 'Inspect render.preview before human approval',
    }
  },
)
register(
  'history.compare',
  'Compare flattened frames to a named revision number. Returns changed pixel count, bounds and metadata.',
  {
    ...asset,
    head: int(1, 2147483647),
    frame: int(0, 239).default(0),
  },
  { assetId: 'oak', head: 1 },
  ({ p, store }, o) => {
    let a = findAsset(p, o.assetId),
      b = findAsset(store.load(p.id, o.head).p, o.assetId)
    let images = [a, b].map((v) => store.render(v, o.frame)),
      w = Math.max(a.width, b.width),
      h = Math.max(a.height, b.height)
    let x = w,
      y = h,
      right = -1,
      bottom = -1,
      count = 0
    const pixel = (image, u, v) =>
      u < image.w && v < image.h ? image.data.readUInt32BE((v * image.w + u) * 4) : null
    for (let v = 0; v < h; v++)
      for (let u = 0; u < w; u++)
        if (pixel(images[0], u, v) !== pixel(images[1], u, v)) {
          count++
          x = Math.min(x, u)
          y = Math.min(y, v)
          right = Math.max(right, u)
          bottom = Math.max(bottom, v)
        }
    return {
      current: describe(a),
      previous: describe(b),
      changedPixels: count,
      bounds: count ? [x, y, right - x + 1, bottom - y + 1] : null,
    }
  },
  'read',
)
