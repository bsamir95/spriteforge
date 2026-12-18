import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Engine } from '../core/index.js'
import { Store } from '../core/store.js'
import { bitmap, get, set } from '../core/raster.js'
import { backupProjectDatabase } from '../scripts/backup-project-db.js'

function run(engine, tool, args) {
  const r = engine.call(tool, args)
  assert.ok(r.ok, r.error?.message)
  return r.result
}

function fixture(store) {
  const { p } = store.load('woodland')
  const image = bitmap(32, 32)
  set(image, 5, 6, [12, 34, 56, 255])
  const a = store.add(p, 'Cache', 'Characters', [{ name: 'Ink', image }])
  a.skeleton = {
    bones: [{ id: 'root', offset: [0, 0] }], chains: [],
    bindings: [{ layerId: a.layers[0].id, boneId: 'root', pivot: [0, 0] }],
  }
  return a
}

test('render cache keys follow actual pixels and transforms, not frame timing or caller-owned buffers', () => {
  const store = new Store(':memory:')
  try {
    const a = fixture(store)
    const exact = Buffer.from(store.render(a).data)
    const same = store.render(a)
    assert.equal(store.renderCacheStats().hits, 1)
    same.data.fill(0)
    a.frames[0].duration *= 2
    a.frames[0].tag = 'Changed label'
    assert.deepEqual(store.render(a).data, exact)
    assert.equal(store.renderCacheStats().hits, 2)
    a.frames[0].bonePose = { root: { x: 2 } }
    assert.deepEqual(get(store.render(a), 7, 6), [12, 34, 56, 255])
    a.frames[0].overrides[a.layers[0].id] = { x: 3 }
    assert.deepEqual(get(store.render(a), 10, 6), [12, 34, 56, 255])
    a.layers[0].visible = false
    assert.equal(get(store.render(a), 10, 6)[3], 0)
    assert.equal(get(store.render(a, 0, a.layers[0].id), 10, 6)[3], 255)
    assert.ok(store.renderCacheStats().entries >= 5)
  } finally { store.db.close() }
})

test('render cache does not resurrect a rolled-back blob', () => {
  const store = new Store(':memory:')
  try {
    const a = fixture(store)
    store.db.exec('BEGIN IMMEDIATE')
    const transient = bitmap(32, 32)
    set(transient, 4, 5, [61, 62, 63, 255])
    a.frames[0].overrides[a.layers[0].id] = { pixels: store.put(transient) }
    assert.deepEqual(get(store.render(a), 4, 5), [61, 62, 63, 255])
    assert.deepEqual(get(store.render(a), 4, 5), [61, 62, 63, 255])
    store.db.exec('ROLLBACK')
    assert.throws(() => store.render(a), /Missing pixel data/)
    a.frames[0].overrides = {}
    assert.deepEqual(get(store.render(a), 5, 6), [12, 34, 56, 255])
  } finally { store.db.close() }
})

test('render cache obeys its byte budget and drops least recently used entries', () => {
  const store = new Store(':memory:', { renderCacheBytes: 4 * 32 * 32 * 4 })
  try {
    const a = fixture(store)
    const renderAt = (x) => {
      a.frames[0].bonePose = { root: { x } }
      return store.render(a)
    }
    for (const x of [0, 1, 2, 3, 0, 4]) renderAt(x)
    assert.equal(store.renderCacheStats().hits, 1)
    assert.equal(store.renderCacheStats().evictions, 1)
    assert.equal(store.renderCacheStats().entries, 4)
    assert.ok(store.renderCacheStats().bytes <= store.renderCacheStats().budget)
    renderAt(0)
    assert.equal(store.renderCacheStats().hits, 2)
    renderAt(1)
    assert.equal(store.renderCacheStats().hits, 2)
    assert.equal(store.renderCacheStats().evictions, 2)
  } finally { store.db.close() }
})

