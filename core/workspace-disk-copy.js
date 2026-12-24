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

function verify(db, restore = false) {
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
  if (restore) verifyHistory(db)
  return Object.fromEntries(Object.keys(columns).map(name=>[name,db.prepare('SELECT COUNT(*) AS count FROM '+name).get().count]))
}

// A DB can have valid SQLite pages and a malformed application history.
// Restore rejects rather than rewriting any revision. Backups deliberately
// preserve even such recoverable evidence for future repair. All checks use
// SQL predicates with LIMIT 1, not a JS array of the revision documents, and
// do not apply the portable-project aggregate content limit.
function verifyHistory(db) {
  const invalid = (query, message) => {
    const row = db.prepare(query).get()
    if (row) throw Error(message + (row.revision == null ? '' : ' (revision ' + row.revision + ')'))
  }
  invalid(`SELECT p.head AS revision FROM projects p
    LEFT JOIN revisions r ON r.n=p.head AND r.project=p.id
    WHERE typeof(p.id)!='text' OR typeof(p.version)!='integer' OR p.version<1
      OR typeof(p.head)!='integer' OR r.n IS NULL LIMIT 1`,
    'Workspace has a missing project head or invalid project row')
  invalid(`SELECT s.head AS revision FROM snapshots s
    LEFT JOIN projects p ON p.id=s.project
    LEFT JOIN revisions r ON r.n=s.head AND r.project=s.project
    WHERE p.id IS NULL OR typeof(s.head)!='integer' OR r.n IS NULL LIMIT 1`,
    'Workspace has a missing snapshot revision or project')
  invalid(`SELECT r.n AS revision FROM revisions r LEFT JOIN projects p ON p.id=r.project
    LEFT JOIN revisions parent ON parent.n=r.parent AND parent.project=r.project
    WHERE p.id IS NULL OR r.n<1 OR (r.parent IS NOT NULL AND
      (typeof(r.parent)!='integer' OR parent.n IS NULL OR parent.n>=r.n)) LIMIT 1`,
    'Workspace has a missing or invalid revision parent/project')
  invalid(`SELECT n AS revision FROM revisions
    WHERE typeof(doc)!='text' OR json_valid(doc)!=1 LIMIT 1`,
    'Workspace contains malformed revision JSON')
  // json_valid must run first: other SQLite JSON functions throw on
  // malformed input. Check minimal stable properties, not current rich
  // portable schema requirements, since older revisions can predate tools.
  invalid(`SELECT n AS revision FROM revisions
    WHERE json_type(doc)!='object' OR json_type(doc,'$.id') IS NOT 'text'
      OR json_extract(doc,'$.id') IS NOT project
      OR json_type(doc,'$.name') IS NOT 'text'
      OR json_type(doc,'$.assets') IS NOT 'object'
      OR json_type(doc,'$.style') IS NOT 'object'
      OR json_type(doc,'$.categories') IS NOT 'array' LIMIT 1`,
    'Workspace contains invalid revision identity or document shape')
  // SQLite's json_extract and JS JSON.parse can disagree about duplicate
  // object members. Reject ambiguous top-level revision field names.
  invalid(`SELECT r.n AS revision FROM revisions r
    WHERE EXISTS (SELECT 1 FROM json_each(r.doc) GROUP BY key HAVING COUNT(*)>1) LIMIT 1`,
    'Workspace contains ambiguous duplicate revision fields')
  invalid(`SELECT head AS revision FROM projects
    WHERE typeof(redo)!='text' OR json_valid(redo)!=1 LIMIT 1`,
    'Workspace contains malformed redo JSON')
  invalid(`SELECT head AS revision FROM projects
    WHERE json_type(redo)!='array' LIMIT 1`,
    'Workspace redo history must be an array')
  invalid(`SELECT p.head AS revision FROM projects p JOIN json_each(p.redo) j
    LEFT JOIN revisions r ON r.n=j.value AND r.project=p.id
    WHERE j.type!='integer' OR r.n IS NULL LIMIT 1`,
    'Workspace contains a missing or invalid redo revision')
  invalid(`SELECT a.n AS revision FROM audit a LEFT JOIN projects p ON p.id=a.project
    WHERE p.id IS NULL OR typeof(a.detail)!='text' OR json_valid(a.detail)!=1 LIMIT 1`,
    'Workspace contains malformed audit JSON or missing audit project')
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
    verify(input, restore)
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
    try { counts = verify(final, restore) } finally { final.close() }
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
