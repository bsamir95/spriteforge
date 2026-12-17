import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bitmap, blit, bounds, decode, get, region, resize, set, png } from '../core/raster.js'
import { maskAt, tiles, validateTiles } from '../core/terrain.js'

const engine = new Engine(':memory:')
function call(tool, args) {
  const r = engine.call(tool, args)
  assert.ok(r.ok, r.error?.message)
  return r.result
}
function render(assetId, frame = 0, layerId) {
  return decode(Buffer.from(call('render.preview', { assetId, frame, layerId }).data, 'base64'))
}

test('traveler has distinct poses, mirrored silhouettes and planted feet', () => {
  const right = call('generator.create_character', { motion: 'set' })
  const left = call('generator.create_character', { motion: 'set', facing: 'left' })
  assert.equal(right.asset.layers.length, 17)
  const tags = ['idle', 'walk', 'run'].flatMap((tag) => Array(8).fill(tag))
  assert.deepEqual(
    right.asset.frames.map((f) => f.tag),
    tags,
  )
  assert.deepEqual(
    right.asset.frames.flatMap((f, i) => (f.event ? [[i, f.event]] : [])),
    [
      [8, 'step_near'],
      [12, 'step_far'],
      [17, 'step_near'],
      [21, 'step_far'],
    ],
  )
  const validation = call('quality.validate_asset', { assetId: right.assetId }).validation
  assert.deepEqual(validation.errors, [])
  assert.deepEqual(validation.warnings, [])
  const seen = new Set()
  for (let i = 0; i < 24; i++) {
    const b = render(right.assetId, i),
      mirror = render(left.assetId, i)
    seen.add(b.data.toString('hex'))
    const box = bounds(b)
    assert.equal(box.y + box.h, i >= 16 && i % 4 === 0 ? 28 : 29)
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) assert.deepEqual(get(b, x, y), get(mirror, 31 - x, y))
  }
  assert.equal(seen.size, 24)
  const legacy = call('generator.create_character', { motion: 'walk', revision: 1 })
  assert.equal(legacy.asset.layers.length, 4)
})

test('one-cel edits survive a complete parts atlas round trip', () => {
  const { asset, assetId } = call('generator.create_character', { motion: 'set' })
  const layerId = asset.layers.find((l) => l.name === 'Near boot').id
  const before = render(assetId, 9, layerId)
  call('draw.stroke', { assetId, layerId, frame: 8, points: [[20, 26]], color: '#00ff00' })
  assert.deepEqual(get(render(assetId, 8, layerId), 20, 26), [0, 255, 0, 255])
  assert.deepEqual(render(assetId, 9, layerId), before)
  const zip = call('export.asset', { assetId, format: 'parts', scale: 2 })
  const files = unzipSync(Buffer.from(zip.data, 'base64'))
  const atlas = decode(Buffer.from(files['parts.png']))
  const { layers, rects, frames, size } = JSON.parse(Buffer.from(files['parts.json']))
  assert.equal(layers.length, 17)
  assert.ok(rects.length < 17 * 24)
  assert.equal(frames.length, 24)
  for (const [i, f] of frames.entries()) {
    const output = bitmap(...size)
    assert.equal(f.duration, asset.frames[i].duration)
    assert.equal(f.tag, asset.frames[i].tag)
    for (const { layer, cel, x, y, opacity } of f.parts) {
      if (layers[layer].visible)
        blit(output, region(atlas, ...rects[cel]), x, y, opacity, layers[layer].blend)
    }
    assert.ok(output.data.equals(resize(render(assetId, i), ...size).data), 'rebuild frame ' + i)
  }
})

test('exporting one animation clip preserves its original frames and timing', () => {
  const { assetId } = call('generator.create_character', { motion: 'set' })
  const sheet = call('export.asset', { assetId, format: 'sheet', tag: 'run' })
  assert.equal(sheet.metadata.frames.length, 8)
  assert.deepEqual(
    sheet.metadata.frames.map((f) => f.frame),
    [16, 17, 18, 19, 20, 21, 22, 23],
  )
  assert.ok(sheet.metadata.frames.every((f) => f.tag === 'run' && f.duration === 65))
  const frames = call('export.asset', { assetId, format: 'frames', tag: 'walk' })
  const zip = unzipSync(Buffer.from(frames.data, 'base64'))
  const metadata = JSON.parse(Buffer.from(zip['metadata.json']))
  assert.equal(metadata.frames.length, 8)
  assert.deepEqual(
    metadata.frames.map((f) => f.index),
    [8, 9, 10, 11, 12, 13, 14, 15],
  )
  assert.equal(engine.call('export.asset', { assetId, format: 'gif', tag: 'missing' }).ok, false)
  const batch = call('export.asset', { assetId, format: 'clips', columns: 4 })
  const batchFiles = unzipSync(Buffer.from(batch.data, 'base64'))
  const list = JSON.parse(Buffer.from(batchFiles['clips.json']))
  assert.deepEqual(
    list.clips.map((c) => c.tag),
    ['idle', 'walk', 'run'],
  )
  for (const clip of list.clips) {
    const data = JSON.parse(Buffer.from(batchFiles[clip.metadata]))
    assert.equal(data.frames.length, 8)
    assert.ok(data.frames.every((f) => f.tag === clip.tag))
    assert.ok(batchFiles[clip.image])
  }
})

