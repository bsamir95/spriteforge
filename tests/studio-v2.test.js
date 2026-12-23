import assert from 'node:assert/strict'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { unzipSync } from 'fflate'
import { render, renderPack, styles, subjects, studio } from 'spriteforge'
import { Engine, list } from '../core/index.js'
import { decode, bounds } from '../core/raster.js'
import { svgRaster } from '../core/illustration.js'
const engine = new Engine(':memory:')
function run(tool, args = {}) {
  const r = engine.call(tool, args)
  assert.ok(r.ok, tool + ': ' + r.error?.message)
  return r.result
}
test('108 combinations have distinct, nonempty transparent silhouettes and deterministic outputs', () => {
  let hashes = new Set()
  for (const kind of Object.keys(subjects))
    for (const style of Object.keys(styles)) {
      const recipe = { style, kind, width: 128, height: 128, seed: 221 }
      const a = render(recipe)
      const b = decode(a.png)
      const { x, y, w, h } = bounds(b)
      assert.ok(
        w > 20 && h > 18 && x > 0 && y > 0 && x + w < 128 && y + h < 128,
        kind + ' ' + style + JSON.stringify({ x, y, w, h }),
      )
      assert.ok(!hashes.has(a.validation.sha256), kind + ' ' + style)
      hashes.add(a.validation.sha256)
      assert.equal(!!a.svg, !['pixel', 'watercolor'].includes(style))
      if (a.svg) assert.ok(bounds(svgRaster(a.svg)))
      if (kind === 'oak') assert.deepEqual(render(recipe).png, a.png)
    }
  assert.equal(hashes.size, 108)
})
test('preview does not change version and GPU-free renders match saved pixels', () => {
  const settings = { kind: 'cottage', style: 'flat', seed: 7, mood: 'frost', width: 320, height: 240 }
  const version = engine.store.row('woodland').version
  const preview = run('generator.preview', settings)
  assert.equal(engine.store.row('woodland').version, version)
  const a = run('generator.create', settings)
  assert.equal(run('render.preview', { assetId: a.assetId }).data, preview.data)
  const remix = run('generator.remix', { assetId: a.assetId, patch: { style: 'ink' } })
  assert.deepEqual(remix.asset.generator, { ...a.asset.generator, style: 'ink' })
  assert.equal(run('render.preview', { assetId: a.assetId }).data, preview.data)
  const files = unzipSync(renderPack([settings, { kind: 'pine', style: 'pixel' }]))
  assert.ok(Buffer.from(files['01-cottage-flat.png']).equals(Buffer.from(preview.data, 'base64')))
  assert.ok(
    files['01-cottage-flat.svg'] &&
      files['manifest.json'] &&
      files['atlas.json'] &&
      files['atlas.png'] &&
      files['preview.png'],
  )
  assert.ok(!files['02-pine-pixel.svg'])
})
test('independent paths round-trip with raster edits correctly embedded', () => {
  const { assetId } = run('generator.create', { kind: 'oak', style: 'cartoon' })
  const original = run('export.svg', { assetId })
  assert.ok(original.metadata.layers.every((l) => l.type === 'vector'))
  const svg = Buffer.from(original.data, 'base64').toString()
  assert.ok(bounds(svgRaster(svg)))
  const { layerId } = run('vector.draw', {
    assetId,
    paths: [{ d: 'M8 8 Q32 40 4 64', width: 4, stroke: '#de4533' }],
  })
  run('draw.set_pixel', { assetId, layerId, x: 1, y: 1 })
  assert.equal(run('export.svg', { assetId }).metadata.layers.at(-1).type, 'png')
  assert.equal(
    engine.call('vector.draw', { assetId, paths: [{ d: 'M0 0"><image/>' }] }).error.code,
    'VALIDATION',
  )
})
test('two-phase review uses named references, rolls back blobs and flags exact failing step', () => {
  const { steps } = run('system.describe', { tool: 'workflow.preview' }).example
  const state = () => [
    engine.store.row('woodland'),
    ...['revisions', 'blobs', 'audit'].map(
      (k) => engine.store.db.prepare('SELECT COUNT(*) AS n FROM ' + k).get().n,
    ),
  ]
  const before = state()
  let dry = run('workflow.preview', { steps })
  assert.deepEqual(state(), before)
  const failure = engine.call('workflow.batch', {
    steps: [...steps, { tool: 'asset.delete', args: { assetId: '$unknown' } }],
  })
  assert.equal(failure.error.step, 3)
  assert.deepEqual(state(), before)
  assert.equal(engine.call('workflow.preview', { steps: [{ tool: 'image.generate', args: {} }] }).ok, false)
  let res = run('workflow.batch', { steps, review: true })
  assert.equal(dry.data, res.data)
  assert.equal(res.committed, true)
  assert.equal(res.steps[1].layerId, res.steps[2].changedLayers[0])
  assert.equal(state()[0].version, before[0].version + 1)
})
test('SDK, project-specific renderer and local natural language use the same recipe', async () => {
  const handle = studio({ database: ':memory:' })
  try {
    await handle.call('style.update', { patch: { renderer: 'neon' } })
    let { result: a } = await handle.call('asset.create_from_description', { prompt: 'Qış ağacı' })
    assert.equal(a.asset.generator.season, 'winter')
    assert.equal(a.asset.renderer, 'neon')
    const { result: b } = await handle.call('asset.create_from_description', { prompt: 'flat cottage' })
    assert.equal(b.asset.renderer, 'flat')
  } finally {
    handle.close()
  }
})
test(
  'compact MCP discovery, prompts, image feedback and resource templates',
  { timeout: 22000 },
  async () => {
    const client = new Client({ name: 'demo', version: '1' })
    try {
      await client.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: ['mcp.js', '--compact'],
          env: { ...process.env, SPRITEFORGE_DB: ':memory:' },
        }),
      )
      const call = (name, args = {}) => client.callTool({ name, arguments: args })
      assert.ok((await client.listTools()).tools.length < 20)
      assert.deepEqual((await client.listPrompts()).prompts.map(p=>p.name).sort(), ['build-pack','draw-original','make-sprite','review-sprite'])
      const original=(await client.getPrompt({name:'draw-original',arguments:{subject:'lantern with open handle'}})).messages[0].content.text
      assert.match(original,/lantern with open handle/)
      assert.match(original,/asset.create/)
      assert.match(original,/draw.native_path/)
      assert.match(original,/editable_asset.export/)
      assert.ok(
        (
          await client.getPrompt({ name: 'make-sprite', arguments: { subject: 'lantern' } })
        ).messages[0].content.text.includes('lantern'),
      )
      assert.ok((await client.listResourceTemplates()).resourceTemplates.length >= 5)
      const draw = await call('system.search', { query: 'bezier' })
      assert.equal(draw.structuredContent.result.tools[0].name, 'draw.bezier')
      const created = await call('generator.create', { kind: 'pine', style: 'ink' })
      assert.ok(created.content.some((v) => v.type === 'image'))
      const uri = created.structuredContent.result.preview
      const r = await client.readResource({ uri: uri + '/metadata' })
      const a = JSON.parse(r.contents[0].text).asset
      assert.equal(a.renderer, 'ink')
      const layer = await client.readResource({ uri: uri + '?layerId=' + a.layers[0].id })
      assert.equal(layer.contents[0].mimeType, 'image/png')
      const edit = await call('system.invoke', {
        tool: 'layer.create',
        args: { assetId: a.id, name: 'Notes' },
      })
      assert.ok(edit.structuredContent.result.layerId)
      const untrusted = await call('system.invoke', { tool: 'system.invoke', args: { tool: 'style.get' } })
      assert.ok(untrusted.isError)
    } finally {
      await client.close()
    }
  },
)
