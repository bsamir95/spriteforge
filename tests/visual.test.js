import test from 'node:test'
import assert from 'node:assert/strict'
import { render, styles, subjects } from 'spriteforge'
import { decode, bounds } from '../core/raster.js'
import { Engine } from '../core/index.js'

test('32 px render matrix leaves margins and keeps nonempty bounds at low resolution', () => {
  for (const style of Object.keys(styles))
    for (const kind of Object.keys(subjects)) {
      const b = decode(render({ kind, style, width: 32, height: 32, seed: 202, shadow: false }).png)
      let { x, y, w, h } = bounds(b)
      assert.ok(
        x > 0 && x + w < 32 && y > 0 && y + h < 32 && w * h > 120,
        kind + ' ' + style + ' ' + [x, y, w, h],
      )
    }
})
test('integer-scaled pixel blocks stay square with a non-divisible viewport', () => {
  const b = decode(render({ kind: 'potion', style: 'pixel', width: 201, height: 185, resolution: 64 }).png)
  for (let y = 1; y < 184; y += 3)
    for (let x = 0; x < 201; x += 3) {
      const pixel = b.data.readUInt32BE((y * 201 + x) * 4)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) assert.equal(b.data.readUInt32BE(((y + i) * 201 + x + j) * 4), pixel)
    }
})
test('old recipes keep their original engine on remix, new recipes use revision 2', () => {
  const engine = new Engine(':memory:')
  const o = { kind: 'cottage', seed: 59, style: 'cartoon' }
  let old = engine.call('generator.create', { ...o, revision: 1 }).result
  let remix = engine.call('generator.remix', { assetId: old.assetId, patch: {} }).result
  assert.equal(old.validation.sha256, remix.validation.sha256)
  let current = engine.call('generator.create', o).result
  assert.equal(current.asset.artVersion, 2)
  assert.notEqual(current.validation.sha256, old.validation.sha256)
  engine.store.db.close()
})
