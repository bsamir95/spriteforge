import { DatabaseSync } from 'node:sqlite'
import { constants, copyFileSync, linkSync, mkdtempSync, readdirSync, rmdirSync, statSync, unlinkSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function backupProjectDatabase(source, destination) {
  if (!source || !destination) throw new Error('Pass an existing Spriteforge database and a new backup filename')
  const input = resolve(source), output = resolve(destination)
  if (!statSync(input).isFile()) throw new Error('The source must be an existing Spriteforge database')
  // Compact, consistent SQLite snapshot including committed WAL pages. Put it on
  // the destination volume, validate it, then publish without replacing a file.
  const dir = mkdtempSync(join(dirname(output), '.spriteforge-backup-'))
  const file = join(dir, 'backup.sqlite')
  try {
    const db = new DatabaseSync(input, { readOnly: true })
    try {
      db.exec('PRAGMA busy_timeout=5000')
      const required = db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('blobs','projects','revisions','snapshots','audit')").get().n
      if (required !== 5) throw new Error('Source is not a Spriteforge workspace database')
      db.prepare('VACUUM INTO ?').run(file)
    } finally { db.close() }
    const check = new DatabaseSync(file, { readOnly: true })
    try {
      const integrity = check.prepare('PRAGMA integrity_check').all()
      if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') throw new Error('Backup failed SQLite integrity check')
    } finally { check.close() }
    try { linkSync(file, output) } catch (error) {
      if (error.code === 'EEXIST') throw new Error('The backup destination already exists')
      // Restricted or non-NTFS destinations may not support hard links. COPYFILE_EXCL
      // still refuses to replace any existing file; success is reported only after the full copy.
      if (!['EPERM', 'ENOSYS', 'ENOTSUP', 'EOPNOTSUPP', 'EXDEV'].includes(error.code))
        throw new Error('Cannot publish backup on this filesystem', { cause: error })
      try { copyFileSync(file, output, constants.COPYFILE_EXCL) } catch (copyError) {
        if (copyError.code === 'EEXIST') throw new Error('The backup destination already exists')
        throw new Error('Cannot publish backup on this filesystem', { cause: copyError })
      }
    }
    return output
  } finally {
    // Only remove this invocation's private nonrecursive scratch files.
    for (const name of readdirSync(dir)) unlinkSync(join(dir, name))
    rmdirSync(dir)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [, , src, dest] = process.argv
    console.log('Verified backup: ' + backupProjectDatabase(src, dest))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
