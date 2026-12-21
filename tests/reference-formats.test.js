import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { Engine } from '../core/index.js'
import { decodeReference } from '../core/reference-decode.js'
import { get } from '../core/raster.js'

const fixture = name => readFileSync(new URL('./fixtures/reference-potion-' + name + '.jpg', import.meta.url))
const jpeg = fixture('oriented')

test('JPEG signatures use bounded local decode and honor EXIF orientation', () => {
  const noExif = Buffer.concat([jpeg.subarray(0,2), jpeg.subarray(38)])
  const raw = decodeReference(noExif), rotated = decodeReference(jpeg)
  assert.deepEqual([raw.image.w, raw.image.h, raw.orientation], [80,96,1])
  assert.deepEqual([rotated.image.w, rotated.image.h, rotated.orientation], [96,80,6])
  for (let y = 0; y < raw.image.h; y++)
    for (let x = 0; x < raw.image.w; x++)
      assert.deepEqual(get(rotated.image, raw.image.h-1-y, x), get(raw.image,x,y))
  const p = decodeReference(fixture('progressive'))
  assert.deepEqual([p.image.w,p.image.h,p.orientation],[80,80,1])
})

test('oversize, incomplete, multipicture, and unsupported formats reject before creating an asset', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const state = () => engine.store.load('woodland')
  const before = state()
  const use = (bytes, opts = {}) => engine.call('reference.prepare_preview', { data: bytes.toString('base64'), ...opts })
  assert.match(use(jpeg).error.message, /JPEG has no alpha channel/)
  const oversize = Buffer.from(jpeg)
  const sof = oversize.indexOf(Buffer.from([0xff,0xc0]))
  assert.ok(sof > 0)
  oversize.writeUInt16BE(2049, sof+7)
  assert.match(use(oversize).error.message, /2048 pixels/)
  assert.match(use(jpeg.subarray(0,jpeg.length-2)).error.message, /complete image scan/)
  assert.match(use(Buffer.concat([jpeg,jpeg])).error.message, /without trailing data/)
  assert.match(use(Buffer.from('524946460400000057454250','hex')).error.message, /WebP is not supported/)
  assert.match(use(Buffer.from('not a valid raster')).error.message, /valid PNG or JPEG/)
  assert.deepEqual(state().p, before.p)
  assert.deepEqual(state().row,before.row)
})

test('flat-edge JPEG preview saves precisely one editable sprite with unchanged PNG output metadata semantics', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const args = { data: jpeg.toString('base64'), background: 'flat-edge' }
  const preview = engine.call('reference.prepare_preview', args)
  assert.ok(preview.ok, preview.error?.message)
  assert.equal(preview.result.mimeType, 'image/png')
  assert.equal(preview.result.metrics.inputFormat, 'jpeg')
  assert.deepEqual(preview.result.metrics.input, { width:96,height:80 })
  assert.ok(preview.result.metrics.backgroundRemovedPixels > 4000)
  const saved = engine.call('reference.prepare_asset', {
    ...args, fingerprint: preview.result.fingerprint, expectedVersion: preview.version
  })
  assert.ok(saved.ok, saved.error?.message)
  assert.equal(saved.version, preview.version+1)
  assert.equal(saved.result.asset.source,'Prepared reference JPEG')
  assert.equal(engine.call('render.preview',{assetId:saved.result.assetId}).result.data,preview.result.data)
})
