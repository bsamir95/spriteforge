import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { decode, get } from '../core/raster.js'

test('rotate attached hand and sword on a shared pivot without changing the source frame', () => {
  const e = new Engine(':memory:')
  function call(tool, args) {
    const r = e.call(tool, args)
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  try {
    const { assetId, asset } = call('asset.create', { name: 'Rig', width: 16, height: 16 })
    const hand = asset.layers[0].id
    call('draw.set_pixel', { assetId, layerId: hand, x: 8, y: 8, color: '#ff0000' })
    const sword = call('layer.create', { assetId, name: 'Sword' }).layerId
    call('draw.set_pixel', { assetId, layerId: sword, x: 8, y: 4, color: '#00ff00' })
    call('timeline.frame', { assetId, index: 0, action: 'duplicate' })
    call('timeline.rotate_group', {
      assetId,
      layerIds: [hand, sword],
      sourceFrame: 0,
      start: 1,
      end: 1,
      pivot: [8, 8],
      endAngle: 90,
    })
    const image = (frame) => decode(Buffer.from(call('render.preview', { assetId, frame }).data, 'base64'))
    assert.deepEqual(get(image(0), 8, 4), [0, 255, 0, 255])
    assert.deepEqual(get(image(1), 8, 8), [255, 0, 0, 255])
    assert.deepEqual(get(image(1), 12, 8), [0, 255, 0, 255])
    call('history.undo', {})
    assert.deepEqual(get(image(1), 8, 4), [0, 255, 0, 255])
  } finally {
    e.store.db.close()
  }
})

test('split selected pixels into a new layer across animation frames without changing the composite', () => {
  const e = new Engine(':memory:')
  function call(tool, args = {}) {
    const result = e.call(tool, args)
    assert.ok(result.ok, result.error?.message)
    return result.result
  }
  try {
    const { assetId, asset } = call('asset.create', { name: 'Split', width: 16, height: 16 })
    const layerId = asset.layers[0].id
    call('draw.stroke', {
      assetId,
      layerId,
      kind: 'rectangle',
      points: [
        [3, 3],
        [10, 10],
      ],
      filled: true,
      color: '#ff0000',
    })
    call('timeline.frame', { assetId, index: 0, action: 'duplicate' })
    call('timeline.keyframe', { assetId, layerId, index: 1, x: 1 })
    const render = (frame) => call('render.preview', { assetId, frame }).data
    const before = [render(0), render(1)]
    call('selection.create_mask', { assetId, mode: 'rectangle', x: 6, y: 3, width: 5, height: 8 })
    const split = call('layer.split_selection', { assetId, layerId, name: 'Right part' })
    assert.equal(split.asset.layers.length, 2)
    assert.deepEqual([render(0), render(1)], before)
    const part = decode(
      Buffer.from(call('render.preview', { assetId, frame: 0, layerId: split.layerId }).data, 'base64'),
    )
    assert.deepEqual(get(part, 7, 5), [255, 0, 0, 255])
    assert.deepEqual(get(part, 4, 5), [0, 0, 0, 0])
    call('history.undo')
    assert.equal(call('asset.inspect', { assetId }).asset.layers.length, 1)
    assert.deepEqual([render(0), render(1)], before)
  } finally {
    e.store.db.close()
  }
})

test('persistent joint moves edited weapon with its hand and survives project export', () => {
  const e = new Engine(':memory:')
  const call = (tool, args = {}) => {
    const r = e.call(tool, args)
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  try {
    const { assetId, asset } = call('asset.create', { name: 'Joint', width: 16, height: 16 })
    const hand = asset.layers[0].id
    call('draw.set_pixel', { assetId, layerId: hand, x: 8, y: 8, color: '#ff0000' })
    const sword = call('layer.create', { assetId, name: 'Sword' }).layerId
    call('draw.set_pixel', { assetId, layerId: sword, x: 8, y: 4, color: '#00ff00' })
    call('timeline.frame', { assetId, index: 0, action: 'duplicate' })
    const rig = call('rig.bind', { assetId, name: 'Arm', layerIds: [hand, sword], pivot: [8, 8] }).rig
    call('rig.pose', { assetId, rigId: rig.id, start: 1, end: 1, startAngle: 0, endAngle: 90 })
    const getImage = (projectId = 'woodland') =>
      decode(Buffer.from(call('render.preview', { projectId, assetId, frame: 1 }).data, 'base64'))
    assert.deepEqual(get(getImage(), 12, 8), [0, 255, 0, 255])
    call('draw.set_pixel', { assetId, layerId: sword, x: 8, y: 3, color: '#0000ff' })
    assert.deepEqual(get(getImage(), 13, 8), [0, 0, 255, 255])
    assert.equal(e.call('export.asset', { assetId, format: 'parts' }).ok, false)
    const saved = call('project.export_file')
    const copy = call('project.import_file', { data: saved.data })
    assert.deepEqual(getImage(copy.id), getImage())
    assert.equal(e.call('transform.resize', { assetId, width: 32, height: 16 }).ok, false)
    call('transform.resize', { assetId, width: 32, height: 32 })
    assert.deepEqual(call('asset.inspect', { assetId }).asset.rigs[0].pivot, [16, 16])
    call('rig.unbind', { assetId, rigId: rig.id })
    assert.deepEqual(get(getImage(), 16, 6), [0, 0, 255, 255])
  } finally {
    e.store.db.close()
  }
})