test('committed edits recover after process loss and backups include committed WAL state', { timeout: 20000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'spriteforge-recovery-test-'))
  const database = join(dir, 'studio.sqlite'), saved = join(dir, 'backup.sqlite')
  const initial = new Engine(database)
  const made = run(initial, 'asset.create', { name: 'Committed', width: 16, height: 16 })
  const assetId = made.assetId
  const layerId = made.asset.layers[0].id
  run(initial, 'draw.set_pixel', { assetId, layerId, x: 4, y: 6, color: '#f51f6b' })
  const before = initial.store.row('woodland').version
  let child
  const cwd = fileURLToPath(new URL('../', import.meta.url))
  try {
    // Keep the writer open: the backup must include changes still present in the live WAL.
    assert.equal(backupProjectDatabase(database, saved), saved)
    const backupContent = readFileSync(saved)
    assert.throws(() => backupProjectDatabase(database, saved), /already exists/)
    assert.deepEqual(readFileSync(saved), backupContent)
    initial.store.db.close()
    const code = [
      "import { Store } from './core/store.js'",
      "const store = new Store(process.env.TEST_DB)",
      "const { p, row } = store.load('woodland')",
      "store.db.exec('BEGIN IMMEDIATE')",
      "p.assets[process.env.TEST_ASSET].name = 'Interrupted'",
      "store.save(p, row, 'Interrupted edit')",
      "process.stdout.write('uncommitted', () => setInterval(() => {}, 60000))",
    ].join('\n')
    child = spawn(process.execPath, ['--input-type=module', '-e', code], {
      cwd, env: { ...process.env, TEST_DB: database, TEST_ASSET: assetId },
      stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    })
    let stderr = ''
    child.stderr.on('data', (chunk) => { stderr += chunk })
    const exited = once(child, 'exit')
    const marker = await Promise.race([once(child.stdout, 'data').then(([bytes]) => bytes.toString()), exited.then(() => '')])
    assert.match(marker, /uncommitted/, stderr)
    child.kill()
    await exited
    for (const path of [database, saved]) {
      const check = new Engine(path)
      try {
        assert.equal(check.store.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
        assert.equal(check.store.row('woodland').version, before)
        const a = check.store.load('woodland').p.assets[assetId]
        assert.equal(a.name, 'Committed')
        assert.deepEqual(get(check.store.render(a), 4, 6), [245, 31, 107, 255])
        run(check, 'asset.update', { assetId, patch: { name: 'Resumed' } })
        assert.equal(check.store.row('woodland').version, before + 1)
      } finally { check.store.db.close() }
    }
  } finally {
    if (child && child.exitCode == null && child.signalCode == null) {
      const exited = once(child, 'exit')
      child.kill()
      await exited
    }
    if (initial.store.db.isOpen) initial.store.db.close()
    for (const name of readdirSync(dir)) unlinkSync(join(dir, name))
    rmdirSync(dir)
  }
})

test('a second editor and undo never serve stale cached pixels', () => {
  const dir = mkdtempSync(join(tmpdir(), 'spriteforge-render-version-'))
  const database = join(dir, 'studio.sqlite')
  const first = new Engine(database), second = new Engine(database)
  try {
    const a = run(first, 'asset.create', { name: 'Two editors', width: 16, height: 16 })
    const { assetId } = a, layerId = a.asset.layers[0].id
    run(first, 'skeleton.add_bone', { assetId, boneId: 'root', offset: [0, 0] })
    run(first, 'skeleton.bind_layer', { assetId, layerId, boneId: 'root', pivot: [0, 0] })
    const before = run(first, 'render.preview', { assetId }).data
    assert.equal(run(first, 'render.preview', { assetId }).data, before)
    assert.ok(first.store.renderCacheStats().hits >= 1)
    run(second, 'draw.set_pixel', { assetId, layerId, frame: 0, x: 3, y: 4, color: '#f08f50' })
    const changed = run(first, 'render.preview', { assetId }).data
    assert.notEqual(changed, before)
    run(second, 'history.undo', {})
    assert.equal(run(first, 'render.preview', { assetId }).data, before)
    run(second, 'history.redo', {})
    assert.equal(run(first, 'render.preview', { assetId }).data, changed)
  } finally {
    first.store.db.close()
    second.store.db.close()
    for (const name of readdirSync(dir)) unlinkSync(join(dir, name))
    rmdirSync(dir)
  }
})
