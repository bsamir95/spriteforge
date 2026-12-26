import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

test('configured ComfyUI image retrieval uses the same streamed response cap and preserves original native PNG', { timeout: 10_000 }, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'sf-comfy-bounds-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const workflow = join(dir, 'workflow.json')
  writeFileSync(workflow, '{"node":{"inputs":{"prompt":"__PROMPT__","seed":"__SEED__"}}}')
  process.env.SPRITEFORGE_COMFY_WORKFLOW = workflow
  process.env.SPRITEFORGE_COMFY_MODEL = 'fixture-model'
  process.env.SPRITEFORGE_COMFY_URL = 'http://127.0.0.1:8188'
  const { Engine } = await import('../core/index.js')
  const { bitmap, set, png, get } = await import('../core/raster.js')
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const args = { provider: 'comfyui', model: 'fixture-model', prompt: 'Fixture', confirm: true, removeBorder: true }
  const before = engine.store.load('woodland')
  const b = bitmap(3, 3)
  set(b, 1, 1, [1, 2, 3, 255])
  let reject = true, reads = 0, cancelled = false
  const calls = []
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(new URL(url).pathname)
    if (url.endsWith('/prompt')) return new Response('{"prompt_id":"fixture-job"}')
    if (url.endsWith('/history/fixture-job')) return new Response('{"fixture-job":{"outputs":{"node":{"images":[{"type":"output","filename":"fixture.png"}]}}}}')
    if (new URL(url).pathname !== '/view') throw Error('Unexpected fixture route')
    if (!reject) return new Response(png(b))
    const chunk = new Uint8Array(1024 * 1024)
    return new Response(new ReadableStream({
      pull(c) { reads++; c.enqueue(chunk) },
      cancel() { cancelled = true },
    }))
  })
  const denied = await engine.execute('image.generate', args)
  assert.equal(denied.ok, false)
  assert.equal(denied.error.code, 'PROVIDER_ERROR')
  assert.equal(cancelled, true)
  assert.ok(reads <= 26)
  assert.deepEqual(engine.store.load('woodland'), before)
  assert.deepEqual(calls, ['/prompt', '/history/fixture-job', '/view'])
  reject = false
  const accepted = await engine.execute('image.generate', args)
  assert.equal(accepted.ok, true, accepted.error?.message)
  assert.deepEqual(calls, ['/prompt', '/history/fixture-job', '/view', '/prompt', '/history/fixture-job', '/view'])
  const a = engine.store.load('woodland').p.assets[accepted.result.assetId]
  assert.equal(a.width, 1); assert.equal(a.height, 1)
  assert.equal(a.jobId, 'fixture-job')
  assert.deepEqual(get(engine.store.render(a), 0, 0), [1, 2, 3, 255])
})
