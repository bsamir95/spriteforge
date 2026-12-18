import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bitmap, decode, get } from '../core/raster.js'
import { digest } from '../core/store.js'
import { render } from '../sdk.js'

const recipe = { kind: 'lantern', style: 'pixel', width: 32, height: 32, resolution: 32, seed: 193, shadow: false, light: 'left' }
const palette = ['#221e32', '#584234', '#7c583a', '#a9784a', '#ce9855', '#efbc6a', '#ffe0a0', '#fff4d8', '#24545d', '#6db9a5']

function setup(t) {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const call = (tool, args = {}) => {
    const r = engine.call(tool, args)
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  return { engine, call }
}

test('reusable asset contract is full canvas, deterministic, self-contained, and preserves edited pixels', t => {
  const { call } = setup(t)
  call('style.update', { patch: { palette, locked: true, outlineColor: palette[0] } })
  const predicted = call('generator.preview', recipe)
  const { assetId } = call('generator.create', recipe)
  const before = call('export.reusable_asset', { assetId })
  assert.deepEqual([before.metadata.width, before.metadata.height], [32, 32])
  assert.equal(before.metadata.generatorPixelsChanged, false)
  assert.deepEqual(render(before.metadata.recipe, before.metadata.renderProfile).png, Buffer.from(predicted.data, 'base64'))
  call('asset.update', { assetId, patch: { pivot: [.5, .875], collision: { x: 6, y: 2, width: 20, height: 27 } } })
  call('draw.set_pixel', { assetId, x: 14, y: 16, color: '#fff4d8' })
  const { metadata, data } = call('export.reusable_asset', { assetId })
  const out = unzipSync(Buffer.from(data, 'base64'))
  const image = decode(Buffer.from(out['asset.png']))
  assert.deepEqual(Object.keys(out).sort(), ['asset.json', 'asset.png'])
  assert.deepEqual(JSON.parse(Buffer.from(out['asset.json'])), metadata)
  assert.deepEqual(metadata.pivot, [16, 28])
  assert.deepEqual(metadata.collision, { x: 6, y: 2, width: 20, height: 27 })
  assert.equal(metadata.palette.outsidePalettePixels, 0)
  assert.deepEqual(get(image, 14, 16), [255, 244, 216, 255])
  assert.equal(metadata.generatorPixelsChanged, true)
  assert.equal(metadata.sha256.png, digest(out['asset.png']))
  assert.equal(metadata.sha256.rgba, digest(image.data))
  assert.equal(metadata.alpha.partial, 0)
  assert.ok(metadata.alpha.opaque > 0 && metadata.alpha.transparent > 0)
  assert.ok(Math.min(...Object.values(metadata.margin)) >= 1)
  assert.notEqual(call('generator.preview', { ...recipe, seed: 194 }).validation.sha256, predicted.validation.sha256)
  call('style.update', { patch: { palette: palette.slice(0, 3) } })
  const afterStyle = call('export.reusable_asset', { assetId }).metadata
  assert.ok(afterStyle.palette.outsidePalettePixels > 0)
  assert.deepEqual(afterStyle.renderProfile.palette, palette)
  assert.deepEqual(render(afterStyle.recipe, afterStyle.renderProfile).png, Buffer.from(predicted.data, 'base64'))
})

test('reusable contract reports edits that break generated lattice and rejects empty or invalid collision', t => {
  const { call, engine } = setup(t)
  const { assetId } = call('generator.create', { ...recipe, width: 64, height: 64 })
  const getContract = () => call('export.reusable_asset', { assetId }).metadata
  assert.deepEqual(getContract().pixelGrid, { step: 2, span: [64, 64], origin: [0, 0], aligned: true })
  call('draw.set_pixel', { assetId, x: 8, y: 8, color: '#ff00ff' })
  assert.equal(getContract().pixelGrid.aligned, false)
  call('asset.update', { assetId, patch: { collision: { x: 63, y: 0, width: 2, height: 2 } } })
  assert.match(engine.call('export.reusable_asset', { assetId }).error.message, /collision/i)
  const { p, row } = engine.store.load('woodland')
  const blank = engine.store.add(p, 'Blank', 'Props', [{ name: 'Empty', image: bitmap(32, 32) }])
  engine.store.save(p, row, 'empty fixture')
  assert.match(engine.call('export.reusable_asset', { assetId: blank.id }).error.message, /empty/i)
})
