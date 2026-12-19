import { z, id, int, register, tools, update } from './registry.js'
import { bitmap, blit, check, png, decode, resize } from './raster.js'
import { digest, editable, findAsset } from './store.js'
import { describeAssetContract } from './asset-contract.js'
import { applyKitEditRecipe, kitEditRecipeSchema } from './kit-edit-operations.js'

export const kitEditFields = {
  assetIds: z.array(id).min(1).max(12).refine(ids => new Set(ids).size === ids.length, 'Choose distinct assets'),
  recipe: kitEditRecipeSchema,
  mode: z.enum(['copy', 'in-place']).default('copy'),
}
export const kitEditCommitFields = {
  ...kitEditFields,
  previewToken: z.string().regex(/^[a-f0-9]{64}$/),
}
const example = { assetIds: ['cottage'], recipe: { version: 1, operations: [{ type: 'mirror', axis: 'x' }] } }
const digestJson = value => digest(JSON.stringify(value))
const maxWork = 32_000_000
const maxOutputPixels = 2_000_000
const packGrid = grid => grid?.aligned && grid.origin.every(n => n === 0) ? grid.step : 1
function sheet(images) {
  // Bounded MCP image: each row shows before and after, independent of the full PNGs.
  const size = 96
  const display = bitmap(size * 2, size * images.length)
  images.forEach(([before, after], y) => [before, after].forEach((image, x) => {
    if (!image) return
    const factor = Math.min(3, size / Math.max(image.w, image.h))
    const scaled = resize(image, Math.max(1, Math.floor(image.w * factor)), Math.max(1, Math.floor(image.h * factor)))
    blit(display, scaled, x * size + Math.floor((size - scaled.w) / 2), y * size + Math.floor((size - scaled.h) / 2))
  }))
  return png(display).toString('base64')
}

