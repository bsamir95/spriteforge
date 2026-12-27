import { z, register, tools, label, id, int, list } from './registry.js'
import { digest, findAsset } from './store.js'
import { png, resize, check } from './raster.js'
import { searchIntent } from './search-intents.js'
import { kitEditFields, kitEditCommitFields, runKitEdit } from './kit-edit.js'
import { metadataRules } from './metadata-budget.js'

register(
  'system.search',
  'Search available operations by keyword, namespace and effect. Use system.describe for an exact schema.',
  {
    query: z.string().max(120).default(''),
    namespace: label.optional(),
    effect: z.enum(['write', 'control', 'external', 'external-read', 'read', 'preview', 'dispatch']).optional(),
    limit: int(1, 120).default(20),
    offset: int(0, 10000).default(0),
  },
  { query: 'tree' },
  (_, o) => {
    const words = o.query
      .toLowerCase()
      .split(/[\s._]+/)
      .filter(Boolean)
    const exact = o.query.trim().toLowerCase()
    const intent = tools.has(exact) ? undefined : searchIntent(o.query)
    const allowed = ({ effect, info: { name } }) =>
      (!o.effect || o.effect === effect) && (!o.namespace || name.startsWith(o.namespace + '.'))
    const results = (intent === undefined ? [...tools.values()] : intent.map(name => tools.get(name)).filter(Boolean))
      .filter(t => allowed(t) && (intent !== undefined || words.every(w => (t.info.name + ' ' + t.info.description).toLowerCase().includes(w))))
      .map(({ effect, info: { name, description } }) => ({ name, description, effect }))
    // Preserve original keyword order for all unknown phrases. A literal tool
    // ID always outranks the same substring appearing in another tool.
    const keywords = (name) => name.toLowerCase().split(/[._-]/)
    const rank = (name) => words.reduce((sum, term) => sum + (keywords(name).includes(term) ? 2 : name.toLowerCase().includes(term) ? 1 : 0), 0)
    if (intent === undefined && words.length) results.sort((a, b) =>
      Number(b.name === exact) - Number(a.name === exact) || rank(b.name) - rank(a.name))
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
const importantAliases = z.array(z.string().regex(/^[a-z]\w{0,30}$/)).min(1).max(32)
const reviewToken = z.string().regex(/^[a-f0-9]{64}$/)
function planToken(ctx, o) {
  const stable = (value) => Array.isArray(value) ? value.map(stable)
    : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(k => [k, stable(value[k])])) : value
  return digest(JSON.stringify(stable({
    v: 1, project: ctx.p.id, version: ctx.row.version, steps: o.steps,
    importantAliases: [...(o.importantAliases ?? [])].sort(),
  })))
}
function reviewedOutputs(ctx, o, touched, bindings, last) {
  const live = [...touched].filter(id => Object.hasOwn(ctx.p.assets, id))
  let selected = live
  if (o.importantAliases) {
    check(new Set(o.importantAliases).size === o.importantAliases.length, 'Important aliases must be unique')
    selected = [...new Set(o.importantAliases.flatMap(alias => {
      const output = bindings.get(alias)
      check(output?.ids.length && output.ids.every(id => Object.hasOwn(ctx.p.assets, id)),
        'Important alias has no surviving asset: ' + alias, 'MISSING_BINDING')
      return output.ids
    }))]
  }
  check(selected.length > 0 && selected.length <= 32, 'Review 1–32 surviving outputs or specify importantAliases')
  const scanIds = new Set(selected)
  check([...scanIds].reduce((n, id) => {
    const a = findAsset(ctx.p, id)
    return n + a.width * a.height * a.frames.length
  }, 0) <= 48000000, 'Workflow review exceeds 48 million frame pixels; select fewer outputs')
  const validator = tools.get('quality.validate_asset')
  const qa = new Map([...scanIds].map(id => [id, validator.run(ctx, { assetId: id }).validation]))
  const outputs = selected.map(id => {
    const a = findAsset(ctx.p, id)
    const v = qa.get(id)
    const aliases = [...bindings].filter(([name, output]) => name !== 'last' && output.ids.includes(id)).map(([name]) => name)
    return { assetId: id, name: a.name, ...(aliases.length ? { aliases } : {}),
      status: v.status, errors: v.errors.slice(0, 2), warnings: v.warnings.slice(0, 2),
      errorCount: v.errors.length, warningCount: v.warnings.length }
  })
  const errors = outputs.filter(output => output.errorCount).map(output => output.name + ': ' + output.errors[0])
  const warnings = outputs.filter(output => output.warningCount).map(output => output.name + ': ' + output.warnings[0])
  return {
    outputs, reviewScope: o.importantAliases ? 'important-aliases' : 'tracked-outputs',
    unreviewedOutputs: live.filter(id => !selected.includes(id)).length,
    validation: { ...qa.get(last), status: errors.length ? 'Failed' : warnings.length ? 'Warning' : 'Passed',
      visual: 'Human Review Required', errors, warnings },
  }
}
function batch(ctx, o, preview) {
  // Guard raw rule trees before recursive binding resolution/review hashing.
  for(const [index,step] of o.steps.entries())if(step.tool==='style.update'&&step.args.patch&&Object.hasOwn(step.args.patch,'rules')){
    try{metadataRules.parse(step.args.patch.rules)}catch(e){e.step=index;throw e}
  }
  const bindings = new Map(), touched = new Set(),
    events = []
  const reviewing = preview || o.review || !!o.reviewToken
  const token = reviewing ? planToken(ctx, o) : null
  const originalVersions = reviewing ? new Map(Object.values(ctx.p.assets).map(a => [a.id, a.version])) : null
  if (o.reviewToken) check(o.expectedVersion !== undefined && o.reviewToken === token,
    'Review does not match the current project version or workflow plan', 'CONFLICT')
  let last
  for (let [index, step] of o.steps.entries()) {
    try {
      const entry = tools.get(step.tool)
      check(
        entry?.effect === 'write' && !['workflow.batch', 'workflow.kit_edit_commit', 'workflow.variant_overlay_commit'].includes(step.tool),
        'Only direct local edits are supported',
      )
      if (step.as) check(step.as !== 'last' && !bindings.has(step.as), 'Step aliases must be unique')
      check(
        !('projectId' in step.args || 'expectedVersion' in step.args),
        'Set project and version on the workflow',
      )
      const args = entry.schema.parse({ ...resolve(step.args, bindings), projectId: ctx.p.id })
      const r = entry.run(ctx, args)
      const ids = reviewing ? [...new Set([r.assetId, r.atlasId, ...(Array.isArray(r.assetIds) ? r.assetIds : []),
        ...(Array.isArray(r.assets) ? r.assets.map(a => typeof a === 'string' ? a : a?.assetId ?? a?.id) : []),
        ...(!r.assetId && typeof args.assetId === 'string' ? [args.assetId] : []),
      ].filter(id => typeof id === 'string' && Object.hasOwn(ctx.p.assets, id)))] : []
      if (reviewing) ids.forEach(id => touched.add(id))
      last = r.assetId || ids.at(-1) || last
      const event = {
        tool: step.tool,
        as: step.as,
        assetId: r.assetId,
        layerId: r.layerId,
        changedLayers: r.changedLayers,
      }
      if (step.as) bindings.set(step.as, { ...event, ids })
      bindings.set('last', { ...event, assetId: last, ids })
      events.push(event)
    } catch (e) {
      e.step = index
      throw e
    }
  }
  if(preview)ctx.store.preflightMetadata(ctx.p,ctx.row)
  if (reviewing) {
    for (const { id, version } of Object.values(ctx.p.assets))
      if (!originalVersions.has(id) || originalVersions.get(id) !== version) touched.add(id)
    if (!Object.hasOwn(ctx.p.assets, last)) last = [...touched].reverse().find(id => Object.hasOwn(ctx.p.assets, id))
  }
  const data = { steps: events, assetId: last, committed: !preview }
  if (reviewing) {
    check(last, 'End the workflow with a visible asset')
    const review = reviewedOutputs(ctx, o, touched, bindings, last)
    if (o.reviewToken) check(review.validation.status !== 'Failed',
      'Reviewed workflow has failing outputs: ' + review.validation.errors.slice(0, 3).join('; '), 'WORKFLOW_QA_FAILED')
    const a = findAsset(ctx.p, last)
    const b = ctx.store.render(a)
    const factor = Math.min(1, 512 / Math.max(b.w, b.h))
    const image = resize(b, Math.max(1, Math.round(b.w * factor)), Math.max(1, Math.round(b.h * factor)))
    Object.assign(data, review, {
      mimeType: 'image/png',
      data: png(image).toString('base64'),
      fileName: 'review.png',
    })
    if (!preview) data.preview = `spriteforge://${ctx.p.id}/${a.id}`
    else {
      data.ephemeralIds = true
      if (review.validation.status !== 'Failed') data.reviewToken = token
    }
  }
  return data
}
register(
  'workflow.batch',
  'Execute local mutations atomically. Bind an output with as and reuse $name.assetId, $name.layerId, or $last. Enable review for QA, or use reviewToken and expectedVersion for a reviewed commit.',
  { steps: steps.optional(), review: z.boolean().default(false), importantAliases: importantAliases.optional(), reviewToken: reviewToken.optional(), kitEdit: z.strictObject(kitEditCommitFields).optional() },
  example,
  (c, o) => {
    check(Boolean(o.steps) !== Boolean(o.kitEdit), 'Supply either steps or kitEdit')
    check(!o.kitEdit || o.expectedVersion !== undefined, 'Kit commit requires expectedVersion')
    check(!o.kitEdit || !(o.importantAliases || o.reviewToken), 'Generic review fields do not apply to Kit Edit')
    check(!o.importantAliases || o.review || o.reviewToken, 'Important aliases require review or a review token')
    return o.kitEdit ? runKitEdit(c, o.kitEdit, true) : batch(c, o, false)
  },
)
register(
  'workflow.preview',
  'Dry run a batch in a rolled-back transaction. Returns preview and QA. All generated IDs are temporary. Returns per-output QA and a review token for a guarded workflow.batch commit.',
  { steps: steps.optional(), importantAliases: importantAliases.optional(), kitEdit: z.strictObject(kitEditFields).optional() },
  example,
  (c, o) => {
    check(Boolean(o.steps) !== Boolean(o.kitEdit), 'Supply either steps or kitEdit')
    check(!o.kitEdit || !o.importantAliases, 'Important aliases do not apply to Kit Edit')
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
