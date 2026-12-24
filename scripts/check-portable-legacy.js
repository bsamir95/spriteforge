// Full source checkout compatibility gate. Runtime npm package intentionally
// omits these proof archives. Import each in a fresh, isolated memory DB.
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Engine } from '../core/index.js'

const sample = fileURLToPath(new URL('../sample/', import.meta.url))
const paths = (await readdir(sample, { recursive: true }))
  .filter(path => path.endsWith('.spriteforge')).sort()
if (!paths.length) throw Error('No source-checkout project archives found')
const results = []
for (const path of paths) {
  let engine
  try {
    const data = await readFile(join(sample, path))
    engine = new Engine(':memory:')
    const reply = await engine.execute('project.import_file', { data: data.toString('base64') }, 'compatibility')
    results.push({ path, bytes: data.length, ok: reply.ok, ...(!reply.ok ? { error: reply.error } : {}) })
  } catch (error) {
    results.push({ path, ok: false, error: String(error) })
  } finally { engine?.store.db.close() }
  if (results.length % 20 === 0) console.log(`${results.length}/${paths.length}`)
}
const failed = results.filter(row => !row.ok)
console.log(JSON.stringify({ total: results.length, passed: results.length - failed.length, failed }, null, 2))
if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(results, null, 2))
if (failed.length) process.exitCode = 1
