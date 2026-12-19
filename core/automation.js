import { z, register, tools, label, id, int, list } from './registry.js'
import { findAsset } from './store.js'
import { png, resize, check } from './raster.js'
import { kitEditFields, kitEditCommitFields, runKitEdit } from './kit-edit.js'

register(
  'system.search',
  'Search available operations by keyword, namespace and effect. Use system.describe for an exact schema.',
  {
    query: z.string().max(120).default(''),
    namespace: label.optional(),
    effect: z.enum(['write', 'control', 'external', 'read', 'preview', 'dispatch']).optional(),
    limit: int(1, 120).default(20),
    offset: int(0, 10000).default(0),
  },
  { query: 'tree' },
  (_, o) => {
    const words = o.query
      .toLowerCase()
      .split(/[\s._]+/)
      .filter(Boolean)
    const results = [...tools.values()]
      .filter(
        ({ effect, info: { name, description } }) =>
          (!o.effect || o.effect === effect) &&
          (!o.namespace || name.startsWith(o.namespace + '.')) &&
          words.every((w) => (name + ' ' + description).toLowerCase().includes(w)),
      )
      .map(({ effect, info: { name, description } }) => ({ name, description, effect }))
    // A match in the tool name outranks a keyword mentioned only in the description.
    const keywords = (name) => name.toLowerCase().split(/[._-]/)
    const rank = (name) => words.reduce((sum, term) => sum + (keywords(name).includes(term) ? 2 : name.toLowerCase().includes(term) ? 1 : 0), 0)
    if (words.length) results.sort((a, b) => rank(b.name) - rank(a.name))
    return {
      total: results.length,
      tools: results.slice(o.offset, o.offset + o.limit),
      next: o.offset + o.limit < results.length ? o.offset + o.limit : null,
    }
  },
  'read',
)
register(
  'system.describe',
  'Get one tool contract, constraints, example, effect, error handling and schema.',
  { tool: label },
  { tool: 'generator.create' },
  (_, o) => {
    const tool = tools.get(o.tool)
    check(tool, 'No such tool', 'NOT_FOUND')
    return {
      ...tool.info,
      effect: tool.effect,
      example: tool.info.inputSchema.examples[0],
      errors: {
        VALIDATION: 'Fix the fields in error.issues',
        NOT_FOUND: 'Read workspace.brief or system.search',
        CONFLICT: 'Re-read the version before retrying',
        APPROVED: 'Fork with asset.duplicate',
        LOCKED: 'Select an unlocked layer',
        INVALID_ARGUMENT: 'Check bounds, inputs and required dependencies',
      },
    }
  },
  'read',
)
register(
  'workspace.brief',
  'Get project context, available art direction and paginated asset IDs without full layer and frame payloads.',
  {
    query: z.string().max(120).default(''),
    limit: int(1, 100).default(20),
    offset: int(0, 100000).default(0),
  },
  {},
  ({ p, row }, o) => {
    const {
      name,
      primary,
      renderer,
      perspective,
      atmosphere,
      lighting,
      locked,
      palette,
      pixelScale,
      tileSize,
      masters,
      references,
      constraints,
      forbidden,
    } = p.style
    const matches = Object.values(p.assets).filter((a) =>
      [a.name, a.category, ...a.tags].join(' ').toLowerCase().includes(o.query.toLowerCase()),
    )
    return {
      name: p.name,
      head: row.head,
      total: matches.length,
      style: {
        name,
        primary,
        renderer,
        perspective,
        atmosphere,
        lighting,
        locked,
        pixelScale,
        tileSize,
        masters,
        references,
        constraints,
        forbidden,
        paletteSize: palette.length,
      },
      assets: matches
        .slice(o.offset, o.offset + o.limit)
        .map((a) => ({
          id: a.id,
          name: a.name,
          category: a.category,
          status: a.status,
          width: a.width,
          height: a.height,
          frames: a.frames.length,
          version: a.version,
        })),
      next: o.offset + o.limit < matches.length ? o.offset + o.limit : null,
    }
  },
  'read',
)

const steps = z
  .array(
    z.strictObject({
      tool: label,
      args: z.record(z.string(), z.unknown()),
      as: z
        .string()
        .regex(/^[a-z]\w{0,30}$/)
        .optional(),
    }),
  )
  .min(1)
  .max(100)
