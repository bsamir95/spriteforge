import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'

test('bone curve previews authored milliseconds read-only, preserves keyed channels, and undoes atomically', (t) => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const raw = (tool, args) => engine.call(tool, args)
  const call = (tool, args) => {
    const r = raw(tool, args)
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  const { assetId } = call('asset.create', { name: 'Bone curve fixture', width: 16, height: 16 })
  const edit = (tool, args) => call(tool, { assetId, ...args })
  const read = () => edit('asset.inspect').asset
  const layerId = read().layers[0].id
  for (let index = 0; index < 4; index++) edit('timeline.frame', { index, action: 'duplicate' })
  edit('skeleton.add_bone', { boneId: 'root', offset: [8, 8] })
  edit('skeleton.add_bone', { boneId: 'arm', parentId: 'root', offset: [3, 0] })
  for (const [index, degrees] of [[0, 0], [2, 55], [4, 100]])
    edit('skeleton.pose', { index, boneId: 'root', x: 5 - index, y: 3, degrees })
  edit('skeleton.pose', { index: 1, boneId: 'arm', x: 1, y: 3, degrees: 12 })
  edit('skeleton.rotation_limits', { boneId: 'root', limits: { min: -10, max: 65 } })
  ;[100, 300, 250, 350].forEach((duration, index) => edit('timeline.frame', { index, action: 'update', duration, event: 'event-' + index }))
  edit('draw.set_pixel', { layerId, frame: 1, x: 3, y: 5, color: '#fa6040' })
  const before = read().frames
  const version = engine.store.row('woodland').version
  const args = { boneId: 'root', channel: 'degrees', start: 0, end: 4, curve: [0, 0, 1, 1] }
  const plan = edit('timeline.preview_bone_curve', args)
  assert.equal(engine.store.row('woodland').version, version)
  assert.deepEqual(plan.points.map(({ time, value }) => [time, Math.round(value * 100) / 100]), [
    [0, 0], [100, 13.75], [400, 55], [650, 73.75], [1000, 100],
  ])
  assert.deepEqual(plan.limitedFrames, [3, 4])
  assert.deepEqual(read().frames, before)
  assert.equal(raw('timeline.ease_bone', { assetId, ...args, start: 1 }).ok, false)
  assert.equal(engine.store.row('woodland').version, version)
  edit('timeline.ease_bone', args)
  let actual = read().frames
  for (const index of [0, 2, 4]) assert.deepEqual(actual[index], before[index])
  assert.deepEqual(actual[1], { ...before[1], bonePose: { ...before[1].bonePose, root: { degrees: plan.points[1].value } } })
  assert.ok(raw('history.undo').ok)
  assert.deepEqual(read().frames, before)
  assert.equal(edit('timeline.ease_bone', { ...args, replace: true }).writes, 3)
  actual = read().frames
  assert.ok(Math.abs(actual[2].bonePose.root.degrees - 40) < 1e-5)
  assert.equal(actual[2].bonePose.root.x, 3)
  edit('timeline.ease_bone', { ...args, channel: 'x', replace: true })
  assert.ok(Math.abs(read().frames[2].bonePose.root.x - 3.4) < 1e-6)
  assert.equal(read().frames[2].bonePose.root.degrees, actual[2].bonePose.root.degrees)
})
