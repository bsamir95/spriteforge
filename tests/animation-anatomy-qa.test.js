import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { Engine, list, tools } from '../core/index.js'
import { createHash } from 'node:crypto'
import { studio } from '../sdk.js'
import { testServer } from '../scripts/test-server.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

function fixture(t, database = ':memory:') {
  const engine = new Engine(database)
  if (database === ':memory:') t.after(() => engine.store.db.close())
  const run = (tool, args) => {
    const r = engine.call(tool, args)
    assert.ok(r.ok, tool + ': ' + r.error?.message)
    return r.result
  }
  return { engine, run }
}
function actor(run) {
  const { assetId, asset } = run('asset.create', { name: 'Layered anatomy fixture', width: 16, height: 16 })
  const far = asset.layers[0].id
  run('layer.update', { assetId, layerId: far, patch: { name: 'Far shoe' } })
  const layer = name => run('layer.create', { assetId, name }).layerId
  const near = layer('Near shoe'), body = layer('Body'), item = layer('Item')
  const pixel = (layerId, x, y, color = '#334455') => run('draw.set_pixel', { assetId, layerId, x, y, color })
  pixel(far, 6, 10); pixel(near, 8, 10)
  for (let x = 6; x <= 8; x++) pixel(body, x, 9, '#119933')
  pixel(item, 11, 9)
  return { assetId, far, near, body, item }
}
const boots = { name: 'Shoes', layerNames: ['Far shoe', 'Near shoe'], minVisibleLayers: 2 }
test('anatomy and explicit sole are reviewed optional additions to the existing read-only animation tool', () => {
  const baseline = JSON.parse(readFileSync(new URL('./fixtures/workflow-tool-contracts-e9f24c2.json', import.meta.url)))
  const entry = baseline.full.find(x => x.name === 'quality.audit_animation')
  const tool = list().find(x => x.name === entry.name)
  const input = structuredClone(tool.inputSchema)
  assert.ok(input.properties.anatomy)
  assert.ok(!input.required.includes('anatomy'))
  delete input.properties.anatomy
  const contact=input.properties.contacts.items
  assert.deepEqual(contact.properties.sole,{type:'object',properties:{layerId:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,64}$'},tolerance:{default:1,type:'number',minimum:0,maximum:64}},required:['layerId'],additionalProperties:false})
  assert.ok(!contact.required.includes('sole'))
  delete contact.properties.sole
  const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex')
  assert.equal(hash(input), entry.input)
  assert.equal(hash(tool.outputSchema), entry.output)
  assert.equal(hash(tool.annotations), entry.annotations)
  assert.equal(tools.get(entry.name).effect, entry.effect)
})

test('authored role minimums distinguish actual occlusion, hidden artwork, empty cel and offscreen placed art', t => {
  const { engine, run } = fixture(t), { assetId, far, near, body } = actor(run)
  for (let i = 0; i < 4; i++) run('timeline.frame', { assetId, index: i, action: 'duplicate' })
  run('draw.set_pixel', { assetId, layerId: body, frame: 1, x: 6, y: 10, color: '#119933' })
  run('timeline.keyframe', { assetId, layerId: far, index: 2, opacity: 0 })
  run('timeline.cel', { assetId, layerId: near, index: 3, op: 'clear' })
  run('timeline.keyframe', { assetId, layerId: near, index: 4, x: 16 })
  run('timeline.clip', { assetId, tag: 'Idle', loop: false, direction: 'down', order: [0, 1, 2, 3, 4] })
  const version = engine.store.row('woodland').version
  const { validation } = run('quality.audit_animation', { assetId, anatomy: { parts: [boots] } })
  const p = validation.anatomy.parts[0]
  assert.equal(validation.visual, 'Human Review Required')
  assert.equal(p.framesChecked, 5)
  assert.equal(p.minObservedVisibleLayers, 1)
  assert.equal(p.belowThreshold, 4)
  assert.deepEqual(p.examples.map(f => [f.position, f.layers.map(l => [l.sourcePixels, l.placedPixels, l.visiblePixels, l.state])]), [
    [1, [[1, 1, 0, 'occluded'], [1, 1, 1, 'visible']]],
    [2, [[1, 1, 0, 'hidden'], [1, 1, 1, 'visible']]],
    [3, [[1, 1, 1, 'visible'], [0, 0, 0, 'empty-source']]],
    [4, [[1, 1, 1, 'visible'], [1, 0, 0, 'placed-empty']]],
  ])
  assert.equal(validation.issues.find(x => x.code === 'part-visibility-below-expectation').framesBelow, 4)
  // Natural far-limb occlusion is permitted by explicit profile; audit must not report a universal anatomy defect.
  const side = run('quality.audit_animation', { assetId, anatomy: { parts: [{ ...boots, minVisibleLayers: 1 }] } }).validation
  assert.equal(side.anatomy.parts[0].belowThreshold, 0)
  assert.equal(side.issues.some(x => x.code === 'part-visibility-below-expectation'), false)
  assert.equal(engine.store.row('woodland').version, version)
  assert.ok(!Object.hasOwn(run('quality.audit_animation', { assetId }).validation, 'anatomy'))
  assert.equal(engine.call('quality.audit_animation', { assetId, anatomy: { parts: [{ ...boots, directions: ['up'] }] } }).ok, false)
  assert.equal(engine.call('quality.audit_animation', { assetId, anatomy: { parts: [{ ...boots, minVisibleLayers: 3 }] } }).ok, false)
  assert.equal(engine.call('quality.audit_animation', { assetId, anatomy: { parts: [{ ...boots, layerNames: ['missing'] }] } }).ok, false)
})

test('partial alpha and non-normal layers abstain, and disconnected fragments are review candidates only', t => {
  const { run } = fixture(t), { assetId, item } = actor(run)
  const anatomy = { parts: [boots], fragments: { connectivity: 4, maxPixels: 2 } }
  let qa = run('quality.audit_animation', { assetId, anatomy }).validation
  assert.equal(qa.anatomy.fragments.framesWithCandidates, 1)
  assert.deepEqual(qa.anatomy.fragments.examples[0].fragments, [{ pixels: 1, firstPixel: [11, 9], layers: [{ layerName: 'Item', pixels: 1 }] }])
  assert.equal(qa.visual, 'Human Review Required')
  run('layer.update', { assetId, layerId: item, patch: { opacity: .75 } })
  qa = run('quality.audit_animation', { assetId, anatomy }).validation
  assert.equal(qa.anatomy.framesChecked, 0)
  assert.equal(qa.anatomy.framesNotComparable, 1)
  assert.equal(qa.anatomy.parts[0].minObservedVisibleLayers, null)
  assert.equal(qa.anatomy.parts[0].belowThreshold, 0)
  assert.equal(qa.anatomy.notComparable[0].reason, 'non-opaque-or-non-normal-layer')
  run('layer.update', { assetId, layerId: item, patch: { opacity: 1 } })
  run('timeline.cel', { assetId, layerId: item, index: 0, op: 'clear' })
  run('draw.set_pixel', { assetId, layerId: item, frame: 0, x: 11, y: 9, color: '#33445580' })
  qa = run('quality.audit_animation', { assetId, anatomy }).validation
  assert.equal(qa.anatomy.notComparable[0].reason, 'partial-alpha-layer')
  run('timeline.cel', { assetId, layerId: item, index: 0, op: 'reset' })
  run('layer.update', { assetId, layerId: item, patch: { blend: 'multiply' } })
  assert.equal(run('quality.audit_animation', { assetId, anatomy }).validation.anatomy.framesNotComparable, 1)
})

test('same-shape A-B-A color changes compare actual ordered clip positions, never separate color variants', t => {
  const { run } = fixture(t), { assetId, body } = actor(run)
  for (let i = 0; i < 3; i++) run('timeline.frame', { assetId, index: i, action: 'duplicate' })
  for (const i of [1, 3]) for (let x = 6; x <= 8; x++)
    run('draw.set_pixel', { assetId, frame: i, layerId: body, x, y: 9, color: '#993311' })
  run('timeline.frame', { assetId, index: 3, action: 'update', tag: 'Red variant' })
  run('timeline.clip', { assetId, tag: 'Idle', direction: 'none', loop: false, order: [0, 1, 2] })
  let qa = run('quality.audit_animation', { assetId, anatomy: { stableColorLayers: ['Body'] } }).validation
  assert.equal(qa.anatomy.color.candidates, 1)
  assert.equal(qa.anatomy.color.examples[0].index, 1)
  assert.equal(qa.anatomy.color.examples[0].position, 1)
  run('timeline.frame', { assetId, index: 1, action: 'update', tag: 'Red variant' })
  run('timeline.frame', { assetId, index: 3, action: 'update', tag: 'Red variant' })
  run('timeline.clip', { assetId, tag: 'Idle', direction: 'none', loop: true, order: [0, 2] })
  run('timeline.clip', { assetId, tag: 'Red variant', direction: 'none', loop: true, order: [1, 3] })
  qa = run('quality.audit_animation', { assetId, anatomy: { stableColorLayers: ['Body'] } }).validation
  assert.equal(qa.anatomy.color.candidates, 0)
  assert.equal(qa.anatomy.framesChecked, 4)
})

test('real frozen V2 worker reproduces critical audit with explicit expectations, not an inferred art score', t => {
  const { run, engine } = fixture(t)
  const read = n => readFileSync(new URL('../sample/character-animation-original-pro/motion/' + n, import.meta.url))
  const proof = JSON.parse(read('proof.json'))
  const projectId = run('project.import_file', { data: read('worker-motion.spriteforge').toString('base64') }).id
  const version = engine.store.row(projectId).version
  const args = { projectId, assetId: proof.group.down, linkedSet: true, tags: ['idle', 'walk', 'water', 'run'], anatomy: {
    parts: [
      { name: 'Axial shoe pair', layerNames: ['Far boot', 'Near boot'], directions: ['down', 'up'], tags: ['walk'], minVisibleLayers: 2 },
      { name: 'Any thigh', layerNames: ['Far thigh', 'Near thigh'] },
      { name: 'Front bag visible', layerNames: ['Backpack'], directions: ['down'], tags: ['water'] },
      { name: 'Profile shoes', layerNames: ['Far boot', 'Near boot'], directions: ['left', 'right'], tags: ['walk'] },
    ], stableColorLayers: ['Tunic'], fragments: {},
  } }
  const qa = run('quality.audit_animation', args).validation.anatomy
  assert.equal(qa.framesChecked, 104)
  assert.equal(qa.framesNotComparable, 0)
  assert.deepEqual(qa.parts.map(x => x.belowThreshold), [3, 82, 3, 0])
  assert.deepEqual(qa.parts[0].examples.map(f => [f.direction, f.position, f.layers.find(l => !l.visiblePixels).state]),
    [['down', 3, 'occluded'], ['up', 0, 'occluded'], ['up', 4, 'occluded']])
  assert.ok(qa.parts[0].examples.every(f => f.layers.every(l => l.sourcePixels === 17 && l.placedPixels === 17)))
  assert.equal(qa.color.candidates, 0)
  assert.deepEqual(qa.fragments.examples.map(f => [f.direction, f.tag, f.position]), [['left', 'water', 2], ['left', 'water', 3]])
  assert.ok(qa.fragments.examples.every(f => f.fragments.every(c => c.layers[0].layerName === 'Watering can')))
  assert.equal(engine.store.row(projectId).version, version)
})

test('real frozen V3 worker: all 104 frames meet explicit layer expectations and source stays unchanged', t => {
  const { run, engine } = fixture(t)
  const read = n => readFileSync(new URL('../sample/character-anatomy-walk-pro/motion/' + n, import.meta.url))
  const proof = JSON.parse(read('proof.json')), source = read('worker-motion.spriteforge')
  const projectId = run('project.import_file', { data: source.toString('base64') }).id
  const version = engine.store.row(projectId).version, before = structuredClone(engine.store.load(projectId).p)
  const validation = run('quality.audit_animation', { projectId, assetId: proof.group.down, linkedSet: true,
    tags: ['idle', 'walk', 'water', 'run'], anatomy: { parts: [
      { name: 'Axial shoe pair', layerNames: ['Far boot', 'Near boot'], directions: ['down', 'up'], tags: ['walk'], minVisibleLayers: 2 },
      { name: 'Any thigh', layerNames: ['Far thigh', 'Near thigh'] },
      { name: 'Front bag visible', layerNames: ['Backpack'], directions: ['down'], tags: ['water'] },
      { name: 'Profile shoes', layerNames: ['Far boot', 'Near boot'], directions: ['left', 'right'], tags: ['walk'] },
      { name: 'Every boot', layerNames: ['Far boot', 'Near boot'], minVisibleLayers: 2 },
      { name: 'Tool active', layerNames: ['Watering can'], tags: ['water'] },
      { name: 'Tool inactive', layerNames: ['Watering can'], tags: ['idle', 'walk', 'run'], minVisibleLayers: 0, minVisiblePixels: 0 },
    ], stableColorLayers: ['Tunic'], fragments: {} } }).validation
  const qa = validation.anatomy
  assert.equal(validation.visual, 'Human Review Required')
  assert.equal(qa.framesChecked, 104)
  assert.equal(qa.framesNotComparable, 0)
  assert.deepEqual(qa.parts.map(x => [x.framesChecked, x.belowThreshold, x.minObservedVisibleLayers, x.minObservedVisiblePixels]), [
    [16, 0, 2, 32], [104, 0, 1, 3], [6, 0, 1, 24], [16, 0, 2, 27], [104, 0, 2, 24], [24, 0, 1, 34], [80, 0, 0, 0],
  ])
  assert.equal(qa.parts[5].layerStates[0]['partly-occluded'], 24)
  assert.equal(qa.parts[6].layerStates[0].hidden, 80)
  assert.equal(qa.color.candidates, 0)
  assert.equal(qa.fragments.framesWithCandidates, 0)
  assert.equal(engine.store.row(projectId).version, version)
  assert.deepEqual(engine.store.load(projectId).p, before)
  assert.deepEqual(read('worker-motion.spriteforge'), source)
})

test('anatomy review native PNG and full evidence agree in SDK, CLI, REST and compact lean MCP', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'sf-anatomy-')), database = join(dir, 'test.sqlite')
  const { run, engine } = fixture(t, database), { assetId } = actor(run)
  const args = { assetId, anatomy: { parts: [boots], fragments: {} }, preview: { tag: 'Idle', positions: [0], cellSize: 16 } }
  const expected = run('quality.audit_animation', args)
  const sdk = studio({ database }), env = { ...process.env, SPRITEFORGE_DB: database }
  const client = new Client({ name: 'anatomy-qa', version: '1' })
  let server
  try {
    const version = engine.store.row('woodland').version
    assert.deepEqual((await sdk.call('quality.audit_animation', args)).result, expected)
    const cli = spawnSync(process.execPath, ['cli.js', 'quality.audit_animation', JSON.stringify(args)], { env, encoding: 'utf8' })
    assert.equal(cli.status, 0, cli.stderr)
    assert.deepEqual(JSON.parse(cli.stdout).result, expected)
    server = await testServer(database)
    const res = await fetch(server.url + '/api/call', { method: 'POST', headers: { 'content-type': 'application/json', connection: 'close' },
      body: JSON.stringify({ tool: 'quality.audit_animation', args }) })
    assert.equal(res.status, 200)
    assert.deepEqual((await res.json()).result, expected)
    await client.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact', '--lean'], env }))
    const m = await client.callTool({ name: 'system.invoke', arguments: { tool: 'quality.audit_animation', args } })
    assert.ok(m.structuredContent.ok)
    const image = m.content.find(c => c.type === 'image')
    assert.deepEqual({ ...m.structuredContent.result, data: image.data }, expected)
    const lean = JSON.parse(m.content.find(c => c.type === 'text').text).result.validation.anatomy
    assert.equal(lean.framesChecked, 1)
    assert.equal(lean.parts[0].belowThreshold, 0)
    assert.equal(lean.fragmentFrames, 1)
    assert.equal(engine.store.row('woodland').version, version)
  } finally {
    await client.close(); await server?.stop(); await sdk.close(); engine.store.db.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})
