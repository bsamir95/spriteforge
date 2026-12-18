import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { Engine } from '../core/index.js'
import { digest, Store } from '../core/store.js'

const repetitions = 3
const median = (numbers) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)]

function fixture(scale, renderCacheBytes) {
  const e = new Engine(':memory:')
  e.store.db.close()
  e.store = new Store(':memory:', { renderCacheBytes })
  const generated = e.call('generator.create_character', { motion: 'modular-study', facing: 'right', scale })
  assert.ok(generated.ok, generated.error?.message)
  const { assetId } = generated.result
  return { store: e.store, art: e.store.load('woodland').p.assets[assetId] }
}

function timed({ store, art }, indices) {
  const start = performance.now()
  const images = indices.map((index) => store.render(art, index))
  const ms = performance.now() - start
  const pixels = digest(Buffer.concat(images.map(({ data }) => data)))
  return { ms, pixels }
}

const data = []
for (const scale of [1, 2]) {
  const old = fixture(scale, 0), cached = fixture(scale, 16 * 1024 * 1024)
  try {
    const indices = old.art.frames.flatMap(({ tag }, index) => (tag === 'idle' || tag === 'walk') ? [index] : [])
    assert.equal(indices.length, 12)
    const cold = timed(cached, indices)
    const baseline = [], warm = []
    for (let i = 0; i < repetitions; i++) {
      const measured = timed(old, indices), hit = timed(cached, indices)
      assert.equal(measured.pixels, cold.pixels)
      assert.equal(hit.pixels, cold.pixels)
      baseline.push(measured.ms)
      warm.push(hit.ms)
    }
    const before = median(baseline), after = median(warm)
    data.push({
      cell: scale * 32, frames: indices.length,
      uncachedMedianMs: +before.toFixed(2), firstCachedPassMs: +cold.ms.toFixed(2),
      repeatMedianMs: +after.toFixed(2), repeatSpeedup: +(before / after).toFixed(2),
      pixelsIdentical: true, cache: cached.store.renderCacheStats(),
    })
  } finally { old.store.db.close(); cached.store.db.close() }
}
console.log(JSON.stringify(data, null, 2))
