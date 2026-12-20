import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bitmap, decode, get, png, region, set } from '../core/raster.js'

const directions = ['down', 'left', 'right', 'up']
const blank = { kind: 'blank' }
function fixture(t) {
  const e = new Engine(':memory:')
  t.after(() => e.store.db.close())
  const load = () => e.store.load('woodland').p.assets
  const run = (name, args) => {
    const r = e.call(name, args)
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  return { e, load, run }
}

test('custom character keeps originals, previews atomically and exports four unrigged views', (t) => {
  const { e, load, run } = fixture(t)
  const { assetId } = run('asset.create', { name: 'Front source', width: 32, height: 32 })
  run('draw.set_pixel', { assetId, x: 12, y: 20, color: '#31a67b' })
  run('timeline.frame', { assetId, index: 0, action: 'update', duration: 235, event: 'contact' })
  const art = bitmap(32, 32)
  set(art, 13, 20, [165, 54, 12, 255])
  const pngData = png(art).toString('base64')
  const args = { name: 'My humanoid', views: { down: { kind: 'asset', assetId }, left: { kind: 'png', png: pngData }, right: blank, up: blank } }
  const before = load(), version = e.store.row('woodland').version
  const draft = run('character.preview_direction_set', args)
  assert.equal(e.store.row('woodland').version, version)
  assert.deepEqual(load(), before)
  assert.deepEqual(draft.diagnostics.commonClips, ['Idle'])
  assert.equal(draft.diagnostics.distinctArtwork, 2)
  assert.deepEqual(draft.diagnostics.views.map(({ artwork })=>artwork), ['distinct','distinct','blank','blank'])
  const repeated = run('character.preview_direction_set', { ...args, views: { ...args.views,
    right: { kind:'png', png:pngData }, up: { kind:'png', png:png(bitmap(32,32)).toString('base64') } } })
  assert.equal(repeated.diagnostics.distinctArtwork, 2)
  assert.deepEqual(repeated.diagnostics.views.map(({ artwork })=>artwork), ['distinct','distinct','duplicate','empty'])
  assert.equal(repeated.diagnostics.views[2].duplicateOf, 'left')
  const preview = decode(Buffer.from(draft.data, 'base64'))
  assert.deepEqual([preview.w, preview.h], [128, 32])
  assert.deepEqual(get(preview, 45, 20), [165, 54, 12, 255])
  assert.equal(e.call('character.create_direction_set', { ...args, height: 33 }).ok, false)
  assert.equal(e.call('character.create_direction_set', { ...args, views: { ...args.views, up: args.views.down } }).ok, false)
  assert.deepEqual(load(), before)
  const created = run('character.create_direction_set', { ...args, expectedVersion: version })
  assert.deepEqual(Object.keys(created.directionSet.members), directions)
  assert.deepEqual(load()[assetId], before[assetId])
  const raw = load()
  const { data, metadata } = run('character.export_direction_set', { assetId: created.directionSet.members.up })
  assert.deepEqual(metadata.frames.map(({ direction }) => direction), directions)
  assert.equal(metadata.frames[0].duration, 235)
  assert.equal(metadata.frames[0].event, 'contact')
  const sheet = decode(Buffer.from(unzipSync(Buffer.from(data, 'base64'))['sheet.png']))
  for (const frame of metadata.frames) {
    assert.deepEqual(region(sheet, ...frame.rect), e.store.render(raw[frame.assetId], frame.index))
  }
  const godot = run('export.engine', { ids: Object.values(created.directionSet.members), engine: 'godot' })
  assert.deepEqual(godot.metadata.clips.map(({ direction }) => direction), directions)
  const copy = run('character.duplicate_direction_set', { assetId: created.assetId, name: 'My variant' })
  assert.notEqual(copy.directionSet.id, created.directionSet.id)
  const restored = run('project.import_file', { data: run('project.export_file').data })
  assert.deepEqual(run('character.export_direction_set', { projectId: restored.id, assetId: created.assetId }).metadata, metadata)
})

test('rig template maps custom layer IDs without changing the master or copying tool cels', (t) => {
  const { e, load, run } = fixture(t)
  const template = run('generator.create_character', { motion: 'modular-study', facing: 'all' })
  const views = Object.fromEntries(directions.map((direction) => {
    const { assetId } = run('asset.create', { name: 'Painted ' + direction, width: 32, height: 32 })
    run('draw.set_pixel', { assetId, x: 16, y: 16 })
    const sourceLayer = load()[assetId].layers[0].id
    const donorLayer = load()[template.directionSet.members[direction]].layers.find(({ name }) => name === 'Tunic').id
    return [direction, { kind: 'asset', assetId, layerMap: { [sourceLayer]: donorLayer } }]
  }))
  const before = load()
  const args = { name: 'Custom armored sprite', views, templateId: template.assetId }
  const preview = run('character.preview_direction_set', args)
  assert.deepEqual(preview.diagnostics.commonClips, ['idle', 'walk'])
  assert.ok(preview.diagnostics.views.every((view) => view.boundLayers === 1 && !view.unboundLayers.length))
  assert.deepEqual(load(), before)
  const bad = { ...args, views: { ...views, up: { ...views.up, layerMap: { invalid: 'no-layer' } } } }
  assert.equal(e.call('character.create_direction_set', bad).ok, false)
  assert.deepEqual(load(), before)
  const result = run('character.create_direction_set', args)
  for (const [direction, id] of Object.entries(result.directionSet.members)) {
    const asset = load()[id]
    assert.deepEqual(asset.clips.map(({ tag }) => tag), ['idle', 'walk'])
    assert.ok(asset.clips.every((clip) => clip.direction === direction))
    assert.equal(asset.skeleton.bindings[0].boneId, 'torso')
    assert.equal(asset.frames.length, 12)
    assert.ok(asset.frames.every((frame) => !Object.keys(frame.overrides).length))
  }
  assert.equal(run('character.export_direction_set', { assetId: result.assetId }).metadata.frames.length, 48)
  const now = load()
  assert.deepEqual(Object.fromEntries(Object.keys(before).map((id) => [id, now[id]])), before)
})
