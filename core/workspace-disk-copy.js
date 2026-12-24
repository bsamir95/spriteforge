import { DatabaseSync, backup } from 'node:sqlite'
import { open, mkdtemp, link, lstat, rm, stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

const header = Buffer.from('SQLite format 3\0')
const columns = {
  blobs: ['id','data'],
  projects: ['id','version','head','redo'],
  revisions: ['n','project','parent','doc','operation','created'],
  audit: ['n','project','detail'],
  snapshots: ['project','name','head'],
}
const tableSql = {
  blobs:'CREATE TABLE blobs (id TEXT PRIMARY KEY, data BLOB NOT NULL)',
  projects:'CREATE TABLE projects (id TEXT PRIMARY KEY, version INTEGER, head INTEGER, redo TEXT)',
  revisions:'CREATE TABLE revisions (n INTEGER PRIMARY KEY, project TEXT, parent INTEGER, doc TEXT, operation TEXT, created TEXT)',
  audit:'CREATE TABLE audit (n INTEGER PRIMARY KEY, project TEXT, detail TEXT)',
  snapshots:'CREATE TABLE snapshots (project TEXT,name TEXT,head INTEGER,PRIMARY KEY(project,name))',
}
const canonicalSql = sql => sql?.replace(/\s+/g,'').toLowerCase()
const sidecars = ['', '-wal', '-shm', '-journal']

async function ensureNewDestination(file) {
  for (const suffix of sidecars) {
    try {
      await lstat(file + suffix)
      throw Error('Destination or matching SQLite sidecar already exists. Choose a new filename.')
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }
}

async function checkStandalone(file) {
  const input = await open(file, 'r')
  try {
    const bytes = Buffer.alloc(100)
    const { bytesRead } = await input.read(bytes, 0, bytes.length, 0)
    if (bytesRead !== bytes.length || !bytes.subarray(0, header.length).equals(header))
      throw Error('File is not a valid SQLite workspace backup')
    if (bytes[18] !== 1 || bytes[19] !== 1)
      throw Error('Restore requires a standalone SQLite backup, not a live WAL database. Create a backup first.')
  } finally { await input.close() }
  for (const suffix of sidecars.slice(1)) {
    try {
      await lstat(file + suffix)
      throw Error('Restore source has matching SQLite sidecars. Use a standalone workspace backup.')
    } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
}

function verify(db) {
  db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; PRAGMA cell_size_check=ON;')
  // Full restore is a new, executable database, not just extraction of a
  // validated project. Reject unknown schema objects/triggers/virtual tables.
  const schema = db.prepare('PRAGMA main.table_list').all().filter(x=>!x.name.startsWith('sqlite_'))
  if (schema.length !== Object.keys(columns).length ||
      Object.entries(columns).some(([name, expected]) => {
        const table = schema.find(x=>x.schema==='main' && x.name===name && x.type==='table')
        if (!table) return true
        const actual = db.prepare('PRAGMA main.table_xinfo(' + name + ')').all()
        return actual.length !== expected.length || actual.some((col,i)=>col.name!==expected[i] || col.hidden!==0)
      }) ||
      db.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL").all()
        .some(row=>row.type!=='table' || !Object.hasOwn(tableSql,row.name) || canonicalSql(row.sql)!==canonicalSql(tableSql[row.name])))
    throw Error('File is not a supported Spriteforge workspace schema')
  const result = db.prepare('PRAGMA integrity_check(1)').all()
  if (result.length !== 1 || result[0].integrity_check !== 'ok')
    throw Error('Workspace backup failed the integrity check')
  // Detect broken project heads and snapshot references. Neither query
  // assembles blob contents or project documents in JS memory.
  if (db.prepare('SELECT 1 FROM projects p LEFT JOIN revisions r ON r.n=p.head AND r.project=p.id WHERE r.n IS NULL LIMIT 1').get() ||
      db.prepare('SELECT 1 FROM snapshots s LEFT JOIN revisions r ON r.n=s.head AND r.project=s.project WHERE r.n IS NULL LIMIT 1').get())
    throw Error('Workspace has a missing project head or snapshot revision')
  return Object.fromEntries(Object.keys(columns).map(name=>[name,db.prepare('SELECT COUNT(*) AS count FROM '+name).get().count]))
}

function readOnly(file) {
  const db = new DatabaseSync(file, { readOnly: true, allowExtension: false, timeout: 5000 })
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; PRAGMA busy_timeout=5000;')
    return db
  } catch(error) { db.close(); throw error }
}

// SQLite online backup writes pages directly to disk. Only a newly created,
// same-directory temp file is ever writable. Publish via a no-clobber hard
// link (same filesystem, atomic visibility); never rename over another DB.
export async function copyWorkspaceFile(sourcePath, destinationPath, { restore = false, compact = false } = {}) {
  if (typeof sourcePath!=='string' || !sourcePath || sourcePath===':memory:' || typeof destinationPath!=='string' || !destinationPath)
    throw Error('Choose a file-backed source database and a new destination path')
  if (restore && compact) throw Error('Restore does not compact; use workspace-backup --compact to create a compact copy.')
  const source = resolve(sourcePath), destination = resolve(destinationPath)
  if (source === destination) throw Error('Source and destination must be different files')
  await ensureNewDestination(destination)
  if (!(await stat(source)).isFile()) throw Error('Source must be an existing workspace file')
  if (restore) await checkStandalone(source)
  const dir = await mkdtemp(join(dirname(destination), '.spriteforge-workspace-'))
  const temp = join(dir, 'workspace.sqlite')
  let input
  try {
    input = readOnly(source)
    // Validate source schema before copying. Integrity of the finished
    // snapshot is checked below, even when the live source changes.
    verify(input)
    await backup(input, temp, { rate: 128 })
    input.close()
    input = null
    const writable = new DatabaseSync(temp, { allowExtension: false, timeout: 5000 })
    try {
      writable.exec('PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=5000;')
      if (writable.prepare('PRAGMA journal_mode=DELETE').get().journal_mode !== 'delete')
        throw Error('Could not finalize standalone workspace snapshot')
      if (compact) writable.exec('VACUUM')
      if (writable.prepare('PRAGMA journal_mode').get().journal_mode!=='delete')
        throw Error('Workspace snapshot must remain standalone')
    } finally { writable.close() }
    const final = readOnly(temp)
    let counts
    try { counts = verify(final) } finally { final.close() }
    await checkStandalone(temp)
    const handle=await open(temp,'r+')
    try { await handle.sync() } finally { await handle.close() }
    const { size } = await stat(temp)
    await ensureNewDestination(destination)
    // EEXIST is a deliberate fail-closed condition, including races. Some
    // filesystems do not support hard links: choose a normal local folder.
    await link(temp,destination)
    return { file:destination, bytes:size, standalone:true, compacted:!!compact, counts }
  } finally {
    input?.close()
    await rm(dir,{recursive:true,force:true})
  }
}
