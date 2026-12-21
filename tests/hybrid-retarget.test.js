import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine } from '../core/index.js'
import { framePlacements } from '../core/layer-placement.js'
import { get } from '../core/raster.js'
import { skeletonPixel, skeletonToWorld } from '../core/skeleton.js'

test('retargeted farmer keeps a skipped painted pixel and erasure while preserving the original walk', (t) => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const call = (tool, args = {}) => {
    const r = engine.call(tool, args)
    assert.ok(r.ok, tool + ': ' + r.error?.message)
    return r.result
  }
  const { assetId } = call('generator.create_character', { motion: 'modular-study', archetype: 'farmer', facing: 'right' })
  const read = id => engine.store.load('woodland').p.assets[id]
  const { layers, frames } = read(assetId)
  const layer = layers.find(({ name }) => name === 'Tunic')
  const walk = frames.flatMap(({ tag }, i) => tag === 'walk' ? [i] : [])
  const index = walk[2]
  const placement = framePlacements(read(assetId), frames[index], layer)[0]
  assert.ok(placement.bone)
  const toWorld = (x, y) => skeletonPixel(...skeletonToWorld(placement.bone, x + placement.x, y + placement.y))
  // Neither (13,17) nor (19,18) is sampled by this body ratio.
  const ink = '#f7c453'
  call('draw.stroke', { assetId, layerId: layer.id, frame: index, kind: 'pencil', color: ink, points: [toWorld(13,17)] })
  call('draw.stroke', { assetId, layerId: layer.id, frame: index, kind: 'eraser', points: [toWorld(19,18)] })
  const original = read(assetId)
  const sourceArt = engine.store.pixels(original, original.frames[index].overrides[layer.id].pixels)
  assert.deepEqual(get(sourceArt, 13, 17), [247,196,83,255])
  assert.equal(get(sourceArt, 19, 18)[3], 0)
  assert.deepEqual(get(engine.store.pixels(original, layer.pixels), 13, 17), [155,109,67,255])
  const { assetId: variantId } = call('skeleton.retarget_dimensions',
    { assetId, name: 'Compact farmer', scaleX: .82, scaleY: .82 })
  assert.deepEqual(read(assetId), original)
  const variant = read(variantId)
  const base = engine.store.pixels(variant, variant.layers.find(({ id }) => id === layer.id).pixels)
  const cel = engine.store.pixels(variant, variant.frames[index].overrides[layer.id].pixels)
  assert.notDeepEqual(get(base, 14, 19), [247,196,83,255])
  assert.deepEqual(get(cel, 14, 19), [247,196,83,255])
  assert.equal(get(base, 18, 20)[3], 255)
  assert.equal(get(cel, 18, 20)[3], 0)
  assert.deepEqual(variant.anchor, original.anchor)
  for (const i of walk) {
    assert.equal(variant.frames[i].duration, original.frames[i].duration)
    assert.equal(variant.frames[i].event, original.frames[i].event)
    assert.ok(call('skeleton.inspect_pose', { assetId: variantId, index: i }).contacts.every(({ error }) => error < 1e-5))
  }
  assert.equal(call('timeline.preview_cel', { assetId: variantId, layerId: layer.id, index }).hasOverride, true)
  const reopened = call('project.import_file', { data: call('project.export_file').data }).id
  assert.deepEqual(engine.store.load(reopened).p.assets[variantId].frames, variant.frames)
  call('timeline.cel', { assetId: variantId, layerId: layer.id, index, op: 'reset' })
  assert.equal(read(variantId).frames[index].overrides[layer.id]?.pixels, undefined)
  assert.deepEqual(read(variantId).frames[index].bonePose, variant.frames[index].bonePose)
})
