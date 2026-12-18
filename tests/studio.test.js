import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine, list } from '../core/index.js'
import { Store } from '../core/store.js'
import { canonical, layout, maskAt, tiles, validateTiles } from '../core/terrain.js'
import { decode, get, png, region, resize } from '../core/raster.js'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
const engine = new Engine(':memory:')
function call(name, o = {}) {
  let res = engine.call(name, o)
  assert.ok(res.ok, name + ' ' + res.error?.message)
  return res.result
}
function img(id, params = {}) {
  return decode(Buffer.from(call('render.preview', { assetId: id, ...params }).data, 'base64'))
}
function make() {
  return { assetId: call('asset.create', { name: 'QA', width: 16, height: 16 }).assetId }
}
test('discovery publishes structured examples and output envelopes', () => {
  assert.ok(list().length >= 60)
  assert.equal(new Set(list().map((t) => t.name)).size, list().length)
  for (let tool of list()) {
    assert.ok(
      tool.inputSchema.examples.length &&
        tool.description &&
        tool.outputSchema.required.includes('operationId'),
    )
  }
})
test('atomic edits, region bytes, undo, redo and snapshots', () => {
  const a = make()
  let steps = [
    { tool: 'draw.set_pixel', args: { ...a, x: 2, y: 3, color: '#5588ff' } },
    { tool: 'draw.set_pixel', args: { ...a, x: 1, y: 1, color: 'invalid' } },
  ]
  assert.equal(engine.call('workflow.batch', { steps }).error.code, 'VALIDATION')
  assert.equal(get(img(a.assetId), 2, 3)[3], 0)
  steps[1].args.color = '#77eeff'
  const before = call('history.snapshot', { name: 'before' }).head
  call('workflow.batch', { steps })
  assert.equal(call('canvas.read_region', { ...a, x: 2, y: 3, width: 1, height: 1 }).rgba, 'VYj//w==')
  call('history.undo')
  assert.deepEqual(img(a.assetId), img(a.assetId, { head: before }))
  call('history.redo')
  assert.equal(get(img(a.assetId), 1, 1)[3], 255)
  call('history.rollback', { head: before })
  assert.equal(get(img(a.assetId), 2, 3)[3], 0)
})
test('locks, masking, mirror drawing, fill and opacity', () => {
  let a = make()
  call('draw.stroke', {
    ...a,
    mirror: 'x',
    points: [
      [0, 0],
      [0, 14],
    ],
  })
  assert.equal(get(img(a.assetId), 15, 4)[3], 255)
  call('selection.create_mask', { ...a, mode: 'rectangle', width: 5, height: 5 })
  call('draw.fill_region', { ...a, x: 2, y: 2, color: '#0000ff' })
  call('layer.update', { ...a, patch: { opacity: 0.5, locked: true } })
  assert.equal(engine.call('draw.set_pixel', { ...a, x: 0, y: 0 }).error.code, 'LOCKED')
  assert.deepEqual(get(img(a.assetId), 1, 2), [0, 0, 255, 128])
  assert.equal(get(img(a.assetId), 6, 2)[3], 0)
  call('layer.update', { ...a, patch: { locked: false } })
  call('layer.mask', a)
  assert.equal(get(img(a.assetId), 15, 4)[3], 0)
})
test('animation only changes one layer and frame edits are isolated', () => {
  let a = make()
  call('draw.set_pixel', { ...a, x: 0, y: 0 })
  let { layerId } = call('layer.create', a)
  call('draw.set_pixel', { ...a, x: 8, y: 8 })
  call('animation.create_loop', { ...a, frames: 4, amount: 2 })
  call('draw.set_pixel', { ...a, layerId, x: 15, y: 14, frame: 1 })
  let b = img(a.assetId, { frame: 1 })
  assert.equal(get(b, 0, 0)[3], 255)
  assert.equal(get(b, 10, 8)[3], 255)
  assert.equal(get(b, 15, 14)[3], 255)
  assert.equal(get(img(a.assetId), 15, 14)[3], 0)
  call('transform.resize', { ...a, width: 32, height: 32 })
  assert.deepEqual(img(a.assetId, { frame: 1 }), resize(b, 32, 32))
})
test('procedural generation reproduces pixels and varies with seed', () => {
  let image = (seed) => img(call('generator.create_tree', { seed }).assetId)
  assert.deepEqual(image(42), image(42))
  assert.notDeepEqual(image(41), image(42))
  const scene = call('scene.generate_environment', { sources: ['oak', 'pine'], seed: 27 })
  assert.ok(scene.asset.placements.length)
})
test('all raw masks, diagonal gating, paths, corners, crossings and holes', () => {
  const { lookup, masks } = layout('blob47')
  assert.equal(masks.length, 47)
  for (let raw = 0; raw < 256; raw++) {
    assert.equal(masks[lookup[raw]], canonical(raw))
    assert.equal(canonical(canonical(raw)), canonical(raw))
    for (let k = 0; k < 4; k++) {
      assert.equal(
        !!(canonical(raw) & (16 << k)),
        !!(raw & (16 << k) && raw & (1 << k) && raw & (1 << ((k + 1) % 4))),
      )
    }
  }
  const { assetId, validation } = call('autotile.build_blob47')
  assert.equal(validation.seams, 0)
  for (const grid of [
    ['010', '111', '010'],
    ['111', '101', '111'],
    ['101', '010', '101'],
    ['111'],
    ['1'],
    ['010', '111'],
    ['11011', '01010', '11011'],
  ]) {
    let map = call('tilemap.create', { assetId, grid })
    assert.equal(map.asset.width, grid[0].length * 16)
  }
  assert.equal(maskAt(['010', '111', '010'], 1, 1), 15)
  for (const system of ['edge16', 'blob47', 'raw256']) {
    const { image, info } = tiles(
      { system, seed: 13, tileSize: 16, background: 'water', foreground: 'grass' },
      {},
    )
    assert.equal(validateTiles(image, info).status, 'Passed')
    image.data.fill(0)
    assert.equal(validateTiles(image, info).status, 'Failed')
  }
})
test('sheet and trimmed atlas reconstruct intermediate frames', () => {
  let r = call('atlas.pack', { ids: ['oak', 'campfire'], padding: 2, extrude: 1, trim: true, scale: 2 })
  let files = unzipSync(Buffer.from(r.data, 'base64')),
    atlas = decode(Buffer.from(files['atlas.png']))
  const meta = JSON.parse(Buffer.from(files['atlas.json']))
  assert.equal(meta.frames.length, 7)
  for (let f of meta.frames) {
    let orig = img(f.id, { frame: f.frame })
    assert.deepEqual(region(atlas, ...f.rect), resize(region(orig, ...f.trim), ...f.rect.slice(2)))
    assert.ok(f.duration > 0)
  }
  let gif = call('export.asset', { assetId: 'campfire', format: 'gif' })
  assert.equal(Buffer.from(gif.data, 'base64').subarray(0, 6).toString(), 'GIF89a')
  const project = call('export.export_project', { ids: ['oak', 'campfire'] })
  assert.ok(unzipSync(Buffer.from(project.data, 'base64'))['campfire/5.png'])
})
test('approval and QA block unsafe changes, duplicates stay editable', () => {
  let a = make()
  assert.equal(call('quality.validate_asset', a).validation.status, 'Failed')
  assert.equal(engine.call('asset.approve', { ...a, approved: true, confirm: true }).ok, false)
  call('draw.set_pixel', { ...a, x: 2, y: 3 })
  call('asset.approve', { ...a, approved: true, confirm: true })
  for (let [name, args] of [
    ['asset.delete', a],
    ['draw.set_pixel', { ...a, x: 3, y: 1 }],
    ['history.undo', {}],
  ])
    assert.equal(engine.call(name, args).error.code, 'APPROVED')
  let copy = call('asset.duplicate', a)
  assert.equal(copy.asset.approved, false)
  call('draw.set_pixel', { assetId: copy.assetId, x: 0, y: 0 })
})
test('another process sees committed versions and rejects a stale writer', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'spriteforge-'))
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))
  const path = join(dir, 'test.sqlite')
  let e1 = new Engine(path),
    e2 = new Engine(path)
  const v = e1.call('workspace.inspect').version
  assert.ok(e2.call('asset.create', { name: 'Test', expectedVersion: v }).ok)
  assert.equal(e1.call('project.update', { name: 'Old', expectedVersion: v }).error.code, 'CONFLICT')
  assert.ok(e1.call('library.search', { query: 'Test' }).result.assets.length)
  e1.store.db.close()
  e2.store.db.close()
})

test('zero-opacity cels skip compositing but remain visible in layer preview', () => {
  const a = make()
  const { layerId } = call('layer.create', a)
  call('draw.set_pixel', { ...a, layerId, x: 5, y: 6, color: '#ff8800' })
  const asset = engine.store.load('woodland').p.assets[a.assetId]
  asset.frames[0].overrides[layerId] = { opacity: 0 }
  const placed = engine.store.placedLayer
  const visited = []
  engine.store.placedLayer = function (asset, part) {
    visited.push(part.layer.id)
    return placed.call(this, asset, part)
  }
  try {
    assert.equal(get(engine.store.render(asset), 5, 6)[3], 0)
    assert.ok(!visited.includes(layerId))
    assert.deepEqual(get(engine.store.render(asset, 0, layerId), 5, 6), [255, 136, 0, 255])
  } finally {
    delete engine.store.placedLayer
  }
})
