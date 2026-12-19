import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Engine } from '../core/index.js'
import { bounds, decode } from '../core/raster.js'
import { digest } from '../core/store.js'

const shapes = JSON.parse(readFileSync(new URL('./fixtures/style-family-shapes.json', import.meta.url), 'utf8'))
const styles = ['flat', 'cartoon', 'wash', 'ink', 'neon']

function shiftX(path, pixels) {
  let command, parameter
  return path.match(/[MLHVQCZ]|-?(?:\d+(?:\.\d+)?|\.\d+)/g).map((part) => {
    if (/^[A-Z]$/.test(part)) {
      command = part
      parameter = 0
      return part
    }
    const x = command !== 'V' && parameter % 2 === 0
    parameter++
    return String(Number(part) + (x ? pixels : 0))
  }).join(' ')
}

test('eight independent drawn families render and export all 40 looks from the same editable geometry', (t) => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const call = (tool, params) => {
    const r = engine.call(tool, params)
    assert.ok(r.ok, tool + ': ' + r.error?.message)
    return r.result
  }
  assert.equal(shapes.length, 8)
  assert.equal(new Set(shapes.map(({ name }) => name)).size, 8)
  const all = new Set()
  for (const { name, layers } of shapes) {
    const { assetId } = call('style_family.create', { name, layers, width: 64, height: 64 })
    const before = new Map()
    for (const style of styles) {
      const args = { assetId, style }
      const preview = call('style_family.preview', args)
      const exported = call('style_family.export', { ...args, format: 'png' })
      assert.equal(preview.data, exported.data, name + ' / ' + style)
      assert.equal(call('style_family.preview', args).data, preview.data)
      const image = decode(Buffer.from(exported.data, 'base64'))
      assert.deepEqual([image.w, image.h], [64, 64])
      const b = bounds(image)
      assert.ok(b && b.x >= 2 && b.y >= 2 && b.x + b.w <= 62 && b.y + b.h <= 62,
        name + ' contrast artwork stays off the canvas edge')
      const alpha = image.data.filter((pixel, i) => i % 4 === 3 && pixel > 128).length
      assert.ok(alpha > 400 && alpha < image.w * image.h, name + ' is a visible, transparent cutout')
      const hash = digest(image.data)
      all.add(hash)
      before.set(style, hash)
    }
    assert.equal(new Set(before.values()).size, 5)
    const first = layers[0].paths[0]
    call('style_family.edit', { assetId, pathId: first.id, d: shiftX(first.d, 2) })
    const after = new Map(styles.map((style) => {
      const result = call('style_family.preview', { assetId, style })
      assert.equal(result.metadata.style, style)
      const rgba = digest(decode(Buffer.from(result.data, 'base64')).data)
      assert.notEqual(rgba, before.get(style), name + ' / ' + style + ' catches the shared shape edit')
      return [style, rgba]
    }))
    assert.equal(new Set(after.values()).size, 5)
    const check = (expected) => {
      for (const [style, rgba] of expected) {
        const output = call('style_family.preview', { assetId, style })
        assert.equal(digest(decode(Buffer.from(output.data, 'base64')).data), rgba)
      }
    }
    call('history.undo', {})
    check(before)
    call('history.redo', {})
    check(after)
  }
  assert.equal(all.size, 40)
})
