import test from 'node:test'
import assert from 'node:assert/strict'
import { crc32 } from 'node:zlib'
import { Engine } from '../core/index.js'
const engine = new Engine(':memory:')
test('animation templates, layer merge, rotation and Bezier strokes remain editable', () => {
  let hero = run('generator.create_character', { motion: 'walk' })
  let ref = { assetId: hero.assetId }
  const render = (frame) => run('render.preview', { ...ref, frame }).data
  let before = Array.from({ length: 8 }, (_, i) => render(i))
  assert.notEqual(before[0], before[1])
  run('layer.merge_down', ref)
  assert.deepEqual(
    before,
    Array.from({ length: 8 }, (_, i) => render(i)),
  )
  run('draw.bezier', {
    ...ref,
    control: [
      [0, 0],
      [3, 10],
      [10, 10],
      [14, 0],
    ],
    color: '#be2323',
  })
  const newImage = render(0)
  for (let n = 0; n < 4; n++) run('transform.rotate', { ...ref, degrees: 90 })
  assert.equal(render(0), newImage)
  let snow = run('particle.create_loop', { kind: 'snow' })
  assert.equal(snow.asset.frames.length, 20)
  assert.equal(run('quality.validate_asset', { assetId: snow.assetId }).validation.errors.length, 0)
})
function run(tool, args) {
  let r = engine.call(tool, args)
  assert.ok(r.ok, tool + ': ' + r.error?.message)
  return r.result
}
test('environment scales generated mushrooms by subject instead of random asset ID', () => {
  const mushroom = run('generator.create', { kind: 'mushroom', style: 'pixel', seed: 61 })
  const tree = run('generator.create', { kind: 'oak', style: 'pixel', seed: 57 })
  const scene = run('scene.generate_environment', {
    cols: 30, rows: 18, tileSize: 16, seed: 42, water: 0.17, density: 0.3,
    sources: [mushroom.assetId, tree.assetId],
  })
  const mushrooms = scene.asset.placements.filter(p => p.id === mushroom.assetId)
  const trees = scene.asset.placements.filter(p => p.id === tree.assetId)
  assert.ok(mushrooms.length && trees.length)
  assert.ok(Math.max(...mushrooms.map(p => p.w)) < Math.min(...trees.map(p => p.w)))
})
test('painted tiles use the same mapping as a new raster, including diagonal neighbors', () => {
  let { assetId } = run('autotile.build_blob47')
  const old = run('tilemap.create', { assetId, grid: ['111', '111', '111'] })
  const modified = run('tilemap.paint', { assetId: old.assetId, points: [[1, 1]], terrain: 0 })
  assert.equal(modified.cells, 9)
  const next = run('tilemap.create', { assetId, grid: ['111', '101', '111'] })
  assert.equal(
    run('render.preview', { assetId: old.assetId }).data,
    run('render.preview', { assetId: next.assetId }).data,
  )
})
test('bounded correction, visual review stop and before/after pixel comparison', () => {
  let { assets } = run('workflow.generate_asset_pack', {
    items: [
      { name: 'Summer', prompt: 'tree' },
      { name: 'Winter', prompt: 'winter pine' },
    ],
  })
  assert.equal(assets.length, 2)
  const { assetId } = assets[0]
  const { priorRevision, validation } = run('workflow.correct', { assetId, normalize: true })
  assert.equal(validation.outsidePalette, 0)
  assert.equal(validation.visual, 'Human Review Required')
  assert.ok(run('history.compare', { assetId, head: priorRevision }).changedPixels > 0)
})
test('APNG control chunks and CRC for each frame', () => {
  const file = Buffer.from(run('export.asset', { assetId: 'campfire', format: 'apng' }).data, 'base64')
  let seq = 0,
    frames = 0
  for (let pos = 8; pos < file.length;) {
    let len = file.readUInt32BE(pos),
      end = pos + 12 + len,
      type = file.toString('ascii', pos + 4, pos + 8)
    assert.equal(crc32(file.subarray(pos + 4, end - 4)), file.readUInt32BE(end - 4))
    if (type === 'fcTL' || type === 'fdAT') assert.equal(file.readUInt32BE(pos + 8), seq++)
    if (type === 'fcTL') {
      frames++
      assert.equal(file.readUInt16BE(pos + 28), 100)
    }
    pos = end
  }
  assert.equal(frames, 6)
})
