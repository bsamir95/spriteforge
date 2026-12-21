import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine, tools } from '../core/index.js'
import { library } from '../core/content.js'
import { styles, subjects } from '../core/illustration.js'

test('catalog distinguishes sources without inventing subjects, providers or availability', () => {
  const engine = new Engine(':memory:')
  try {
    const response = engine.call('generator.catalog')
    assert.equal(response.ok, true)
    const c = response.result
    assert.deepEqual(c.subjects.map(({ id }) => id), Object.keys(subjects))
    assert.ok(c.subjects.every(({ source }) => source === 'built-in'))
    assert.deepEqual(c.styles.map(({ id }) => id), Object.keys(styles))
    const get = (id) => c.entries.find((entry) => entry.id === id)
    const names = ['built-in', 'template-based', 'ai-assisted', 'imported-sample', 'experimental']
    assert.deepEqual(c.sources.map(({ id }) => id), names)
    assert.deepEqual(c.sources.at(-1).entries, [])
    assert.deepEqual(get('bundled-sample').subjects.map(({ id }) => id), library.map(([id]) => id))
    const external = get('image-provider')
    assert.equal(tools.get(external.tool).effect, 'external')
    assert.equal(external.availability, external.providers.some(({ enabled }) => enabled) ? 'configured' : 'not-configured')
    assert.ok(!external.providers.some((p) => 'key' in p || 'endpoint' in p))
    assert.equal(engine.store.row('woodland').version, response.version)
    for (const entry of c.entries.filter(({ source, tool }) => tool && ['template-based', 'built-in'].includes(source)))
      assert.ok(tools.get(entry.tool).schema.safeParse(entry.example).success, entry.id)
    for (const { id } of c.styles)
      assert.equal(c.styles.find((x) => x.id === id).vector, !['pixel', 'watercolor'].includes(id))
    assert.equal(engine.call('style.update', { patch: { locked: true } }).ok, true)
    assert.ok(engine.call('generator.catalog').result.styles.every(({ vector }) => !vector))
  } finally { engine.store.db.close() }
})

test('catalog limits are enforced and stale previews cannot produce a changed draft or ZIP', () => {
  const engine = new Engine(':memory:')
  try {
    const catalog = engine.call('generator.catalog').result
    const { width, height, resolution } = catalog.entries.find(({ id }) => id === 'illustration').parameters
    assert.equal(width.maximum, 1024)
    assert.deepEqual([width.default,height.default,resolution.default],[192,192,80])
    assert.equal(height.minimum, 16)
    const recipe = { kind: 'oak', style: 'cartoon', width: 64, height: 96 }
    for (const [key, value] of [['width', width.maximum + 1], ['height', height.minimum - 1]])
      assert.equal(engine.call('generator.preview', { ...recipe, [key]: value }).ok, false)
    const tooMuch = Array(5).fill({ ...recipe, width: 1024, height: 1024 })
    assert.equal(engine.call('generator.compare', { items: tooMuch }).ok, false)
    const compared = engine.call('generator.compare', { items: [recipe] })
    assert.equal(compared.ok, true)
    const locked = engine.call('style.update', { patch: { locked: true } })
    assert.equal(locked.ok, true)
    for (const tool of ['generator.variants', 'generator.pack'])
      assert.equal(engine.call(tool, { items: [recipe], expectedVersion: compared.version }).error.code, 'CONFLICT')
    assert.equal(engine.call('generator.create', { ...recipe, expectedVersion: compared.version }).error.code, 'CONFLICT')
    const refreshed = engine.call('generator.preview', recipe)
    assert.equal(refreshed.result.vector, false)
    assert.equal(engine.call('generator.create', { ...recipe, expectedVersion: refreshed.version }).ok, true)
  } finally { engine.store.db.close() }
})
