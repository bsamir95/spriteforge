import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { registerProvider } from '../core/providers.js'
import { bitmap, set, png } from '../core/raster.js'

test('adapters are explicitly chosen, confirm transmission, and produce unapproved drafts', async () => {
  let e = new Engine(':memory:'),
    count = 0
  registerProvider({
    id: 'fixture',
    name: 'Test fixture',
    model: 'sample',
    enabled: true,
    modes: ['generate', 'reference', 'mask'],
    async run({ source, mask, prompt }) {
      count++
      assert.match(prompt, /Art direction/)
      assert.ok(source && mask)
      const b = bitmap(16, 16)
      set(b, 4, 4, [255, 255, 255, 255])
      return { bytes: png(b), usage: { total_tokens: 4 } }
    },
  })
  let args = {
    provider: 'fixture',
    model: 'sample',
    prompt: 'Test',
    sourceId: 'oak',
    useSelection: true,
    removeBorder: true,
  }
  assert.equal((await e.execute('image.generate', args)).ok, false)
  assert.equal(count, 0)
  e.call('selection.create_mask', { assetId: 'oak', mode: 'rectangle' })
  let r = await e.execute('image.generate', { ...args, confirm: true })
  assert.equal(r.ok, true, r.error?.message)
  assert.equal(count, 1)
  assert.equal(r.result.asset.status, 'Draft')
  assert.equal(r.result.validation.visual, 'Human Review Required')
  assert.equal(r.result.asset.width, 1)
  assert.equal(
    (await e.execute('image.generate', { ...args, confirm: true, model: 'other' })).error.code,
    'UNAVAILABLE',
  )
})
