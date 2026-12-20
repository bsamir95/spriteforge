import assert from 'node:assert/strict'
import test from 'node:test'
import { writeFileSync } from 'node:fs'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { clipOrder } from '../core/clips.js'
import { decode, get } from '../core/raster.js'
import { skeletonContacts } from '../core/skeleton.js'

const source = { name: 'Orc', motion: 'modular-study', facing: 'all', archetype: 'orc', actionPack: 'extended', scale: 1 }
function recipe(assetId) {
  return { assetId, name: 'Ridge Orc', tag: 'walk', position: 2,
    palettes: [
      ['Tide', '#24475f', '#40748c', '#78b2bb'],
      ['Ember', '#673038', '#ae4c40', '#df8870'],
      ['Moss', '#384e32', '#5b7547', '#a0ae69'],
    ].map(([name, ...ramp]) => ({ name, layers: ['Tunic', 'Near upper sleeve', 'Far upper sleeve'],
      mapping: ['#644220', '#846240', '#b79573'].map((from, i) => ({ from, to: ramp[i] })) })),
    equipment: [
      { name: 'Scout', layers: [{ name: 'Orc pauldrons', visible: false }, { name: 'Backpack', visible: true }] },
      { name: 'Guard', layers: [{ name: 'Orc pauldrons', visible: true }, { name: 'Backpack', visible: false }] },
    ],
  }
}
const samePixels = (a, b) => assert.deepEqual(a.data, b.data)
test('Orc matrix shows six distinct four-view walk kits and saves all in one undo', (t) => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const run = (tool, args) => {
    const result = engine.call(tool, args)
    assert.ok(result.ok, tool + ': ' + result.error?.message)
    return result
  }
  const state = () => engine.store.load('woodland').p
  const { assetId, directionSet } = run('generator.create_character', source).result
  const original = state(), version = engine.store.row('woodland').version
  const args = recipe(assetId)
  const { result: preview } = run('character.preview_variants', args)
  assert.deepEqual(state(), original)
  assert.equal(engine.store.row('woodland').version, version)
  assert.equal(preview.count, 6)
  assert.equal(preview.validation.framesChecked, 192)
  assert.deepEqual(preview.directions, ['down', 'left', 'right', 'up'])
  assert.equal(preview.items.every(({ assetId, directionSet }) => !assetId && !directionSet), true)
  const { data } = preview
  const raw = Buffer.from(data, 'base64')
  const board = decode(raw)
  assert.deepEqual([board.w, board.h], [128, 192])
  if (process.env.SPRITEFORGE_VARIANT_PROOF) writeFileSync(process.env.SPRITEFORGE_VARIANT_PROOF, raw)
  const reviewed = { ...args, expectedVersion: version, reviewToken: preview.reviewToken }
  const rejected = engine.call('character.create_variants', { ...reviewed, position: 3 })
  assert.equal(rejected.error?.code, 'CONFLICT')
  assert.equal(engine.call('character.create_variants', { ...reviewed, expectedVersion: version - 1 }).error?.code, 'CONFLICT')
  const duplicate = structuredClone(args)
  duplicate.equipment[1].layers = duplicate.equipment[0].layers
  assert.equal(engine.call('character.preview_variants', duplicate).error?.code, 'DUPLICATE_VARIANT')
  const missing = structuredClone(args)
  missing.equipment[1].layers.push({ name: 'Missing shoulders', visible: false })
  assert.equal(engine.call('character.preview_variants', missing).ok, false)
  assert.deepEqual(state(), original)
  assert.equal(engine.store.row('woodland').version, version)
  const render = engine.store.render
  let fourth = false
  engine.store.render = function (a, ...args) {
    if (a.name === 'Ridge Orc · Ember · Guard · Front') {
      fourth = true
      throw new Error('Simulated late variant rendering failure')
    }
    return render.call(this, a, ...args)
  }
  try {
    assert.match(engine.call('character.create_variants', reviewed).error?.message, /late variant/)
    assert.equal(fourth, true)
  } finally { engine.store.render = render }
  assert.deepEqual(state(), original)
  assert.equal(engine.store.row('woodland').version, version)
  const saved = run('character.create_variants', reviewed)
  assert.equal(saved.version, version + 1)
  assert.equal(saved.result.assetIds.length, 24)
  assert.equal(new Set(saved.result.assetIds).size, 24)
  const current = state()
  for (const id of Object.values(directionSet.members)) assert.deepEqual(current.assets[id], original.assets[id])
  for (const [row, item] of saved.result.items.entries()) {
    assert.deepEqual(item.views, preview.items[row].views)
    for (const [col, direction] of preview.directions.entries()) {
      const base = original.assets[directionSet.members[direction]]
      const variant = current.assets[item.directionSet.members[direction]]
      const order = clipOrder(variant, 'walk')
      assert.deepEqual(order, clipOrder(base, 'walk'))
      assert.deepEqual(variant.anchor, base.anchor)
      for (const index of order) {
        assert.equal(variant.frames[index].duration, base.frames[index].duration)
        assert.deepEqual(skeletonContacts(variant.skeleton, variant.frames[index]), skeletonContacts(base.skeleton, base.frames[index]))
        const footLayer = variant.layers.find(({ name }) => name === 'Near boot').id
        samePixels(engine.store.render(variant, index, footLayer), engine.store.render(base, index, footLayer))
      }
      const crop = engine.store.render(variant, order[args.position])
      for (let y = 0; y < crop.h; y++) for (let x = 0; x < crop.w; x++)
        assert.deepEqual(get(board, col * crop.w + x, row * crop.h + y), get(crop, x, y))
    }
  }
  assert.equal(engine.call('character.create_variants', reviewed).error?.code, 'CONFLICT')
  run('history.undo')
  assert.deepEqual(state(), original)
  run('history.redo')
  assert.deepEqual(state(), current)
})

test('compact lean MCP previews and commits the same native Orc matrix', async () => {
  const client = new Client({ name: 'variant-matrix-test', version: '1' })
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact', '--lean'],
    env: { PATH: process.env.PATH, SPRITEFORGE_DB: ':memory:' } }))
  try {
    const call = (tool, args, expectedVersion) => client.callTool({
      name: 'system.invoke', arguments: { tool, args, ...(expectedVersion ? { expectedVersion } : {}) },
    })
    const { structuredContent: generated } = await call('generator.create_character', source)
    assert.equal(generated.ok, true)
    const args = recipe(generated.result.assetId)
    const { structuredContent: preview, content } = await call('character.preview_variants', args)
    assert.ok(preview.ok, preview.error?.message)
    assert.equal(preview.version, generated.version)
    assert.equal(content.filter(({ type }) => type === 'image').length, 1)
    assert.equal(preview.result.count, 6)
    assert.match(preview.result.reviewToken, /^[0-9a-f]{64}$/)
    const { structuredContent: saved } = await call('character.create_variants',
      { ...args, reviewToken: preview.result.reviewToken }, preview.version)
    assert.ok(saved.ok, saved.error?.message)
    assert.equal(saved.version, preview.version + 1)
    assert.equal(saved.result.assetIds.length, 24)
    assert.deepEqual(saved.result.items.map(({ views }) => views), preview.result.items.map(({ views }) => views))
  } finally { await client.close() }
})
