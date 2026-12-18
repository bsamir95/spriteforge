import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'

const setup = (t) => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const call = (tool, args = {}) => {
    const r = engine.call(tool, args)
    assert.ok(r.ok, JSON.stringify(r.error))
    return r.result
  }
  const { assetId } = call('asset.create', { name: 'Timeline fixture', width: 16, height: 16 })
  const edit = (tool, args) => call(tool, { assetId, ...args })
  for (let index = 0; index < 3; index++) edit('timeline.frame', { index, action: 'duplicate' })
  const inspect = () => edit('asset.inspect').asset
  return { engine, edit, inspect, assetId }
}

test('discrete selection edits and duplicates stay atomic, preserve clip order and undo as one operation', (t) => {
  const { edit, inspect, engine, assetId } = setup(t)
  for (let index = 0; index < 4; index++) edit('timeline.frame', { index, action: 'update', tag: 'Walk', event: 'f' + index })
  edit('timeline.clip', { tag: 'Walk', direction: 'right', loop: true, order: [3, 1, 0, 2] })
  const before = inspect()
  assert.equal(engine.call('timeline.selection', { assetId, indices: [0, 0], operation: 'delete' }).ok, false)
  assert.equal(engine.call('timeline.selection', { assetId, indices: [0, 1, 2, 3], operation: 'delete' }).ok, false)
  assert.equal(engine.call('timeline.selection', { assetId, indices: [4], operation: 'duplicate' }).ok, false)
  assert.deepEqual(inspect().frames, before.frames)
  const changed = edit('timeline.selection', { indices: [2, 0], operation: 'update', duration: 410 })
  assert.deepEqual(changed.indices, [0, 2])
  const edited = inspect()
  assert.deepEqual(edited.frames.map((frame) => frame.duration), [410, before.frames[1].duration, 410, before.frames[3].duration])
  assert.deepEqual(edited.clips, before.clips)
  const copy = edit('timeline.selection', { indices: [0, 2], operation: 'duplicate' })
  assert.deepEqual(copy.indices, [1, 4])
  assert.deepEqual(inspect().frames.map((frame) => frame.event), ['f0', 'f0', 'f1', 'f2', 'f2', 'f3'])
  assert.deepEqual(inspect().clips[0].order, [5, 2, 0, 3, 1, 4])
  assert.ok(engine.call('history.undo').ok)
  assert.deepEqual(inspect().frames, edited.frames)
  edit('timeline.selection', { indices: [3, 1], operation: 'delete' })
  assert.deepEqual(inspect().frames.map((frame) => frame.event), ['f0', 'f2'])
  assert.deepEqual(inspect().clips[0].order, [0, 1])
})

test('copying a pose onto multiple frames never copies cel pixels, duration, events or tags', (t) => {
  const { edit, inspect } = setup(t)
  const layerId = inspect().layers[0].id
  edit('skeleton.add_bone', { boneId: 'root', offset: [8, 8] })
  edit('skeleton.bind_layer', { layerId, boneId: 'root', pivot: [8, 8] })
  edit('skeleton.pose', { index: 0, boneId: 'root', x: 2, y: 1, degrees: 12 })
  edit('draw.set_pixel', { layerId, frame: 1, x: 3, y: 5, color: '#fa6040' })
  edit('timeline.frame', { index: 1, action: 'update', duration: 600, event: 'tap', tag: 'Gesture' })
  const before = inspect().frames
  assert.deepEqual(edit('timeline.selection', { indices: [1, 3], operation: 'apply-pose', source: 0 }).indices, [1, 3])
  const frames = inspect().frames
  for (const index of [1, 3]) assert.deepEqual(frames[index], { ...before[index], bonePose: before[0].bonePose })
  assert.deepEqual(frames[0], before[0])
  assert.deepEqual(frames[2], before[2])
})

test('custom easing uses authored elapsed time and preserves cel pixels and endpoint keys', (t) => {
  const { edit, inspect } = setup(t)
  const layerId = inspect().layers[0].id
  edit('timeline.keyframe', { index: 0, layerId, x: 0, y: 2, opacity: 1 })
  edit('timeline.keyframe', { index: 3, layerId, x: 12, y: 8, opacity: 0.4 })
  edit('timeline.frame', { index: 0, action: 'update', duration: 100 })
  edit('timeline.frame', { index: 1, action: 'update', duration: 400 })
  edit('timeline.frame', { index: 2, action: 'update', duration: 700 })
  edit('draw.set_pixel', { layerId, frame: 1, x: 0, y: 0, color: '#ffaa00' })
  const before = inspect().frames
  edit('timeline.ease_layer', { layerId, start: 0, end: 3, curve: [0, 0, 1, 1] })
  const linear = inspect().frames
  assert.deepEqual(linear[0], before[0])
  assert.deepEqual(linear[3], before[3])
  assert.equal(linear[1].overrides[layerId].cel, true)
  assert.equal(linear[1].overrides[layerId].x, 1)
  assert.equal(linear[2].overrides[layerId].x, 5)
  assert.equal(linear[2].overrides[layerId].y, 5)
  assert.ok(Math.abs(linear[2].overrides[layerId].opacity - 0.75) < 1e-7)
  edit('timeline.ease_layer', { layerId, start: 0, end: 3, curve: [0.42, 0, 1, 1] })
  const easing = inspect().frames
  assert.ok(easing[2].overrides[layerId].x < linear[2].overrides[layerId].x)
  assert.equal(easing[1].overrides[layerId].cel, true)
})