const example = {
  steps: [
    { tool: 'generator.create', args: { kind: 'pine', style: 'cartoon', seed: 15 }, as: 'tree' },
    { tool: 'layer.create', args: { assetId: '$tree.assetId', name: 'Stars' }, as: 'stars' },
    {
      tool: 'draw.stroke',
      args: {
        assetId: '$tree.assetId',
        layerId: '$stars.layerId',
        points: [
          [16, 20],
          [16, 24],
        ],
        color: '#ffd565',
      },
    },
  ],
}
function resolve(input, bindings) {
  if (Array.isArray(input)) return input.map((v) => resolve(v, bindings))
  if (input && typeof input === 'object')
    return Object.fromEntries(Object.entries(input).map(([k, v]) => [k, resolve(v, bindings)]))
  if (typeof input !== 'string') return input
  const match = /^\$([a-z]\w*)(?:\.(assetId|layerId))?$/.exec(input)
  if (!match) return input
  const value = bindings.get(match[1])?.[match[2] || 'assetId']
  check(value, 'Missing step output ' + input, 'MISSING_BINDING')
  return value
}
function batch(ctx, o, preview) {
  const bindings = new Map(),
    events = []
  let last
  for (let [index, step] of o.steps.entries()) {
    try {
      const entry = tools.get(step.tool)
      check(
        entry?.effect === 'write' && !['workflow.batch', 'workflow.kit_edit_commit'].includes(step.tool),
        'Only direct local edits are supported',
      )
      if (step.as) check(step.as !== 'last' && !bindings.has(step.as), 'Step aliases must be unique')
      check(
        !('projectId' in step.args || 'expectedVersion' in step.args),
        'Set project and version on the workflow',
      )
      const args = entry.schema.parse({ ...resolve(step.args, bindings), projectId: ctx.p.id })
      const r = entry.run(ctx, args)
      last = r.assetId || last
      const event = {
        tool: step.tool,
        as: step.as,
        assetId: r.assetId,
        layerId: r.layerId,
        changedLayers: r.changedLayers,
      }
      if (step.as) bindings.set(step.as, event)
      bindings.set('last', { ...event, assetId: last })
      events.push(event)
    } catch (e) {
      e.step = index
      throw e
    }
  }
  const data = { steps: events, assetId: last, committed: !preview }
  if (preview || o.review) {
    check(last, 'End the workflow with a visible asset')
    const a = findAsset(ctx.p, last)
    const b = ctx.store.render(a)
    const factor = Math.min(1, 512 / Math.max(b.w, b.h))
    const image = resize(b, Math.max(1, Math.round(b.w * factor)), Math.max(1, Math.round(b.h * factor)))
    Object.assign(data, tools.get('quality.validate_asset').run(ctx, { assetId: last }), {
      mimeType: 'image/png',
      data: png(image).toString('base64'),
      fileName: 'review.png',
    })
    if (!preview) data.preview = `spriteforge://${ctx.p.id}/${a.id}`
    else data.ephemeralIds = true
  }
  return data
}
register(
  'workflow.batch',
  'Execute local mutations atomically. Bind an output with as and reuse $name.assetId, $name.layerId, or $last. Enable review to include a preview and QA.',
  { steps: steps.optional(), review: z.boolean().default(false), kitEdit: z.strictObject(kitEditCommitFields).optional() },
  example,
  (c, o) => {
    check(Boolean(o.steps) !== Boolean(o.kitEdit), 'Supply either steps or kitEdit')
    check(!o.kitEdit || o.expectedVersion !== undefined, 'Kit commit requires expectedVersion')
    return o.kitEdit ? runKitEdit(c, o.kitEdit, true) : batch(c, o, false)
  },
)
register(
  'workflow.preview',
  'Dry run a batch in a rolled-back transaction. Returns preview and QA. All generated IDs are temporary. Reuse the same steps and expectedVersion with workflow.batch to commit.',
  { steps: steps.optional(), kitEdit: z.strictObject(kitEditFields).optional() },
  example,
  (c, o) => {
    check(Boolean(o.steps) !== Boolean(o.kitEdit), 'Supply either steps or kitEdit')
    return o.kitEdit ? runKitEdit(c, o.kitEdit, false) : batch(c, o, true)
  },
  'preview',
)
register(
  'system.invoke',
  'Dispatch a tool by exact name with validated arguments. Same permissions and effects as calling that tool. Use system.describe first.',
  { tool: label, args: z.record(z.string(), z.unknown()).default({}) },
  { tool: 'style.get' },
  () => {
    throw Error('Dispatch is handled by Engine.execute')
  },
  'dispatch',
)
