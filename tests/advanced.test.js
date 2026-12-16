import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { decode, get } from '../core/raster.js'
import { unzipSync } from 'fflate'
const e = new Engine(':memory:')
function run(name, options) {
  const r = e.call(name, options)
  assert.ok(r.ok, name + ' ' + r.error?.message)
  return r.result
}
function image(ref) {
  return decode(Buffer.from(run('render.preview', ref).data, 'base64'))
}
const blank = () => ({ assetId: run('asset.create', { width: 32, height: 32, name: 'Test' }).assetId })
test('radial brush, soft mask and selection transforms', () => {
  const ref = blank()
  run('draw.stroke', { ...ref, points: [[2, 2]], color: '#ff0000', radial: 4 })
  for (const x of [2, 29]) for (const y of [2, 29]) assert.equal(get(image(ref), x, y)[3], 255)
  run('selection.create_mask', { ...ref, mode: 'rectangle', x: 1, y: 1, width: 4, height: 4 })
  run('selection.transform', { ...ref, mode: 'move', x: 8, y: 10 })
  assert.equal(get(image(ref), 10, 12)[3], 255)
  assert.equal(get(image(ref), 2, 2)[3], 0)
  run('selection.refine', { ...ref, mode: 'feather', radius: 1 })
  run('draw.set_pixel', { ...ref, x: 9, y: 11 })
  const alpha = get(image(ref), 9, 11)[3]
  assert.ok(alpha > 0 && alpha < 255)
  run('selection.create_mask', { ...ref, mode: 'clear' })
  run('draw.stroke', {
    ...ref,
    points: [
      [12, 15],
      [20, 15],
    ],
    pattern: 'dither',
    color: '#ff0000',
    endColor: '#0000ff',
  })
  assert.notDeepEqual(get(image(ref), 16, 15), get(image(ref), 17, 15))
})
test('material ramps all yield seamless borders', () => {
  const { materials } = run('material.list', {})
  assert.equal(Object.keys(materials).length, 18)
  for (let material of Object.keys(materials)) {
    const { assetId } = run('texture.create_seamless', { material, seed: 51 })
    let b = image({ assetId })
    for (let i = 0; i < 32; i++) {
      assert.deepEqual(get(b, i, 0), get(b, i, 31))
      assert.deepEqual(get(b, 0, i), get(b, 31, i))
    }
  }
})
test('automatic slicing and reference profile creation', () => {
  const ref = blank()
  for (let x of [1, 17])
    for (let y of [1, 17])
      run('draw.stroke', {
        ...ref,
        kind: 'rectangle',
        points: [
          [x, y],
          [x + 12, y + 12],
        ],
        filled: true,
      })
  const { suggested } = run('spritesheet.detect_grid', ref)
  assert.equal(suggested.width, 16)
  assert.equal(suggested.height, 16)
  const { style } = run('style.from_reference', { assetId: 'oak', count: 12 })
  assert.equal(style.palette.length, 12)
  assert.ok(style.references.includes('oak'))
})
test('independent animation cels, ranges and engine exports preserve per-frame data', () => {
  const ref = { assetId: 'campfire' }
  const first = image(ref)
  run('timeline.cel', { ...ref, index: 1, op: 'clear' })
  run('timeline.cel', { ...ref, index: 1, from: 0, op: 'copy' })
  assert.ok(image({ ...ref, frame: 1 }).data.equals(first.data))
  run('timeline.range', { ...ref, start: 0, end: 3, fps: 8, tag: 'First' })
  for (const engine of ['phaser', 'godot']) {
    let out = run('export.engine', { ids: ['campfire'], engine })
    let files = unzipSync(Buffer.from(out.data, 'base64'))
    let clips = JSON.parse(Buffer.from(files['animations.json']))
    assert.equal(clips[0].frames[0].ms, 125)
    assert.equal(clips[1].frames.length, 2)
    assert.equal(Object.keys(JSON.parse(Buffer.from(files['atlas.json'])).frames).length, 6)
    assert.ok(files['spriteforge.' + (engine === 'godot' ? 'gd' : 'js')])
  }
})
