import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { register, result, z, id, label, int, size, tools } from './registry.js'
import { findAsset, uid, now } from './store.js'
import { metadataText,metadataLimits,projectMetadataUsage } from './metadata-budget.js'
import { readProviderBody, readProviderJson } from './provider-response.js'
import { get, check, decode, png, region, resize, bounds, nearest, map, bitmap, blit } from './raster.js'

// Only trusted startup configuration chooses endpoints, credentials and workflows.
const providers = new Map()
// Preserve the existing strict <26,000,000-byte decoded image import limit.
// A base64 response also contains its JSON envelope and optional usage fields.
const imageResponseLimit = 25_999_999
const encodedImageLimit = 4 * Math.ceil(imageResponseLimit / 3)
const imageJsonLimit = encodedImageLimit + 256 * 1024
export function registerProvider(config) {
  check(!providers.has(config.id), 'Provider already registered')
  providers.set(config.id, config)
}
export function capabilities() {
  return [...providers.values()].map(({ id, name, model, enabled, modes, price }) => ({
    id,
    name,
    model,
    enabled,
    modes,
    price,
  }))
}
async function request(url, options = {}) {
  let res = await fetch(url, { ...options, redirect: 'error' })
  check(res.ok, 'Provider rejected the request (' + res.status + ')', 'PROVIDER_ERROR')
  return res
}
export function imagesApi(id, name, endpoint, model, key, enabled) {
  return {
    id,
    name,
    model,
    enabled: !!enabled,
    modes: ['generate', 'reference', 'mask'],
    async run({ prompt, signal, source, mask }) {
      let body = { prompt, model, n: 1, size: '1024x1024', output_format: 'png' }
      const url = (b) => 'data:image/png;base64,' + png(b).toString('base64')
      if (source) body.images = [{ image_url: url(source) }]
      if (mask) body.mask = { image_url: url(mask) }
      const res = await request(endpoint + (source ? '/images/edits' : '/images/generations'), {
        method: 'POST',
        body: JSON.stringify(body),
        signal,
        headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
      })
      const out = await readProviderJson(res, imageJsonLimit)
      const encoded = out?.data?.[0]?.b64_json
      check(typeof encoded === 'string' && encoded.length > 0, 'Expected base64 PNG from Images API')
      check(encoded.length <= encodedImageLimit, 'Image exceeds import limit', 'PROVIDER_ERROR')
      return { bytes: Buffer.from(encoded, 'base64'), usage: out.usage }
    },
  }
}
const env = process.env
registerProvider(
  imagesApi(
    'openai',
    'OpenAI',
    'https://api.openai.com/v1',
    env.SPRITEFORGE_OPENAI_MODEL,
    env.OPENAI_API_KEY,
    env.SPRITEFORGE_OPENAI_MODEL && env.OPENAI_API_KEY,
  ),
)
registerProvider(
  imagesApi(
    'images',
    'Images API',
    env.SPRITEFORGE_IMAGE_URL,
    env.SPRITEFORGE_IMAGE_MODEL,
    env.SPRITEFORGE_IMAGE_KEY,
    env.SPRITEFORGE_IMAGE_URL && env.SPRITEFORGE_IMAGE_MODEL,
  ),
)
registerProvider({
  id: 'comfyui',
  name: 'ComfyUI',
  model: env.SPRITEFORGE_COMFY_MODEL,
  enabled: !!(env.SPRITEFORGE_COMFY_WORKFLOW && env.SPRITEFORGE_COMFY_MODEL),
  modes: ['generate'],
  async run({ prompt, seed, signal }) {
    const root = env.SPRITEFORGE_COMFY_URL || 'http://127.0.0.1:8188'
    const input = readFileSync(env.SPRITEFORGE_COMFY_WORKFLOW, 'utf8')
    check(input.includes('__PROMPT__'), 'Add __PROMPT__ to your ComfyUI API workflow')
    const graph = JSON.parse(input, (_, v) => (v === '__PROMPT__' ? prompt : v === '__SEED__' ? seed : v))
    const json = async (path, opts) => readProviderJson(await request(root + path, { ...opts, signal }), imageJsonLimit)
    let job = await json('/prompt', {
      method: 'POST',
      body: JSON.stringify({ prompt: graph }),
      headers: { 'Content-Type': 'application/json' },
    })
    check(job.prompt_id, 'Missing ComfyUI prompt ID')
    for (;;) {
      await delay(800, null, { signal })
      const entry = (await json('/history/' + encodeURIComponent(job.prompt_id)))[job.prompt_id]
      if (!entry) continue
      check(entry.status?.status_str !== 'error', 'ComfyUI workflow failed', 'PROVIDER_ERROR')
      const img = Object.values(entry.outputs || {})
        .flatMap((item) => item.images || [])
        .find((img) => img.type === 'output')
      check(img, 'No saved image in workflow')
      let res = await request(root + '/view?' + new URLSearchParams(img), { signal })
      return { bytes: await readProviderBody(res, imageResponseLimit), jobId: job.prompt_id }
    }
  },
})
register(
  'provider.list',
  'Show configured image adapters, model choices and available modes. Does not send requests.',
  {},
  {},
  () => ({ providers: capabilities() }),
  'read',
)

