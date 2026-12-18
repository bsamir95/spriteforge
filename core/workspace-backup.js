import { DatabaseSync, backup } from 'node:sqlite'
import { mkdtemp, readFile, rm, rmdir, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { exportProjectFile } from './project-file.js'

export const workspaceBackupLimit = 64 * 1024 * 1024
const sqliteHeader = Buffer.from('SQLite format 3\0')
const tables = ['projects', 'revisions', 'snapshots', 'audit', 'blobs']

async function scratch(operation) {
  const dir = await mkdtemp(join(tmpdir(), 'spriteforge-recovery-'))
  try {
    return await operation(join(dir, 'workspace.sqlite'))
  } finally {
    // The directory and all possible SQLite matching sidecars belong only to this request.
    for (const name of ['workspace.sqlite-shm', 'workspace.sqlite-wal', 'workspace.sqlite-journal', 'workspace.sqlite'])
      await rm(join(dir, name), { force: true })
    await rmdir(dir)
  }
}

function readSnapshot(file, inspect) {
  const db = new DatabaseSync(file, { readOnly: true, allowExtension: false })
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; PRAGMA cell_size_check=ON;')
    const schema = db.prepare('PRAGMA main.table_list').all()
    if (tables.some(name => !schema.some(row => row.schema === 'main' && row.name === name && row.type === 'table')))
      throw Error('File is not a Spriteforge workspace backup')
    const rows = db.prepare('PRAGMA integrity_check(1)').all()
    if (rows.length !== 1 || rows[0].integrity_check !== 'ok')
      throw Error('Workspace backup failed the integrity check')
    return inspect(db)
  } finally {
    db.close()
  }
}

export async function downloadWorkspaceBackup(store) {
  return scratch(async file => {
    await backup(store.db, file)
    // Downloads are standalone SQLite files, not a database/WAL pair.
    const writable = new DatabaseSync(file)
    try {
      if (writable.prepare('PRAGMA journal_mode=DELETE').get().journal_mode !== 'delete')
        throw Error('Could not finalize workspace backup')
    } finally {
      writable.close()
    }
    if ((await stat(file)).size > workspaceBackupLimit) throw Error('Workspace backup exceeds the 64 MiB browser limit')
    readSnapshot(file, () => true)
    return readFile(file)
  })
}

export async function readWorkspaceBackup(bytes, selectedProject) {
  if (!bytes.subarray(0, sqliteHeader.length).equals(sqliteHeader) ||
    bytes.length > workspaceBackupLimit || bytes.length < 100)
    throw Error('Choose a valid Spriteforge workspace backup under 64 MiB')
  // Reject standalone WAL-mode files: an uploaded file may be missing committed sidecar pages.
  if (bytes[18] !== 1 || bytes[19] !== 1)
    throw Error('This SQLite file may need a WAL sidecar. Choose a standalone Spriteforge backup.')
  return scratch(async file => {
    await writeFile(file, bytes, { flag: 'wx' })
    return readSnapshot(file, db => {
      if (!selectedProject) {
        const projects = db.prepare(`SELECT p.id, substr(json_extract(r.doc, '$.name'), 1, 96) AS name, r.created
          FROM projects p JOIN revisions r ON r.n=p.head AND r.project=p.id ORDER BY p.id LIMIT 2001`).all()
        if (!projects.length || projects.length > 2000 || projects.some(x => typeof x.id !== 'string' || typeof x.name !== 'string'))
          throw Error('Workspace backup has an invalid project list')
        return { projects }
      }
      const row = db.prepare(`SELECT r.doc FROM projects p JOIN revisions r ON r.n=p.head AND r.project=p.id
        WHERE p.id=?`).get(selectedProject)
      if (!row) throw Error('Project is not present in this backup')
      const p = JSON.parse(row.doc)
      if (p.id !== selectedProject) throw Error('Invalid project identity in backup')
      const archive = exportProjectFile(p, db)
      return { data: archive.data, name: p.name }
    })
  })
}
