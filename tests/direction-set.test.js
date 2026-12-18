import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { decode, region } from '../core/raster.js'

test('four-direction master variants and sheet export retain aligned clips and atomic appearance edits', () => {
  const engine = new Engine(':memory:')
  const run = (tool, args = {}) => {
    const response = engine.call(tool, args)
    assert.ok(response.ok, `${tool}: ${response.error?.message}`)
    return response.result
  }
  const raw = (id, projectId = 'woodland') => engine.store.load(projectId).p.assets[id]
  const directions = ['down', 'left', 'right', 'up']
  try {
    const master = run('generator.create_character', { name: 'Master', motion: 'modular-study', facing: 'all', handProp: 'lantern' })
    const wardrobe = run('generator.create_character', { name: 'Wardrobe', motion: 'modular-study', facing: 'all',
      character: 'orchard-keeper', hairstyle: 'long', outfit: '#8c4960', handProp: 'parcel' })
    assert.deepEqual(Object.keys(master.directionSet.members), directions)
    assert.equal(master.assets.length, 4)
    const variant = run('character.duplicate_direction_set', { assetId: master.assetId, name: 'Variant' })
    const original = variant.assets.map(({ id }) => raw(id))
    const lock = original[2].layers.find(({ name }) => name === 'Hair').id
    run('layer.update', { assetId: original[2].id, layerId: lock, patch: { locked: true } })
    const before = variant.assets.map(({ id }) => raw(id))
    const denied = engine.call('character.swap_direction_set', { assetId: variant.assetId, sourceAssetId: wardrobe.assetId, slots: ['outfit', 'hair'] })
    assert.equal(denied.ok, false)
    assert.deepEqual(variant.assets.map(({ id }) => raw(id)), before)
    run('layer.update', { assetId: original[2].id, layerId: lock, patch: { locked: false } })
    run('character.swap_direction_set', { assetId: variant.assetId, sourceAssetId: wardrobe.assetId, slots: ['outfit', 'hair', 'prop'] })
    const changed = variant.assets.map(({ id }) => raw(id))
    for (const [index, a] of changed.entries()) {
      assert.deepEqual(a.frames, original[index].frames)
      assert.deepEqual(a.skeleton, original[index].skeleton)
      const tunic = a.layers.find(({ name }) => name === 'Tunic')
      const donor = raw(wardrobe.directionSet.members[a.generator.facing]).layers.find(({ name }) => name === 'Tunic')
      assert.equal(tunic.pixels, donor.pixels)
    }
    run('character.map_hair_direction_set', { assetId: variant.assetId, mapping: [{ from: '#895039', to: '#6a4f8d' }] })
    run('character.secondary_direction_set', { assetId: variant.assetId, hair: 110, coat: 85, scarf: 100 })
    const compact = run('character.retarget_direction_set', { assetId: variant.assetId, shape: 'compact', name: 'Compact' })
    assert.ok(compact.assets.every((a) => a.generator.bodyShape === 'compact'))
    const { data, metadata } = run('character.export_direction_set', { assetId: variant.assetId, tags: ['idle', 'walk'], columns: 12 })
    const files = unzipSync(Buffer.from(data, 'base64')), sheet = decode(Buffer.from(files['sheet.png']))
    assert.deepEqual(JSON.parse(Buffer.from(files['animations.json']).toString()), metadata)
    assert.deepEqual(metadata.size, [384, 128])
    assert.equal(metadata.frames.length, 48)
    for (const entry of metadata.frames) {
      assert.deepEqual(region(sheet, ...entry.rect), engine.store.render(raw(entry.assetId), entry.index))
    }
    const broken = run('asset.duplicate', { assetId: variant.assetId })
    assert.equal(engine.call('character.export_direction_set', { assetId: broken.assetId }).ok, false)
    const imported = run('project.import_file', { data: run('project.export_file').data })
    const again = run('character.export_direction_set', { projectId: imported.id, assetId: variant.assetId, tags: ['idle', 'walk'], columns: 12 })
    assert.deepEqual(unzipSync(Buffer.from(again.data, 'base64')), files)
  } finally {
    engine.store.db.close()
  }
})

test('directional sheets preserve independently edited animation timing, events and frame order', () => {
  const engine = new Engine(':memory:')
  const run = (tool, args) => {
    const response = engine.call(tool, args)
    assert.ok(response.ok, response.error?.message)
    return response.result
  }
  try {
    const master = run('generator.create_character', { name: 'Walk', motion: 'modular-study', facing: 'all' })
    const assetId = master.directionSet.members.left
    const raw = engine.store.load('woodland').p.assets[assetId]
    const natural = raw.frames.flatMap((frame, index) => frame.tag === 'walk' ? [index] : [])
    const order = [...natural].reverse().concat(natural.at(-1))
    run('timeline.frame', { assetId, index: order[0], action: 'update', duration: 150, event: 'step-left' })
    run('timeline.clip', { assetId, tag: 'walk', direction: 'left', loop: false, order })
    const { data, metadata } = run('character.export_direction_set', {
      assetId: master.assetId, tags: ['walk'], columns: natural.length,
    })
    const files = unzipSync(Buffer.from(data, 'base64'))
    const sheet = decode(Buffer.from(files['sheet.png']))
    assert.equal(metadata.rowsPerDirection, 2)
    const left = metadata.clips.find((clip) => clip.direction === 'left')
    const right = metadata.clips.find((clip) => clip.direction === 'right')
    const frames = left.frames.map((index) => metadata.frames[index])
    assert.deepEqual(frames.map((frame) => frame.index), order)
    assert.equal(left.loop, false)
    assert.equal(right.loop, true)
    assert.equal(right.frames.length, natural.length)
    assert.equal(frames[0].duration, 150)
    assert.equal(frames[0].event, 'step-left')
    assert.equal(frames[0].rect[1], 2 * raw.height)
    assert.equal(frames.at(-1).rect[1], 3 * raw.height)
    assert.deepEqual(region(sheet, ...frames[0].rect), engine.store.render(raw, order[0]))
    assert.ok(region(sheet, 0, raw.height, raw.width, raw.height).data.every((value) => value === 0))
  } finally {
    engine.store.db.close()
  }
})
