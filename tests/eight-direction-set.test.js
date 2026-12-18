import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bitmap, decode, get, png, region, set } from '../core/raster.js'
import { characterDirections, eightCharacterDirections } from '../core/direction-set.js'

function fixture(t) {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const call = (tool, args) => {
    const response = engine.call(tool, args)
    assert.equal(response.ok, true, `${tool}: ${response.error?.message}`)
    return response.result
  }
  return { engine, call }
}

test('eight authored views preview in stable order and preserve artwork, formats and independent clips', (t) => {
  const { engine, call } = fixture(t)
  const redFor = (index) => 24 * index + 8
  const views = Object.fromEntries(eightCharacterDirections.map((direction, index) => {
    const image = bitmap(16, 16)
    set(image, 7, 6, [redFor(index), 65, 80, 255])
    return [direction, { kind: 'png', png: png(image).toString('base64') }]
  }))
  const args = { name: 'Directional sculptor', directionCount: 8, views }
  const project = () => engine.store.load('woodland').p
  const before = Object.keys(project().assets)
  const version = engine.store.row('woodland').version
  const preview = call('character.preview_direction_set', args)
  assert.equal(preview.diagnostics.previewColumns, 4)
  assert.deepEqual(preview.diagnostics.views.map(({ direction }) => direction), eightCharacterDirections)
  const shown = decode(Buffer.from(preview.data, 'base64'))
  assert.deepEqual([shown.w, shown.h], [64, 32])
  for (const [index] of eightCharacterDirections.entries()) {
    assert.deepEqual(get(shown, index % 4 * 16 + 7, Math.floor(index / 4) * 16 + 6), [redFor(index), 65, 80, 255])
  }
  assert.deepEqual(Object.keys(project().assets), before)
  assert.equal(engine.store.row('woodland').version, version)

  // Omit directionCount here: eight explicit views are sufficient to infer it.
  const created = call('character.create_direction_set', { name: args.name, views, expectedVersion: version })
  assert.deepEqual(Object.keys(created.directionSet.members), eightCharacterDirections)
  const diagonal = created.directionSet.members['up-right']
  assert.equal(project().assets[diagonal].clips[0].direction, 'up-right')
  call('timeline.frame', { assetId: diagonal, index: 0, action: 'duplicate' })
  call('timeline.frame', { assetId: diagonal, index: 1, action: 'update', duration: 177, event: 'pivot' })
  call('timeline.clip', { assetId: diagonal, tag: 'Idle', direction: 'up-right', loop: false, order: [1, 0] })
  call('asset.update', { assetId: diagonal, patch: { pivot: [.4, .65] } })
  call('game.frame_boxes', { assetId: diagonal, index: 1, hurtboxes: [{ name: 'body', x: 5, y: 3, width: 8, height: 12 }] })
  call('game.socket', { assetId: diagonal, name: 'item', point: [7, 8] })

  const exported = call('character.export_direction_set', { assetId: diagonal, tags: ['Idle'], columns: 1 })
  const files = unzipSync(Buffer.from(exported.data, 'base64'))
  assert.deepEqual(JSON.parse(Buffer.from(files['animations.json'])), exported.metadata)
  assert.deepEqual(exported.metadata.directions, eightCharacterDirections)
  assert.deepEqual(exported.metadata.size, [16, 256])
  assert.equal(exported.metadata.rowsPerDirection, 2)
  const diagonalClip = exported.metadata.clips.find((clip) => clip.direction === 'up-right')
  assert.equal(diagonalClip.loop, false)
  const [first, second] = diagonalClip.frames.map((index) => exported.metadata.frames[index])
  assert.equal(first.index, 1)
  assert.equal(first.duration, 177)
  assert.equal(first.event, 'pivot')
  assert.deepEqual(first.hurtboxes, [{ name: 'body', x: 5, y: 3, width: 8, height: 12 }])
  assert.deepEqual(first.sockets, [{ name: 'item', x: 7, y: 8, angle: 0 }])
  assert.deepEqual(first.pivot, [.4, .65])
  assert.equal(second.index, 0)
  const spriteSheet = decode(Buffer.from(files['sheet.png']))
  const raw = project().assets[diagonal]
  assert.deepEqual(region(spriteSheet, ...first.rect), engine.store.render(raw, 1))
  assert.ok(region(spriteSheet, 0, 16, 16, 16).data.every((value) => value === 0))

  const engineExport = call('export.engine', { engine: 'godot', ids: Object.values(created.directionSet.members) })
  const runtimeFiles = unzipSync(Buffer.from(engineExport.data, 'base64'))
  assert.deepEqual(JSON.parse(Buffer.from(runtimeFiles['animations.json'])).map(({ direction }) => direction), eightCharacterDirections)

  const duplicate = call('character.duplicate_direction_set', { assetId: diagonal, name: 'Copy' })
  assert.deepEqual(Object.keys(duplicate.directionSet.members), eightCharacterDirections)
  assert.equal(new Set([...Object.values(duplicate.directionSet.members), ...Object.values(created.directionSet.members)]).size, 16)
  assert.equal(project().assets[duplicate.directionSet.members['up-right']].clips[0].direction, 'up-right')

  const bundle = call('project.export_file', {})
  const restored = call('project.import_file', { data: bundle.data })
  const again = call('character.export_direction_set', { projectId: restored.id, assetId: diagonal, tags: ['Idle'], columns: 1 })
  assert.deepEqual(again.metadata, exported.metadata)
  assert.deepEqual(unzipSync(Buffer.from(again.data, 'base64')), files)
})

test('incomplete or incompatible directional sets fail without creating assets', (t) => {
  const { engine, call } = fixture(t)
  const cardinal = Object.fromEntries(characterDirections.map((direction) => [direction, { kind: 'blank' }]))
  const eight = Object.fromEntries(eightCharacterDirections.map((direction) => [direction, { kind: 'blank' }]))
  const stock = call('generator.create_character', { motion: 'modular-study', facing: 'all' })
  const arg = { name: 'Invalid test' }
  const count = () => Object.keys(engine.store.load('woodland').p.assets).length
  const original = count()
  for (const [extra, expected] of [
    [{ directionCount: 8, views: cardinal }, /Front-left view/],
    [{ views: { ...cardinal, 'down-right': { kind: 'blank' } } }, /Front-left view/],
    [{ directionCount: 4, views: eight }, /Remove the diagonal/],
    [{ directionCount: 8, views: eight, templateId: stock.assetId }, /diagonal rigs are not generated/],
  ]) {
    const response = engine.call('character.create_direction_set', { ...arg, ...extra })
    assert.equal(response.ok, false)
    assert.match(response.error.message, expected)
    assert.equal(count(), original)
  }
  assert.deepEqual(Object.keys(stock.directionSet.members), characterDirections)
})
