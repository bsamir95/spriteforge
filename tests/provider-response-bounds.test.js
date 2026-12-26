import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { imagesApi, registerProvider } from '../core/providers.js'
import { readProviderBody, readProviderJson } from '../core/provider-response.js'
import { bitmap, png, set, get } from '../core/raster.js'

function endlessChunks(chunkBytes, declared) {
  const chunk = new Uint8Array(chunkBytes)
  let reads = 0, cancelled = false
  const stream = new ReadableStream({
    pull(controller) { reads++; controller.enqueue(chunk) },
    cancel() { cancelled = true },
  })
  return {
    response: new Response(stream, { headers: declared ? { 'content-length': declared } : {} }),
    get reads() { return reads },
    get cancelled() { return cancelled },
  }
}
const isSizeError = { code: 'PROVIDER_ERROR', message: /exceeded the size limit/ }
test('bounded provider reader stops inaccurate/missing length streams and cancels oversized declared bodies', async () => {
  for (const declared of ['1000', 'invalid', '1', undefined]) {
    const source = endlessChunks(4, declared)
    await assert.rejects(readProviderBody(source.response, 10), isSizeError)
    assert.ok(source.cancelled)
    assert.ok(source.reads <= 4, 'should reject as soon as the declared or streamed cap is exceeded')
    assert.equal(source.response.body.locked, false)
  }
  const exact = new Response(new Uint8Array([9, 8, 7, 6]), { headers: { 'content-length': '4' } })
  assert.deepEqual(await readProviderBody(exact, 4), Buffer.from([9, 8, 7, 6]))
  assert.deepEqual(await readProviderJson(new Response('{"ok":true}'), 11), { ok: true })
  await assert.rejects(readProviderJson(new Response('raw-private-provider-text'), 100),
    { code: 'PROVIDER_ERROR', message: 'Provider did not return valid JSON' })
  await assert.rejects(readProviderJson(new Response(null), 10, 'Vision provider'),
    { code: 'PROVIDER_ERROR', message: 'Vision provider response was empty' })
  await assert.rejects(readProviderJson(new Response('malformed'), 10, 'Vision provider'),
    { code: 'PROVIDER_ERROR', message: 'Vision provider did not return valid JSON' })
  await assert.rejects(readProviderJson(new Response('oversized'), 2, 'Vision provider'),
    { code: 'PROVIDER_ERROR', message: 'Vision provider response exceeded the size limit' })
  const broken = new Response(new ReadableStream({ pull(c) { c.error(new Error('raw-private-stream-text')) } }))
  await assert.rejects(readProviderBody(broken, 100),
    { code: 'PROVIDER_ERROR', message: 'Provider response stream failed' })
})
test('actual image.generate through a stubbed Images adapter bounds external JSON before any project write', { timeout: 15_000 }, async t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  registerProvider(imagesApi('bounded-fixture', 'Bounded test', 'https://example.invalid/v1', 'test-model', 'fake-key', true))
  const args = { provider: 'bounded-fixture', model: 'test-model', prompt: 'Bounded input', confirm: true, removeBorder: true }
  const before = engine.store.load('woodland')
  const stream = endlessChunks(1024 * 1024, '1') // malicious under-reported declared length
  const fetch = t.mock.method(globalThis, 'fetch', async () => stream.response)
  const denied = await engine.execute('image.generate', args)
  assert.equal(denied.ok, false)
  assert.equal(denied.error.code, 'PROVIDER_ERROR')
  assert.match(denied.error.message, /size limit/)
  assert.equal(stream.cancelled, true)
  assert.ok(stream.reads <= 36, 'must not read unbounded output')
  assert.equal(fetch.mock.callCount(), 1)
  assert.deepEqual(engine.store.load('woodland'), before)

  // Positive regression: edge-connected matte is removed while the native
  // retained foreground is unchanged. Existing removeBorder logic remains.
  const b = bitmap(5, 4)
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) set(b, x, y, [220, 220, 220, 255])
  set(b, 1, 1, [12, 34, 56, 255]); set(b, 2, 1, [65, 43, 21, 255]); set(b, 2, 2, [11, 22, 33, 255])
  fetch.mock.mockImplementation(async () => new Response(JSON.stringify({ data: [{ b64_json: png(b).toString('base64') }], usage: { total_tokens: 4 } })))
  const accepted = await engine.execute('image.generate', args)
  assert.equal(accepted.ok, true, accepted.error?.message)
  assert.equal(accepted.result.asset.status, 'Draft')
  assert.equal(accepted.result.asset.width, 2)
  assert.equal(accepted.result.asset.height, 2)
  assert.deepEqual(accepted.result.asset.usage, { total_tokens: 4 })
  const a = engine.store.load('woodland').p.assets[accepted.result.assetId]
  const output = engine.store.render(a)
  assert.deepEqual(get(output, 0, 0), [12, 34, 56, 255])
  assert.deepEqual(get(output, 1, 0), [65, 43, 21, 255])
  assert.deepEqual(get(output, 1, 1), [11, 22, 33, 255])
  assert.deepEqual(get(output, 0, 1), [0, 0, 0, 0])
  assert.deepEqual(engine.store.load('woodland').p.assets.oak, before.p.assets.oak)
})
