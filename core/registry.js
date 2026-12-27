import { z } from 'zod'
import { uid, now, describe, editable, findAsset, findLayer, Store } from './store.js'
import { check, png } from './raster.js'
import { dependencyIssueKeys, validateDependencyMutation } from './project-dependencies.js'
export { z }
export const id = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/)
  .refine((v) => v !== '__proto__', 'Reserved ID')
export const label = z.string().trim().min(1).max(96)
export const int = (min, max) => z.int().min(min).max(max)
export const size = int(1, 2048),
  coord = int(-4096, 4096),
  unit = z.number().min(0).max(1)
export const point = z.tuple([coord, coord])
const vector = z.tuple([z.number(), z.number()])
export const ikTarget = z.union([vector, z.strictObject({ boneId: id, offset: vector, align: z.boolean().optional() })])
export const attachmentFields = { parentId: id, socket: point, grip: point }
export const rect = { x: coord, y: coord, width: size, height: size }
export const rgb = z.string().regex(/^#[\da-fA-F]{6}$/)
export const ink = z.string().regex(/^#[\da-fA-F]{6}([\da-fA-F]{2})?$/)
export const asset = { assetId: id },
  layer = { ...asset, layerId: id.optional() },
  frameIndex = int(0, 239)
export const clipFields = {
  tag: label,
  direction: z.enum(['none', 'up', 'down', 'left', 'right', 'down-left', 'down-right', 'up-left', 'up-right']),
  loop: z.boolean(),
  order: z.array(frameIndex).min(1).max(240).optional(),
}
const base = { projectId: id.default('woodland'), expectedVersion: int(1, 2147483647).optional() }
const outputSchema = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    operationId: { type: 'string' },
    tool: { type: 'string' },
    projectId: { type: 'string' },
    version: { type: 'integer' },
    result: {
      type: 'object',
      properties: {
        asset: { type: 'object' },
        assetId: { type: 'string' },
        preview: { type: 'string' },
        validation: { type: 'object' },
        assets: { type: 'array' },
        recipe: { type: 'object' },
        items: { type: 'array' },
        steps: { type: 'array' },
        mimeType: { type: 'string' },
        fileName: { type: 'string' },
        data: { type: 'string' },
        metadata: { type: 'object' },
        changedLayers: { type: 'array', items: { type: 'string' } },
      },
    },
    error: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' } } },
  },
  required: ['ok', 'operationId', 'tool', 'projectId'],
}
export const tools = new Map()
export function register(name, description, shape, example, run, effect = 'write') {
  check(!tools.has(name), 'Tool name taken')
  const schema = z.strictObject({ ...base, ...shape })
  // Validation uses the Zod schema regardless of discovery mode. Convert to
  // JSON Schema only when a client actually asks for this tool's contract.
  // Compact MCP and direct SDK calls need not serialize hundreds of unused tools.
  let inputSchema
  const info = {
    name,
    description,
    get inputSchema() {
      if (!inputSchema) {
        const materialized = z.toJSONSchema(schema, { target: 'draft-7', io: 'input' })
        delete materialized.$schema
        materialized.examples = [example]
        inputSchema = materialized
      }
      return inputSchema
    },
    outputSchema,
    annotations: {
      readOnlyHint: ['read', 'preview'].includes(effect),
      destructiveHint: !['read', 'preview', 'external-read'].includes(effect),
      openWorldHint: ['external', 'external-read', 'dispatch'].includes(effect),
    },
  }
  tools.set(name, { info, run, effect, schema })
}
export const list = () => [...tools.values()].map((t) => t.info)
export function result(a, changed = a.layers.map((l) => l.id)) {
  return {
    assetId: a.id,
    asset: describe(a),
    changedLayers: changed,
    preview: `spriteforge://${a.projectId}/${a.id}`,
  }
}
export function update(a, changed) {
  a.version++
  a.modified = now()
  if (a.status !== 'Archived') a.status = 'Draft'
  delete a.validation
  return result(a, changed)
}
export function edit(name, description, shape, example, fn) {
  register(name, description, { ...asset, ...shape }, { assetId: 'cottage', ...example }, (c, o) => {
    let a = findAsset(c.p, o.assetId)
    editable(a)
    const l = Object.hasOwn(shape, 'layerId') ? findLayer(a, o.layerId) : null
    if (l && name !== 'layer.update') editable(a, l)
    let extra = fn(c, o, a, l) || {}
    const changed = l ? [l.id] : undefined
    update(a, changed)
    if (name === 'asset.update' && o.patch.status) a.status = o.patch.status
    return { ...result(a, changed), ...extra }
  })
}
// Materialized layers are a cache of the linked source. Generic paint/timeline tools
// must not write only the visible style while leaving previews and exports behind.
const familyVisualState = a => JSON.stringify([
  a.styleFamily, a.width, a.height, a.layers, a.frames, a.skeleton, a.rigs, a.clips,
])
export class Engine {
  constructor(path) {
    this.store = new Store(path)
  }
  async execute(name, args = {}, actor = 'cli') {
    if (name === 'system.invoke') {
      let parsed = tools.get(name).schema.safeParse(args)
      if (!parsed.success) return this.call(name, args, actor)
      let { tool, args: inner, projectId, expectedVersion } = parsed.data
      if (tool === name || 'projectId' in inner || 'expectedVersion' in inner)
        return {
          ok: false,
          operationId: uid(),
          projectId,
          tool: name,
          error: { code: 'INVALID_ARGUMENT', message: 'Do not nest dispatch or override workflow context' },
        }
      return this.execute(tool, { ...inner, projectId, expectedVersion }, actor)
    }
    if (tools.get(name)?.effect === 'external-read') {
      const {executeVisionProvider} = await import('./vision-provider-workflow.js')
      return executeVisionProvider(this, name, args, actor)
    }
    if (tools.get(name)?.effect !== 'external') return this.call(name, args, actor)
    try {
      const { prepare } = await import('./providers.js')
      const o = tools.get(name).schema.parse(args)
      const prepared = await prepare(this, o)
      return this.call(name, { ...o, expectedVersion: prepared.version }, actor, prepared)
    } catch (e) {
      const r = {
        ok: false,
        operationId: uid(),
        projectId: args.projectId || 'woodland',
        tool: name,
        error: { code: e.issues ? 'VALIDATION' : e.code || 'PROVIDER_ERROR', message: e.message },
      }
      this.store.record(r.projectId, { ...r, at: now(), actor, provider: args.provider, model: args.model })
      return r
    }
  }
  // The editor's drag preview uses the real edit and render within the same
  // rolled-back transaction. Do not expose this as another MCP/CLI tool.
  previewCanvasMove(name, args, displayFrame, solo = false) {
    const allowed = name === 'selection.transform' && ['move','copy'].includes(args?.mode) ||
      name === 'layer.update' && args?.patch && Object.keys(args.patch).length === 2 &&
      Object.hasOwn(args.patch,'x') && Object.hasOwn(args.patch,'y')
    check(allowed && args.expectedVersion !== undefined && args.layerId &&
      Number.isInteger(displayFrame) && displayFrame >= 0 && displayFrame <= 239 &&
      typeof solo === 'boolean', 'Invalid canvas drag preview')
    return this.call(name, args, 'ui', undefined, { frame: displayFrame, layerId: solo ? args.layerId : undefined })
  }
  call(name, args = {}, actor = 'cli', prepared, stagedRender) {
    const store = this.store,
      db = store.db
    let response = { ok: false, tool: name, projectId: args?.projectId || 'woodland', operationId: uid() }
    let active = false
    try {
      const tool = tools.get(name)
      check(tool, 'Unknown tool: ' + name, 'NOT_FOUND')
      check(tool.effect !== 'external-read', 'Requires the asynchronous execute entry point', 'INVALID_ARGUMENT')
      const o = tool.schema.parse(args)
      db.exec(tool.effect === 'read' ? 'BEGIN' : 'BEGIN IMMEDIATE')
      active = true
      const ctx = { store, db, prepared, ...store.load(o.projectId), actor, engine: this }
      if (o.expectedVersion !== undefined)
        check(
          o.expectedVersion === ctx.row.version,
          'Another client changed this project. Refresh and retry.',
          'CONFLICT',
        )
      const linkedBefore = (tool.effect === 'write' || tool.effect === 'external') &&
        !name.startsWith('style_family.') && !['asset.delete', 'asset.duplicate'].includes(name)
          ? Object.values(ctx.p.assets).filter(a=>a.styleFamily).map(a=>[a.id,familyVisualState(a)])
          : []
      const dependencyBefore = (tool.effect === 'write' || tool.effect === 'external' || tool.effect === 'preview') ? dependencyIssueKeys(ctx.p) : null
      if(stagedRender) {
        // Bound interactive work separately from actual edits. Large projects
        // can still commit their existing tool, with the original canvas held.
        const a=findAsset(ctx.p,o.assetId), area=a.width*a.height
        check(area<=1048576 && area*a.layers.length<=8388608,
          'Canvas move preview exceeds the interactive pixel budget','PREVIEW_LIMIT')
      }
      let result = tool.run(ctx, o)
      for (const [key, previous] of linkedBefore)
        check(ctx.p.assets[key] && familyVisualState(ctx.p.assets[key]) === previous,
          'Edit linked geometry in Style Family, not with raster or timeline tools.', 'LINKED_GEOMETRY')
      if (dependencyBefore) validateDependencyMutation(dependencyBefore,ctx.p)
      if (stagedRender) {
        store.preflightMetadata(ctx.p,ctx.row)
        const a = findAsset(ctx.p,o.assetId)
        result = { data: png(store.render(a,stagedRender.frame,stagedRender.layerId)).toString('base64') }
      } else if (tool.effect === 'write' || tool.effect === 'external') store.save(ctx.p, ctx.row, name)
      response.projectId = ctx.p.id
      response.version = store.row(ctx.p.id).version
      if (!stagedRender && !['read', 'preview'].includes(tool.effect))
        store.record(ctx.p.id, {
          ...response,
          ok: true,
          at: now(),
          actor,
          args: o,
          assetId: result.assetId,
          changedLayers: result.changedLayers,
        })
      db.exec(stagedRender || tool.effect === 'preview' ? 'ROLLBACK' : 'COMMIT')
      active = false
      return { ...response, ok: true, result }
    } catch (e) {
      if (active) db.exec('ROLLBACK')
      let error = {
        code: e.issues ? 'VALIDATION' : e.code || 'ERROR',
        step: e.step,
        issues: e.issues?.map(({ path, code, message }) => ({ path, code, message })),
        message: e.issues ? e.issues.map((i) => i.path.join('.') + ' ' + i.message).join(', ') : e.message,
      }
      return { ...response, error }
    }
  }
}
