import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { decode, region } from '../core/raster.js'

test('hybrid cel preview and reset keep layer transforms and solved bone keys', (t) => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const run = (name, args) => {
    const r = engine.call(name, args)
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  const { assetId } = run('asset.create', { name: 'Hybrid regression', width: 16, height: 16 })
  const { layerId } = run('layer.create', { assetId, name: 'Sleeve' })
  run('skeleton.add_bone', { assetId, boneId: 'root', offset: [8, 8] })
  run('skeleton.bind_layer', { assetId, layerId, boneId: 'root', pivot: [8, 8] })
  run('skeleton.pose', { assetId, index: 0, boneId: 'root', degrees: 10 })
  run('timeline.keyframe', { assetId, layerId, index: 0, x: 3, y: 2, opacity: .65 })
  run('draw.set_pixel', { assetId, layerId, frame: 0, x: 5, y: 6, color: '#fa6040' })
  const asset = () => engine.store.load('woodland').p.assets[assetId]
  const version = engine.store.row('woodland').version
  const comparison = run('timeline.preview_cel', { assetId, layerId, index: 0 })
  const preview = decode(Buffer.from(comparison.data, 'base64'))
  assert.equal(engine.store.row('woodland').version, version)
  const before = asset()
  assert.deepEqual(region(preview, 0, 0, 16, 16), engine.store.render(before))
  run('timeline.cel', { assetId, layerId, index: 0, op: 'reset' })
  const after = asset()
  assert.deepEqual(after.frames[0].overrides[layerId], { x: 3, y: 2, opacity: .65 })
  assert.deepEqual(after.frames[0].bonePose, before.frames[0].bonePose)
  assert.deepEqual(region(preview, 16, 0, 16, 16), engine.store.render(after))
  run('history.undo', {})
  assert.deepEqual(asset().frames, before.frames)
  run('timeline.cel', { assetId, layerId, index: 0, op: 'reset-all' })
  assert.equal(asset().frames[0].overrides[layerId], undefined)
})

test('linked cels propagate pixel edits, preserve keys, and can be unlinked after reopening', (t) => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const run = (name, args) => {
    const r = engine.call(name, args)
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  const { assetId } = run('asset.create', { name: 'Linked character', width: 16, height: 16 })
  const { layerId } = run('layer.create', { assetId, name: 'Tunic' })
  run('timeline.frame', { assetId, index: 0, action: 'duplicate' })
  run('timeline.keyframe', { assetId, layerId, index: 1, x: 2, y: 1, opacity: .5 })
  run('timeline.cel', { assetId, layerId, index: 1, from: 0, op: 'link' })
  run('draw.set_pixel', { assetId, layerId, frame: 0, x: 6, y: 5, color: '#6490ff' })
  const restored = run('project.import_file', { data: run('project.export_file', {}).data })
  const info = () => engine.store.load(restored.id).p.assets[assetId].frames.map((f) => f.overrides[layerId])
  assert.equal(info()[0].pixels, info()[1].pixels)
  assert.ok(info()[0].celLink)
  assert.deepEqual(info()[1], { x: 2, y: 1, opacity: .5, pixels: info()[0].pixels, celLink: info()[0].celLink })
  run('timeline.cel', { projectId: restored.id, assetId, layerId, index: 1, op: 'unlink' })
  run('draw.set_pixel', { projectId: restored.id, assetId, layerId, frame: 0, x: 3, y: 3, color: '#ff6060' })
  assert.notEqual(info()[0].pixels, info()[1].pixels)
  run('timeline.cel', { projectId: restored.id, assetId, layerId, index: 1, op: 'clear' })
  assert.deepEqual({ ...info()[1], pixels: true }, { x: 2, y: 1, opacity: .5, pixels: true })
})