const spec = {
  provider: id,
  model: label,
  prompt: z.string().trim().min(1).max(4000),
  name: label.default('Generated image'),
  confirm: z.literal(true),
  seed: int(0, 2147483647).default(1),
  sourceId: id.optional(),
  useSelection: z.boolean().default(false),
  removeBorder: z.boolean().default(false),
  normalize: z.boolean().default(false),
  width: size.optional(),
  height: size.optional(),
}
function processImage(src, o, style) {
  // Segment only edge-connected pixels close to the top-left matte.
  if (o.removeBorder) {
    const matte = get(src, 0, 0),
      queue = [],
      seen = new Uint8Array(src.w * src.h)
    function add(x, y) {
      let n = y * src.w + x
      if (x < 0 || y < 0 || x >= src.w || y >= src.h || seen[n]) return
      seen[n] = 1
      const c = get(src, x, y)
      if (c[3] && matte.some((v, i) => Math.abs(v - c[i]) > 16)) return
      queue.push(n)
    }
    for (let x = 0; x < src.w; x++) {
      add(x, 0)
      add(x, src.h - 1)
    }
    for (let y = 0; y < src.h; y++) {
      add(0, y)
      add(src.w - 1, y)
    }
    while (queue.length) {
      let n = queue.pop(),
        x = n % src.w,
        y = Math.floor(n / src.w)
      src.data.fill(0, n * 4, n * 4 + 4)
      add(x + 1, y)
      add(x - 1, y)
      add(x, y + 1)
      add(x, y - 1)
    }
  }
  const match = o.normalize || style.locked ? nearest(style.palette) : (c) => c
  src = map(src, (c) => (c[3] < 16 ? null : match(c)))
  const box = bounds(src)
  check(box, 'Empty image after segmentation')
  if (o.removeBorder) src = region(src, box.x, box.y, box.w, box.h)
  let w = o.width || src.w,
    h = o.height || src.h
  let scale = Math.min(w / src.w, h / src.h)
  let b = resize(src, Math.max(1, Math.round(src.w * scale)), Math.max(1, Math.round(src.h * scale)))
  return blit(bitmap(w, h), b, Math.floor((w - b.w) / 2), Math.floor((h - b.h) / 2))
}
register(
  'image.generate',
  'Explicitly send a prompt, style details and optional reference PNG to one configured image model. Can incur charges. Saves a new draft only.',
  spec,
  { provider: 'images', model: 'configured-model', prompt: 'A single red fox sprite', confirm: true },
  (ctx, o) => {
    check(ctx.prepared, 'Requires the asynchronous execute entry point')
    const { bytes, usage, jobId, fullPrompt } = ctx.prepared
    const image = processImage(decode(bytes, 2048), o, ctx.p.style)
    const a = ctx.store.add(ctx.p, o.name, 'Generated', [{ name: 'Generated', image }], {
      provider: o.provider,
      model: o.model,
      source: 'Image provider',
      generator: o,
      usage,
      jobId,
      description: o.prompt,
      provenance: fullPrompt,
      references: o.sourceId ? [o.sourceId] : [],
    })
    const validation = tools.get('quality.validate_asset').run(ctx, { assetId: a.id }).validation
    return { ...result(a), validation }
  },
  'external',
)
export async function prepare(engine, o) {
  const adapter = providers.get(o.provider)
  check(adapter?.enabled && adapter.model === o.model, 'Provider or model not configured', 'UNAVAILABLE')
  const { store } = engine,
    { row, p } = store.load(o.projectId)
  if (o.expectedVersion !== undefined)
    check(row.version === o.expectedVersion, 'Refresh project before generation', 'CONFLICT')
  const st = p.style
  const fullPrompt =
    o.prompt +
    '\nArt direction: ' +
    [
      st.primary,
      st.secondary,
      st.atmosphere,
      st.perspective,
      st.lighting,
      st.shading,
      ...st.constraints,
    ].join(', ') +
    (st.forbidden.length ? '\nAvoid: ' + st.forbidden.join(', ') : '') +
    (st.locked ? '\nPalette: ' + st.palette.join(', ') : '')
  // Known prompt metadata must fit before invoking a potentially paid adapter.
  // Final project metadata (including adapter result) is checked again on save.
  metadataText('description').parse(o.prompt)
  metadataText('provenance').parse(fullPrompt)
  const usage=projectMetadataUsage(p),knownBytes=Buffer.byteLength(JSON.stringify({description:o.prompt,provenance:fullPrompt,generator:o}))
  check(usage.metadataBytes+knownBytes<=metadataLimits.projectBytes&&usage.documentBytes+knownBytes<=metadataLimits.documentBytes,
    'Project metadata budget would be exceeded by generation','METADATA_LIMIT')
  let source, mask
  if (o.sourceId) {
    check(adapter.modes.includes('reference'), 'This adapter does not accept a source')
    const a = findAsset(p, o.sourceId)
    source = store.render(a)
    if (o.useSelection) {
      check(a.selection && adapter.modes.includes('mask'), 'Select a mask-supported source region')
      mask = map(store.pixels(a, a.selection), (c) => [255, 255, 255, 255 - c[3]])
    }
  } else check(!o.useSelection, 'A mask needs a reference asset')
  const input = { prompt: fullPrompt, seed: o.seed, source, mask, signal: AbortSignal.timeout(240000) }
  const data = await adapter.run(input)
  check(data.bytes.length <= imageResponseLimit, 'Image exceeds import limit')
  return { ...data, fullPrompt, version: row.version }
}
