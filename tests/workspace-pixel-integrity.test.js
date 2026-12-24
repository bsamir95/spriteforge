import assert from 'node:assert/strict'
import test from 'node:test'
import { deflateRawSync } from 'node:zlib'
import { Engine } from '../core/index.js'
import { digest } from '../core/store.js'

test('local database pixel reads reject corrupt dimensions, digest and oversized inflation', () => {
  const engine = new Engine(':memory:')
  try {
    const created = engine.call('asset.create', { name: 'Blob boundary', width: 8, height: 8 })
    assert.ok(created.ok)
    const asset = engine.store.load('woodland').p.assets[created.result.assetId]
    const id = asset.layers[0].pixels
    const original = engine.store.pixels(asset, id).data
    assert.equal(digest(original), id)
    const replace = bytes => engine.store.db.prepare('UPDATE blobs SET data=? WHERE id=?').run(bytes, id)
    replace(deflateRawSync(Buffer.alloc(2 * 1024 * 1024)))
    assert.throws(() => engine.store.pixels(asset, id), /oversized compressed pixel data/)
    const wrong = Buffer.from(original); wrong[0] ^= 1
    replace(deflateRawSync(wrong))
    assert.throws(() => engine.store.pixels(asset, id), /Invalid pixel data digest/)
    replace(Buffer.concat([deflateRawSync(original), Buffer.from([0])]))
    assert.throws(() => engine.store.pixels(asset, id), /trailing compressed data/)
    replace(deflateRawSync(original))
    assert.deepEqual(engine.store.pixels(asset, id).data, original)
    assert.throws(() => engine.store.pixels({width: 1e9, height: 1e9}, id), /Invalid pixel dimensions/)
  } finally { engine.store.db.close() }
})
