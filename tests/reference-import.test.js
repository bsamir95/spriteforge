import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine } from '../core/index.js'
import { bitmap, decode, hex, png } from '../core/raster.js'
import { referenceCutout } from './fixtures/reference-cutout.js'

test('reference preview is read-only; reviewed draft is exact, palette-mapped and editable', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const call = (name, args) => {
    const out = engine.call(name, args)
    assert.ok(out.ok, out.error?.message)
    return out
  }
  const project = () => engine.store.load('woodland')
  const before = project()
  const args = { data: referenceCutout().toString('base64'), width: 32, height: 32, alphaThreshold: 128, padding: 2 }
  const preview = call('reference.prepare_preview', args)
  const image = decode(Buffer.from(preview.result.data, 'base64'))
  assert.equal(preview.result.metrics.thresholdedPixels, 74)
  assert.equal(preview.result.metrics.bounds.h, 28)
  assert.ok(preview.result.metrics.bounds.x >= 2)
  assert.ok(preview.result.metrics.recoloredPixels > 0)
  assert.deepEqual(project().row, before.row)
  assert.deepEqual(project().p, before.p)
  assert.deepEqual(call('reference.prepare_preview', args).result, preview.result)
  for (let i = 0; i < image.data.length; i+=4) {
    assert.ok([0,255].includes(image.data[i+3]))
    if (image.data[i+3]) assert.ok(before.p.style.palette.includes(hex(image.data.subarray(i,i+4))))
  }
  const save = { ...args, expectedVersion: preview.version, fingerprint: preview.result.fingerprint }
  assert.equal(engine.call('reference.prepare_asset', { ...save, fingerprint: '0'.repeat(64) }).error.code, 'CONFLICT')
  assert.equal(engine.call('reference.prepare_asset', { ...save, expectedVersion: preview.version + 1 }).error.code, 'CONFLICT')
  assert.equal(engine.call('reference.prepare_asset', args).ok, false)
  assert.deepEqual(project().p, before.p)
  const { result, version } = call('reference.prepare_asset', save)
  const id = result.assetId
  assert.equal(version, preview.version + 1)
  assert.equal(result.asset.layers.length, 1)
  assert.equal(result.asset.frames.length, 1)
  assert.equal(call('render.preview', { assetId: id }).result.data, preview.result.data)
  const file = call('project.export_file').result
  const reopened = call('project.import_file', { data: file.data }).result.id
  assert.equal(call('render.preview', { projectId: reopened, assetId: id }).result.data, preview.result.data)
  call('draw.set_pixel', { assetId: id, x: 0, y: 0, color: before.p.style.palette[0] })
  assert.notEqual(call('render.preview', { assetId: id }).result.data, preview.result.data)
  call('history.undo')
  assert.equal(call('render.preview', { assetId: id }).result.data, preview.result.data)
  assert.deepEqual(project().p.style, before.p.style)
  for (const original of Object.values(before.p.assets)) assert.deepEqual(project().p.assets[original.id], original)
})

test('opaque, empty and invalid PNGs fail without a write', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const before = engine.store.row('woodland')
  const opaque = bitmap(8,8)
  opaque.data.fill(255)
  const validate = data => engine.call('reference.prepare_preview', { data })
  assert.match(validate(png(opaque).toString('base64')).error.message, /transparent background/)
  assert.match(validate(png(bitmap(8,8)).toString('base64')).error.message, /No pixels remain/)
  assert.match(validate(Buffer.from('bogus').toString('base64')).error.message, /valid PNG/)
  assert.deepEqual(engine.store.row('woodland'), before)
})
