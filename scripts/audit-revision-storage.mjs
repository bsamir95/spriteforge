// Full-Git-only source audit: read the existing large project, operate on
// disposable SQLite files, verify the real CLI backup/restore and browser
// recovery reader. No production DB, new tool ID, format, or migration.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { gzipSync, gunzipSync, deflateRawSync, inflateRawSync } from 'node:zlib'
import { Engine } from '../core/index.js'
import { readWorkspaceBackup } from '../core/workspace-backup.js'

const input = new URL('../sample/character-scene-field-pro/evidence/runtime/scene-field.spriteforge', import.meta.url)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const runCli = (db, args) => JSON.parse(execFileSync(process.execPath, ['cli.js', ...args], {
  cwd: new URL('../', import.meta.url),
  env: { ...process.env, SPRITEFORGE_DB: db },
  encoding: 'utf8', timeout: 120000,
})).result
function metrics(db, file, projectId) {
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  const { count: revisions, bytes: revisionBytes } = db.prepare(
    'SELECT count(*) AS count,sum(length(CAST(doc AS BLOB))) AS bytes FROM revisions WHERE project=?'
  ).get(projectId)
  const { count: blobs, bytes: blobBytes } = db.prepare(
    'SELECT count(*) AS count,sum(length(data)) AS bytes FROM blobs'
  ).get()
  const pages = db.prepare('PRAGMA page_count').get().page_count, pageBytes = db.prepare('PRAGMA page_size').get().page_size
  return { revisions, revisionBytes, blobs, blobBytes, pages, pageBytes, databaseBytes: statSync(file).size }
}
// Row-by-row, length-framed hashes cover all fields (including every original
// revision TEXT and every compressed pixel BLOB), not just current project.
function proof(db) {
  const tables = { projects: 'id', revisions: 'n', snapshots: 'project,name', audit: 'n', blobs: 'id' }
  return Object.fromEntries(Object.entries(tables).map(([name, order]) => {
    const hash = createHash('sha256')
    let count = 0
    for (const row of db.prepare('SELECT * FROM ' + name + ' ORDER BY ' + order).iterate()) {
      for (const [key, value] of Object.entries(row)) {
        const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
        hash.update(key + ':' + bytes.length + ':').update(bytes)
      }
      count++
    }
    return [name, { count, sha256: hash.digest('hex') }]
  }))
}
const dir = mkdtempSync(join(tmpdir(), 'sf-revision-storage-audit-'))
const active = join(dir, 'active.sqlite'), plain = join(dir, 'plain.sqlite'), compact = join(dir, 'compact.sqlite')
const zipped = join(dir, 'compact.sqlite.gz'), extracted = join(dir, 'extracted.sqlite'), restored = join(dir, 'restored.sqlite')
let engine, reopened
try {
  const source = readFileSync(input), sourceHash = sha(source)
  assert.equal(sourceHash, 'ee7282b2e66d95f620dc188926b32a418c0046228613ad8e139e532637ebea51', 'Frozen benchmark fixture changed; review before comparing storage results')
  engine = new Engine(active)
  const call = (tool, args) => {
    const r = engine.call(tool, args)
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  const projectId = call('project.import_file', { data: source.toString('base64') }).id
  const initial = engine.store.load(projectId)
  const asset = Object.values(initial.p.assets).find(a => !a.approved)
  assert.ok(asset, 'Fixture needs an editable asset')
  call('history.snapshot', { projectId, name: 'Before audit edits' })
  const before = metrics(engine.store.db, active, projectId)
  const beforeBlobs = proof(engine.store.db).blobs
  const revisions = [initial.r.doc]
  for (let i = 0; i < 5; i++) {
    call('asset.update', { projectId, assetId: asset.id, patch: { description: 'Audit measurement ' + i } })
    revisions.push(engine.store.load(projectId).r.doc)
  }
  const after = metrics(engine.store.db, active, projectId)
  assert.deepEqual(proof(engine.store.db).blobs, beforeBlobs, 'Metadata-only writes must not add or modify raster BLOBs')
  assert.equal(after.revisions - before.revisions, 5)
  assert.ok(after.revisionBytes - before.revisionBytes > 5_000_000)
  assert.ok(after.databaseBytes > before.databaseBytes)
  // Every metadata revision remains exact across Undo/Redo (not regenerated JSON).
  for (let i = 4; i >= 0; i--) {
    call('history.undo', { projectId })
    assert.equal(engine.store.load(projectId).r.doc, revisions[i])
  }
  for (let i = 1; i <= 5; i++) {
    call('history.redo', { projectId })
    assert.equal(engine.store.load(projectId).r.doc, revisions[i])
  }
  call('history.undo', { projectId }) // retain live redo in the archived database
  assert.equal(engine.store.load(projectId).r.doc, revisions[4])
  assert.equal(JSON.parse(engine.store.row(projectId).redo).length, 1)
  // Explicit temporary fixture approval, not approval of the user's artwork.
  call('asset.approve', { projectId: 'woodland', assetId: 'oak', approved: true, confirm: true })
  const approved = engine.store.load('woodland')
  assert.equal(approved.p.assets.oak.approved, true)
  assert.equal(engine.call('history.undo', { projectId: 'woodland' }).error?.code, 'APPROVED')
  assert.deepEqual(engine.store.load('woodland'), approved)
  // Measure lossless per-revision DEFLATE potential only. This is NOT an
  // alternative working SQLite format or a claim about actual active DB bytes.
  let deflatedRevisionBytes = 0
  for (const { doc } of engine.store.db.prepare('SELECT doc FROM revisions WHERE project=? ORDER BY n').iterate(projectId)) {
    const bytes = Buffer.from(doc, 'utf8'), compressed = deflateRawSync(bytes, { level: 3 })
    assert.deepEqual(inflateRawSync(compressed, { maxOutputLength: bytes.length }), bytes)
    deflatedRevisionBytes += compressed.length
  }
  // Source-only candidate for a future versioned, lossless delta codec:
  // keep the first full document and encode each next document as a single
  // byte-range replacement between exact common prefix/suffix. This estimates
  // payload only (no index, header, checkpoints, DB pages or CPU claim).
  let deltaReplacementBytes=0, maxReplacement=0
  for(let i=1;i<revisions.length;i++){
    const previous=Buffer.from(revisions[i-1],'utf8'), next=Buffer.from(revisions[i],'utf8')
    let prefix=0,suffix=0
    const shared=Math.min(previous.length,next.length)
    while(prefix<shared&&previous[prefix]===next[prefix])prefix++
    while(suffix<shared-prefix&&previous[previous.length-1-suffix]===next[next.length-1-suffix])suffix++
    const replacement=next.subarray(prefix,next.length-suffix)
    assert.deepEqual(Buffer.concat([previous.subarray(0,prefix),replacement,previous.subarray(previous.length-suffix)]),next)
    deltaReplacementBytes+=replacement.length
    maxReplacement=Math.max(maxReplacement,replacement.length)
  }
  const deltaPayloadBytes=Buffer.byteLength(revisions[0])+deltaReplacementBytes
  const exported = call('project.export_file', { projectId }).data
  const archiveProof = proof(engine.store.db)
  const ordinary = runCli(active, ['workspace-backup', plain])
  const vacuum = runCli(active, ['workspace-backup', compact, '--compact'])
  assert.deepEqual(proof(engine.store.db), archiveProof)
  const originalBackup = readFileSync(compact)
  writeFileSync(zipped, gzipSync(originalBackup, { level: 6 }), { flag: 'wx' })
  writeFileSync(extracted, gunzipSync(readFileSync(zipped)), { flag: 'wx' })
  assert.deepEqual(readFileSync(extracted), originalBackup, 'ordinary gzip wrapper must be byte-exact')
  const recovered = runCli(active, ['workspace-restore', extracted, restored])
  assert.deepEqual(recovered.counts, vacuum.counts)
  const readBack = new DatabaseSync(restored, { readOnly: true })
  try { assert.deepEqual(proof(readBack), archiveProof) } finally { readBack.close() }
  reopened = new Engine(restored)
  assert.deepEqual(proof(reopened.store.db), archiveProof)
  const restoredExport = reopened.call('project.export_file', { projectId })
  assert.ok(restoredExport.ok, restoredExport.error?.message)
  assert.equal(restoredExport.result.data, exported)
  assert.equal(reopened.store.load(projectId).r.doc, revisions[4])
  assert.ok(reopened.call('history.redo', { projectId }).ok)
  assert.equal(reopened.store.load(projectId).r.doc, revisions[5])
  assert.equal(reopened.call('history.undo', { projectId: 'woodland' }).error?.code, 'APPROVED')
  // Also use the existing browser recovery reader on the plain extracted copy.
  assert.ok((await readWorkspaceBackup(originalBackup)).projects.some(x => x.id === projectId))
  assert.equal((await readWorkspaceBackup(originalBackup, projectId)).data, exported)
  assert.deepEqual(proof(engine.store.db), archiveProof, 'backup and restore must leave original workspace history intact')
  assert.equal(sha(readFileSync(input)), sourceHash)
  console.log(JSON.stringify({
    inputBytes: source.length, inputSha256: sourceHash, editCount: 5, before, after,
    growthBytes: after.databaseBytes - before.databaseBytes,
    deflatedRevisionBytes, deflateEstimateOnly: true,
    deltaPayloadBytes, deltaReplacementBytes, maxReplacement, deltaEstimateOnly: true,
    backupBytes: ordinary.bytes, vacuumBackupBytes: vacuum.bytes,
    ordinaryGzipBytes: statSync(zipped).size, gzipExtractedBytes: statSync(extracted).size,
    restoredBytes: recovered.bytes, backupSha256: sha(originalBackup), exactBackupBytes: true,
    exactHistoricalRows: archiveProof, exactExportSha256: sha(Buffer.from(exported, 'base64')),
    exactUndoRedo: true, snapshotAndRedoRetained: true, approvedUndoBlocked: true,
    browserRecoveryExact: true, originalSourceUnchanged: true, runtimeFormatChanged: false,
  }, null, 2))
} finally {
  reopened?.store.db.close()
  engine?.store.db.close()
  rmSync(dir, { recursive: true, force: true })
}
