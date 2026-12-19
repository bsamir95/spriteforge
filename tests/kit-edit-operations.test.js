import assert from 'node:assert/strict'
import test from 'node:test'
import { bitmap, get, set } from '../core/raster.js'
import { applyKitEditRecipe, kitEditRecipeSchema } from '../core/kit-edit-operations.js'

const edit = (image, operations, metadata) => applyKitEditRecipe(image, { version: 1, operations }, metadata)
const red = [255, 0, 0, 255], green = [0, 255, 0, 255], blue = [0, 0, 255, 255]

test('remap is simultaneous; nearest normalization keeps binary alpha and never mutates the source', () => {
  const source = bitmap(3, 3)
  set(source, 0, 1, red)
  set(source, 1, 1, green)
  const original = Buffer.from(source.data)
  const operations = [{ type: 'remap', mapping: [{ from: '#ff0000', to: '#00ff00' }, { from: '#00ff00', to: '#0000ff' }] }]
  const remapped = edit(source, operations)
  assert.deepEqual(get(remapped.image, 0, 1), green)
  assert.deepEqual(get(remapped.image, 1, 1), blue)
  const normalized = edit(remapped.image, [{ type: 'normalize', palette: ['#ff0000', '#0000ff'] }])
  assert.deepEqual(get(normalized.image, 0, 1), red) // Exact tie: first palette entry.
  assert.deepEqual(get(normalized.image, 2, 1), [0, 0, 0, 0])
  assert.deepEqual(source.data, original)
})

test('padding, integer upscale and mirror preserve exact pixels and move pivot, anchor and collision', () => {
  const source = bitmap(4, 4)
  set(source, 1, 1, red)
  const result = edit(source, [{ type: 'margin', pixels: 2 }, { type: 'resize', scale: 2 }, { type: 'mirror', axis: 'x' }],
    { pivot: [.25, .5], anchor: [.25, .75], collision: { x: 1, y: 1, width: 1, height: 2 } })
  assert.deepEqual([result.image.w, result.image.h], [16, 16])
  assert.deepEqual(result.pivot, [.625, .5])
  assert.deepEqual(result.anchor, [.625, .625])
  assert.deepEqual(result.collision, { x: 8, y: 6, width: 2, height: 4 })
  assert.equal(result.pixelGrid, 2)
  for (const x of [8, 9]) for (const y of [6, 7]) assert.deepEqual(get(result.image, x, y), red)
  assert.deepEqual(edit(result.image, [{ type: 'pivot', x: 1, y: 0 }]).pivot, [1, 0])
})

test('effects are conservative, deterministic, and reject edge clipping', () => {
  const source = bitmap(3, 3)
  set(source, 0, 0, red)
  assert.throws(() => edit(source, [{ type: 'outline', color: '#0000ff' }]), /margin/)
  const ops = [{ type: 'margin', pixels: 1 }, { type: 'outline', color: '#0000ff' }, { type: 'shadow', color: '#00ff00', dx: 1, dy: 1 }]
  const a = edit(source, ops), b = edit(source, ops)
  assert.deepEqual(a, b)
  assert.deepEqual(get(a.image, 1, 1), red)
  assert.deepEqual(get(a.image, 1, 0), blue)
  assert.deepEqual(get(a.image, 2, 2), green)
  assert.deepEqual(get(a.image, 0, 0), [0, 0, 0, 0])
})

test('invalid operations, alpha, dimensions and work limits are rejected', () => {
  assert.equal(kitEditRecipeSchema.safeParse({ version: 1, operations: [{ type: 'margin', pixels: 1, crop: true }] }).success, false)
  const source = bitmap(2, 2)
  source.data[3] = 128
  assert.throws(() => edit(source, [{ type: 'pivot', x: .5, y: .5 }]), /binary alpha/)
  const large = bitmap(600, 600)
  assert.throws(() => edit(large, [{ type: 'resize', scale: 2 }]), /1024/)
  assert.throws(() => edit(large, Array(2).fill({ type: 'normalize', palette: Array(64).fill('#000000') })), /work budget/)
})