test('rounded tiles check every compatible neighbor, including free diagonal bits', () => {
  for (const [system, count] of [
    ['edge16', 128],
    ['blob47', 338],
    ['raw256', 2048],
  ]) {
    for (const tileSize of [8, 16, 31]) {
      const { info, image } = tiles(
        { system, tileSize, edgeStyle: 'rounded', foreground: 'grass', background: 'water', seed: 21 },
        {},
      )
      const report = validateTiles(image, info)
      assert.equal(report.pairsChecked, count)
      assert.equal(report.seams, 0)
      if (system === 'raw256') {
        // Change the west edge of a cell that also has an east neighbor.
        image.data[(Math.floor(tileSize / 2) * image.w + 10 * tileSize) * 4] ^= 1
        const damaged = validateTiles(image, info)
        assert.ok(damaged.examples.some((p) => p.neighbor === 10 && p.side === 'east'))
      }
    }
  }
  assert.equal(maskAt(['1'], 0, 0, true), 255)
  assert.equal(maskAt(['1'], 0, 0), 0)
})

test('fast brush strokes fill skipped cells and preserve unrelated pixels', () => {
  const { assetId } = call('autotile.build_blob47')
  const grid = Array(5).fill('111111111')
  const a = call('tilemap.create', { assetId, grid })
  const ref = { assetId: a.assetId }
  call('draw.stroke', { ...ref, points: [[2, 2]], color: '#ff00ff' })
  const changed = call('tilemap.paint', {
    ...ref,
    points: [
      [0, 3],
      [8, 3],
    ],
    terrain: 0,
    continuous: true,
  })
  assert.equal(changed.cells, 27)
  const next = call('tilemap.create', { assetId, grid: grid.with(3, '000000000') })
  const image = render(a.assetId)
  assert.deepEqual(get(image, 2, 2), [255, 0, 255, 255])
  assert.deepEqual(region(image, 0, 32, 144, 48), region(render(next.assetId), 0, 32, 144, 48))
})

test('locked palette applies to poses, shoreline highlights and grass detail', () => {
  call('style.update', { patch: { locked: true } })
  try {
    for (const { assetId } of [
      call('generator.create_character', { motion: 'set' }),
      call('autotile.build_blob47'),
      call('scene.generate_environment', { cols: 8, rows: 6, sources: [] }),
    ])
      assert.equal(call('quality.validate_asset', { assetId }).validation.outsidePalette, 0)
  } finally {
    call('style.update', { patch: { locked: false } })
  }
})

test('sprite sheet import skips margins and spacing without shifting pixels', () => {
  const image = bitmap(9, 6)
  set(image, 1, 1, [255, 0, 0, 255])
  set(image, 5, 1, [0, 255, 0, 255])
  const source = call('image.import', { name: 'Padded', png: png(image).toString('base64') })
  const sliced = call('spritesheet.slice', {
    assetId: source.assetId,
    width: 3,
    height: 4,
    margin: 1,
    spacing: 1,
    duration: 90,
  })
  assert.equal(sliced.asset.frames.length, 2)
  assert.deepEqual(get(render(sliced.assetId, 0), 0, 0), [255, 0, 0, 255])
  assert.deepEqual(get(render(sliced.assetId, 1), 0, 0), [0, 255, 0, 255])
  assert.equal(sliced.asset.frames[1].duration, 90)
  assert.equal(
    engine.call('spritesheet.slice', { assetId: source.assetId, width: 3, height: 4, margin: 0, spacing: 1 })
      .ok,
    false,
  )
})

test('exported trimmed and scaled sheet restores animation pixels, tags and timing', () => {
  const original = call('generator.create_character', { motion: 'set' })
  const exported = call('export.asset', {
    assetId: original.assetId,
    format: 'sheet',
    trim: true,
    padding: 2,
    scale: 2,
  })
  const files = unzipSync(Buffer.from(exported.data, 'base64'))
  const metadata = JSON.parse(Buffer.from(files['sheet.json']))
  const sheet = call('image.import', {
    name: 'Sheet',
    png: Buffer.from(files['sheet.png']).toString('base64'),
  })
  const restored = call('spritesheet.restore', { assetId: sheet.assetId, metadata })
  assert.equal(restored.asset.frames.length, 24)
  for (let i = 0; i < 24; i++) {
    assert.deepEqual(render(restored.assetId, i), render(original.assetId, i))
    assert.equal(restored.asset.frames[i].duration, original.asset.frames[i].duration)
    assert.equal(restored.asset.frames[i].tag, original.asset.frames[i].tag)
    assert.equal(restored.asset.frames[i].event, original.asset.frames[i].event)
  }
  metadata.frames[0].rect[0] = metadata.width
  assert.equal(engine.call('spritesheet.restore', { assetId: sheet.assetId, metadata }).ok, false)
})
