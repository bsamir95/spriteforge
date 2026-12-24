#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
  McpError,
  ErrorCode,
} from '@modelcontextprotocol/sdk/types.js'
import { Engine, list } from './core/index.js'
import { leanMcpResponse, responseProfileKey } from './core/mcp-response.js'
import { projectRequestLimit } from './core/project-file-limits.js'
import pkg from './package.json' with { type: 'json' }
const engine = new Engine()
const compact = process.argv.includes('--compact')
const lean = process.argv.includes('--lean')
const shortlist = new Set([
  'workspace.brief',
  'system.search',
  'system.describe',
  'system.invoke',
  'style.get',
  'generator.catalog',
  'generator.preview',
  'generator.create',
  'generator.variants',
  'generator.pack',
  'character.preview_direction_set',
  'character.create_direction_set',
  'asset.inspect',
  'render.preview',
  'quality.validate_asset',
  'workflow.preview',
  'workflow.batch',
  'export.asset',
  'export.svg',
])
const available = list().filter((t) => !compact || shortlist.has(t.name))
const server = new Server(
  { name: pkg.name, version: pkg.version },
  {
    capabilities: { tools: {}, resources: {}, prompts: {} },
    instructions:
      'Start with workspace.brief and style.get. For original pixel artwork use asset.create, layer.create and native draw tools via system.search/system.describe; use generator.catalog and generator.preview only for supported procedural subjects. Inspect the native PNG at actual size. For multi-step work use workflow.preview before workflow.batch with expectedVersion. Read PNGs, inspect technical QA separately, and never approve or transmit to a provider without human consent. Discover more tools using system.search and system.describe, then use system.invoke.',
  },
)
const prompts = [
  {
    name: 'draw-original',
    description: 'Author an arbitrary original pixel asset on transparent editable layers, instead of selecting a subject generator.',
    arguments: [{ name: 'subject', required: true }, { name: 'style' }, { name: 'projectId' }],
  },
  {
    name: 'make-sprite',
    description: 'Design, preview, verify and save an editable sprite.',
    arguments: [{ name: 'subject', required: true }, { name: 'style' }, { name: 'projectId' }],
  },
  {
    name: 'review-sprite',
    description: 'Review visual and technical issues, then propose a reversible correction.',
    arguments: [{ name: 'assetId', required: true }, { name: 'projectId' }],
  },
  {
    name: 'build-pack',
    description: 'Plan a seeded, consistent collection and render an atlas for review.',
    arguments: [{ name: 'subjects', required: true }, { name: 'style' }, { name: 'projectId' }],
  },
]
function invalid(message) {
  throw new McpError(ErrorCode.InvalidParams, message)
}
server.setRequestHandler(ListPromptsRequestSchema, () => ({ prompts }))
server.setRequestHandler(GetPromptRequestSchema, (req) => {
  const prompt = prompts.find((p) => p.name === req.params.name),
    o = req.params.arguments || {}
  if (!prompt || !o[prompt.arguments[0].name]?.trim()) invalid('Missing prompt or required input')
  const body = {
    'draw-original': `Subject: ${o.subject}. Style: ${o.style || 'project default'}. Read knowledge.list, style.get and system.describe for asset.create, layer.create, draw.stroke and draw.native_path_preview. Start a transparent correctly sized canvas, draw a readable original silhouette, separate materials as editable layers, then add broad light/shadow clusters before small details. Use palette-ramp strokes and alpha-lock on the selected layer; use reviewed compound native paths for curves and holes. Batch compatible strokes with workflow.preview/workflow.batch. Review native PNG at 1x and nearest-neighbor zoom, check silhouette, material, palette, pivot and alpha; export editable_asset.export and export.asset only after review. Do not substitute a preset or imported/AI-generated bitmap for an original drawing.`,
    'make-sprite': `Subject: ${o.subject}. Style: ${o.style || 'project default'}. Compare suitable variations via generator.preview. Choose by silhouette, material detail and consistency. Save a draft with generator.create and show the PNG.`,
    'review-sprite': `For asset ${o.assetId}, inspect asset.inspect, render.preview and quality.validate_asset. Distinguish visible defects from technical errors. Use workflow.preview for a suggested repair on an asset.duplicate. Show the comparison before committing.`,
    'build-pack': `Subjects: ${o.subjects}. Style: ${o.style || 'project default'}. Check generator.catalog. Use generator.pack with a shared seed and review the contact sheet and each QA result. Preserve IDs, pivots and file names in exported metadata.`,
  }[prompt.name]
  return {
    description: prompt.description,
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: `Inspect workspace.brief and style.get for project ${o.projectId || 'woodland'}. ${body} Keep asset approvals with the user. Use only local tools unless explicitly authorized.`,
        },
      },
    ],
  }
})
server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: available }))
server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args = {}, _meta } = req.params
  if (compact && !shortlist.has(name)) invalid('Compact mode: use system.invoke for this tool')
  const r = await engine.execute(name, args, 'mcp')
  const content = [],
    out = r.result
  if (out?.mimeType === 'image/png' && typeof out.data === 'string') {
    content.push({ type: 'image', mimeType: 'image/png', data: out.data })
    delete out.data
  }
  if (['editable_asset.export','editable_kit.export'].includes(r.tool) && out?.mimeType === 'application/zip' && typeof out.data === 'string') {
    content.push({type:'resource',resource:{
      uri:'urn:spriteforge:'+r.tool.split('.')[0].replace('_','-')+':'+out.archiveSha256,
      mimeType:out.mimeType,blob:out.data,
    }})
    delete out.data
  }
  if (r.tool === 'pixel_refinement.palette_preview' && typeof out?.before === 'string') {
    content.push({type:'image',mimeType:'image/png',data:out.before})
    delete out.before
  }
  if (r.tool === 'native_contour.preview' && typeof out?.layerData === 'string') {
    content.push({type:'image',mimeType:'image/png',data:out.layerData})
    delete out.layerData
  }
  if (['reference_part.preview','reference_guided.preview','material_masks.preview','material_masks.update_preview'].includes(r.tool) && typeof out?.mask === 'string') {
    content.push({type:'image',mimeType:'image/png',data:out.mask})
    delete out.mask
  }
  if (['material_brush.preview','material_brush_preset.preview','material_relief.preview','material_brush_preset.remap_preview'].includes(r.tool) && out) {
    for (const key of ['before','after','changedMask']) if (typeof out[key] === 'string') {
      content.push({type:'image',mimeType:'image/png',data:out[key]})
      delete out[key]
    }
  }
  if (['reference_style.adapt_preview','reference_repair.preview','reference_plane.preview','reference_multiface.preview','reference_rectify.preview'].includes(r.tool) && out) {
    for(const key of ['before','after','changedMask','sourceMask','lostMask']) if(typeof out[key]==='string'){
      content.push({type:'image',mimeType:'image/png',data:out[key]});delete out[key]
    }
  }
  if (['pixel_effect.preview','material_finish.preview','detail_contrast.preview','material_ramp.preview','reference_style.preview','component_reshape.preview','component_assembly.preview'].includes(r.tool) && out) {
    for (const key of ['before', 'after']) if (typeof out[key] === 'string') {
      content.push({ type: 'image', mimeType: 'image/png', data: out[key] })
      delete out[key]
    }
  }
  if (['reference_component.preview','reference_component.reshape_preview'].includes(r.tool) && out) {
    for (const key of ['before', 'component', 'rest', 'after']) if (typeof out[key] === 'string') {
      content.push({ type: 'image', mimeType: 'image/png', data: out[key] })
      delete out[key]
    }
  }
  if (['detail_contrast.preview','material_ramp.preview'].includes(r.tool) && out) { delete out.detailBefore; delete out.detailAfter }
  if (out?.mimeType === 'audio/wav') {
    content.push({ type: 'audio', mimeType: 'audio/wav', data: out.data })
    delete out.data
  }
  if (name==='scene.stage.compare_styles'||r.tool==='scene.stage.compare_styles') {
    for (const item of out?.items??[]) {
      content.push({type:'image',mimeType:'image/png',data:item.data})
      delete item.data
    }
  }
  if (out?.contactSheet) {
    content.push({ type: 'image', mimeType: 'image/png', data: out.contactSheet })
    delete out.contactSheet
  }
  if (out?.preview && !content.length && r.tool.startsWith('generator.')) {
    const image = engine.call(
      'render.preview',
      { assetId: out.assetId, projectId: r.projectId, expectedVersion: r.version },
      'mcp',
    )
    if (image.ok) content.push({ type: 'image', mimeType: 'image/png', data: image.result.data })
  }
  if (out?.preview)
    content.push({
      type: 'resource_link',
      uri: out.preview,
      name: out.asset?.name || out.assetId,
      mimeType: 'image/png',
    })
  if (lean && _meta?.[responseProfileKey] !== 'full') {
    const { structured, text } = leanMcpResponse(r)
    content.unshift({ type: 'text', text })
    return { content, structuredContent: structured, isError: !r.ok }
  }
  content.unshift({
    type: 'text',
    text: JSON.stringify(r, (k, v) => (k === 'data' ? '[binary in structuredContent]' : v)),
  })
  return { content, structuredContent: r, isError: !r.ok }
})
const templates = [
  ['{projectId}/{assetId}?frame={frame}', 'Frame', 'image/png'],
  ['{projectId}/{assetId}?layerId={layerId}', 'Layer', 'image/png'],
  ['{projectId}/{assetId}?head={head}', 'Revision', 'image/png'],
  ['{projectId}/{assetId}/metadata', 'Metadata', 'application/json'],
  ['{projectId}/{assetId}/quality', 'Technical QA', 'application/json'],
  ['{projectId}/style/current', 'Art direction', 'application/json'],
].map(([uri, name, mimeType]) => ({ uriTemplate: 'spriteforge://' + uri, name, mimeType }))
server.setRequestHandler(ListResourceTemplatesRequestSchema, () => ({ resourceTemplates: templates }))
server.setRequestHandler(ListResourcesRequestSchema, (req) => {
  let resources = []
  for (const { id, head } of engine.store.db.prepare('SELECT * FROM projects ORDER BY id').all()) {
    const p = engine.store.load(id, head).p
    resources.push({
      uri: 'spriteforge://' + id + '/style/current',
      name: p.name + ' · style',
      mimeType: 'application/json',
    })
    for (const a of Object.values(p.assets))
      resources.push({ uri: 'spriteforge://' + id + '/' + a.id, name: a.name, mimeType: 'image/png' })
  }
  const start = Number(req.params?.cursor || 0)
  if (!Number.isSafeInteger(start) || start < 0) invalid('Invalid cursor')
  return {
    resources: resources.slice(start, start + 100),
    nextCursor: start + 100 < resources.length ? String(start + 100) : undefined,
  }
})
server.setRequestHandler(ReadResourceRequestSchema, (req) => {
  const uri = req.params.uri,
    url = new URL(uri)
  if (url.protocol !== 'spriteforge:' || url.username || url.password || url.port) invalid('Unsupported URI')
  const [assetId, kind, ...extra] = url.pathname.slice(1).split('/')
  const projectId = url.host
  if (extra.length) invalid('Invalid resource')
  const op =
    assetId === 'style' && kind === 'current'
      ? 'style.get'
      : kind === 'metadata'
        ? 'asset.inspect'
        : kind === 'quality'
          ? 'quality.validate_asset'
          : null
  if (op) {
    const r = engine.call(op, op === 'style.get' ? { projectId } : { projectId, assetId }, 'mcp')
    if (!r.ok) invalid(r.error.message)
    return { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(r.result) }] }
  }
  if (kind) invalid('Unknown resource type')
  const params = { projectId, assetId }
  for (const [k, v] of url.searchParams) {
    if (!['layerId', 'frame', 'head', 'scale'].includes(k)) invalid('Unknown parameter ' + k)
    params[k] = k === 'layerId' ? v : Number(v)
  }
  const r = engine.call('render.preview', params, 'mcp')
  if (!r.ok) invalid(r.error.message)
  return { contents: [{ uri, mimeType: 'image/png', blob: r.result.data }] }
})
await server.connect(new StdioServerTransport(undefined,undefined,{maxBufferSize:projectRequestLimit}))