function plain(a) {
  const l = a.layers[0]
  return a.layers.length === 1 && l.visible && !l.mask && !l.locked && l.opacity === 1 &&
    l.blend === 'normal' && !l.x && !l.y && !Object.keys(a.frames[0].overrides).length
}
function compatible(a, mode) {
  editable(a)
  check(a.status !== 'Archived', 'Restore an archived asset before editing')
  check(a.frames.length === 1 && !a.skeleton && !a.rigs?.length && !a.clips?.length &&
    !a.tileset && !a.gameSockets?.length && !a.frames[0].gameplay && !a.nineSlice &&
    !a.layers.some(l => l.attachment || l.mesh),
    'Kit Edit supports static sprites only; export a reusable raster to edit a flattened frame')
  check(mode !== 'in-place' || plain(a), 'In-place edit needs one unlocked plain raster layer; use Copy instead')
}
function chargeSize(asset, recipe) {
  let { width: w, height: h } = asset
  check(w <= 1024 && h <= 1024, 'Kit Edit canvas exceeds 1024 pixels per side')
  // Hidden layers are skipped by rendering. Masks cost an extra pass.
  const passes = asset.layers.reduce((n, l) => n + (l.visible ? (l.mask ? 2 : 1) : 0), 0)
  let work = w * h * (4 + passes)
  for (const op of recipe.operations) {
    if (op.type === 'resize') { w *= op.scale; h *= op.scale }
    if (op.type === 'margin') { w += 2 * op.pixels; h += 2 * op.pixels }
    check(w <= 1024 && h <= 1024, 'Kit Edit canvas exceeds 1024 pixels per side')
    work += w * h * (op.type === 'normalize' ? op.palette.length : op.type === 'outline' ? 4 : 1)
  }
  return { work, pixels: w * h }
}
function media(a, image, p, includeData) {
  const bytes = png(image)
  const contract = describeAssetContract(a, image, bytes, p.style, 0)
  const decoded = decode(bytes, 1024)
  check(decoded.w === image.w && decoded.h === image.h &&
    digest(decoded.data) === contract.sha256.rgba, 'Kit preview PNG verification failed')
  return { width: image.w, height: image.h, pngSha256: contract.sha256.png, metadata: contract,
    ...(includeData ? { data: bytes.toString('base64') } : {}) }
}
function editedMeta(a, transformed, recipe, before, mode) {
  const { image, pivot, collision, pixelGrid, anchor } = transformed
  const data = { width: image.w, height: image.h, pivot, ...(anchor ? { anchor } : {}),
    ...(collision ? { collision } : {}), kitPixelGrid: pixelGrid,
    kitEdit: { schemaVersion: 1, recipe, recipeSha256: digestJson(recipe),
      source: { assetId: a.id, pngSha256: before.pngSha256, version: a.version } } }
  if (mode === 'copy') {
    const keep = ['description', 'tags', 'styleId', 'styleVersion', 'pixelScale', 'tileSize', 'worldScale',
      'perspective', 'license', 'seed', 'renderer', 'artVersion', 'generator', 'renderProfile',
      'generatedPixelHash', 'importedContract']
    for (const key of keep) if (a[key] !== undefined) data[key] = structuredClone(a[key])
    data.name = a.name.slice(0, 85) + ' · Kit edit'
    data.source = 'Kit edit'
    data.provenance = 'SpriteForge Kit Edit v1'
    data.references = [a.id]
  }
  return data
}
export function runKitEdit(ctx, o, commit) {
  const { p, store } = ctx
  const recipe = o.recipe
  const pending = []
  const items = []
  const images = []
  let work = 0, outPixels = 0
  for (const assetId of o.assetIds) {
    let before = null, after = null, name = assetId
    try {
      const a = findAsset(p, assetId)
      name = a.name
      compatible(a, o.mode)
      const cost = chargeSize(a, recipe)
      work += cost.work; outPixels += cost.pixels
      check(work <= maxWork && outPixels <= maxOutputPixels, 'Kit pixel budget exceeded; split the selection')
      const original = store.render(a)
      before = media(a, original, p, !commit)
      const transformed = applyKitEditRecipe(original, recipe, {
        pivot: a.pivot, anchor: a.anchor, collision: a.collision,
        pixelGrid: packGrid(before.metadata.pixelGrid),
      })
      const { image } = transformed
      const patch = editedMeta(a, transformed, recipe, before, o.mode)
      const candidate = { ...a, ...patch, approved: false }
      after = media(candidate, image, p, !commit)
      const { validation } = tools.get('quality.validate_asset').run(
        { ...ctx, p: { ...p, assets: { ...p.assets, [a.id]: candidate } },
          store: { render: () => image } }, { assetId },
      )
      const { alpha, palette, pixelGrid, margin } = after.metadata
      const issues = [...validation.errors]
      if (!alpha.transparent || !alpha.opaque || alpha.partial) issues.push('Need nonempty binary alpha with transparent background')
      if (palette.truncated) issues.push('Palette exceeds 256 visible colors')
      if (!pixelGrid?.aligned) issues.push('Output does not align to its declared pixel grid')
      const warnings = [...validation.warnings]
      if (Object.values(margin).some(n => n === 0)) warnings.push('Asset touches a canvas edge')
      items.push({ assetId, name, before, after, qa: { pass: !issues.length, issues, warnings } })
      pending.push({ a, patch, image })
      if (!commit && ctx.actor === 'mcp') images[items.length - 1] = [original, image]
    } catch (e) {
      if (!e.code && !e.issues) throw e
      items.push({ assetId, name, before, after,
        qa: { pass: false, issues: [e.message], code: e.code || 'VALIDATION', warnings: [] } })
    }
  }
  const pass = items.every(i => i.qa.pass)
  const previewToken = pass ? digestJson([p.id, ctx.row.version, o.mode, recipe,
    items.map(i => [i.assetId, i.before.pngSha256, i.after.pngSha256])]) : null
  const data = { items, pass, previewToken, recipe, mode: o.mode, committed: commit }
  if (!commit) return images.length ? { ...data, contactSheet: sheet(images) } : data
  const failed = items.find(i => !i.qa.pass)
  check(!failed, failed ? failed.name + ': ' + failed.qa.issues.join('; ') : '', failed?.qa.code || 'KIT_QA_FAILED')
  check(previewToken === o.previewToken, 'Kit or recipe changed; refresh the preview', 'CONFLICT')
  const assetIds = pending.map(({ a, patch, image }, i) => {
    let target
    if (o.mode === 'copy') {
      const { name, ...meta } = patch
      target = store.add(p, name, a.category, [{ name: 'Kit edit raster', image }], meta)
    } else {
      Object.assign(a, patch)
      a.layers[0].pixels = store.put(image)
      delete a.selection
      update(a)
      target = a
    }
    items[i].outputAssetId = target.id
    return target.id
  })
  return { ...data, assetIds }
}
register('workflow.kit_edit_preview',
  'Preview one ordered local recipe across 1–12 static assets. Returns full before/after PNGs and QA without writing.',
  kitEditFields, example, (ctx, o) => runKitEdit(ctx, o, false), 'preview')
register('workflow.kit_edit_commit',
  'Apply a previously passing kit edit preview as one atomic, undoable revision. Copies preserve the source layers.',
  { ...kitEditCommitFields, expectedVersion: int(1, 2147483647) },
  { ...example, expectedVersion: 1, previewToken: '<from kit preview>' },
  (ctx, o) => runKitEdit(ctx, o, true))
