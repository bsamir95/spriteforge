import assert from 'node:assert/strict'
import test from 'node:test'
import { readAuthoredAtlas } from '../core/authored-tileset.js'
import { bitmap, get, png, set } from '../core/raster.js'
import { layout } from '../core/terrain.js'

const background = [91, 119, 68, 255]
function fixture() {
  const source = bitmap(256, 224)
  function cell(id, inset, color) {
    const left = id % 8 * 32, top = Math.floor(id / 8) * 32
    for (let y = inset; y < 32 - inset; y++) for (let x = inset; x < 32 - inset; x++)
      set(source, left + x, top + y, color)
  }
  for (const id of [...Array.from({ length: 47 }, (_, i) => i), 48, 49]) cell(id, 0, background)
  cell(49, 3, [124, 128, 95, 255])
  return source
}

test('reads exact source, canonicalizes authored alternatives, and checks every compatible seam', () => {
  const { masks } = layout('blob47')
  const source = fixture()
  const encoded = png(source)
  const a = readAuthoredAtlas(encoded.toString('base64'), [{ mask: masks[3], tileId: 49 }])
  assert.deepEqual(a.sourceBytes, encoded)
  assert.deepEqual(a.source, source)
  assert.deepEqual([a.image.w, a.image.h], [256, 192])
  assert.deepEqual([a.background.w, a.background.h], [32, 32])
  assert.deepEqual(a.assignments.map(({ mask }) => mask), masks)
  assert.equal(a.assignments[3].tileId, 49)
  assert.deepEqual(get(a.image, 3 * 32 + 16, 16), [124, 128, 95, 255])
  assert.equal(a.validation.status, 'Passed')
  assert.equal(a.validation.seams, 0)
  assert.ok(a.validation.pairsChecked > 47)
})

test('reports missing foreground/background compatibility and repeat seams', () => {
  const source = fixture()
  set(source, 7, 0, [255, 0, 0, 255]) // Mask 0: northern edge must match plain background.
  set(source, 8, 6 * 32, [255, 0, 0, 255]) // Background index 48: north does not repeat south.
  const { validation } = readAuthoredAtlas(png(source))
  assert.equal(validation.status, 'Warning')
  assert.ok(validation.backgroundSeams > 0)
  assert.equal(validation.repeatSeams, 1)
  assert.ok(validation.backgroundExamples.some(({ mask, side, offset }) => mask === 0 && side === 'north' && offset === 7))
})

test('rejects bad dimensions, alpha, ids, masks, clashes and excessive active palette', () => {
  const { masks } = layout('blob47')
  const source = fixture()
  const ok = png(source)
  assert.throws(() => readAuthoredAtlas(png(bitmap(256, 192))), /256×224/)
  assert.throws(() => readAuthoredAtlas(ok, [{ mask: 16, tileId: 49 }]), /mask assignment/)
  assert.throws(() => readAuthoredAtlas(ok, [{ mask: masks[0], tileId: 56 }]), /0–55/)
  assert.throws(() => readAuthoredAtlas(ok, [{ mask: masks[0], tileId: 1 }]), /Duplicate authored source/)
  assert.throws(() => readAuthoredAtlas(ok, [{ mask: masks[0], tileId: 49 }, { mask: masks[0], tileId: 50 }]), /Duplicate authored mask/)
  assert.throws(() => readAuthoredAtlas(ok, [], 0), /background conflicts/)
  set(source, 0, 0, [91, 119, 68, 0])
  assert.throws(() => readAuthoredAtlas(png(source)), /must be opaque/)
  set(source, 0, 0, [91, 119, 68, 128])
  assert.throws(() => readAuthoredAtlas(png(source)), /binary alpha/)
  set(source, 0, 0, background)
  for (let i = 0; i < 65; i++) set(source, i % 32, Math.floor(i / 32), [i, 0, 0, 255])
  assert.throws(() => readAuthoredAtlas(png(source)), /64 colors/)
})
