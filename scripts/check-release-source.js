import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { unzipSync } from 'fflate'
import pkg from '../package.json' with { type: 'json' }

const name = 'Spriteforge-' + pkg.version
const source = resolve(process.argv[2] ?? 'output/release/' + name + '-source.zip')
const root = await mkdtemp(join(tmpdir(), 'spriteforge-source-release-'))
const checkout = join(root, name)
try {
  const bytes = await readFile(source)
  const expected = (await readFile(source + '.sha256', 'utf8')).split(/\s+/)[0]
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, 'Source ZIP fingerprint')
  const files = unzipSync(bytes)
  const inventory = name + '/SOURCE-FILES.json'
  const manifest = JSON.parse(Buffer.from(files[inventory]))
  assert.equal(manifest.schemaVersion, 1)
  assert.deepEqual(Object.keys(files).filter(path => path !== inventory).sort(),
    manifest.paths.map(path => name + '/' + path).sort(), 'Source ZIP inventory')
  for (const [archivePath, contents] of Object.entries(files)) {
    const segments = archivePath.split('/')
    assert.equal(segments.shift(), name, 'Unexpected source ZIP top-level path')
    assert.ok(segments.length && segments.every(segment => /^[A-Za-z0-9_.-]+$/.test(segment) && segment !== '.' && segment !== '..'),
      'Unsafe source ZIP path: ' + archivePath)
    const target = join(checkout, ...segments)
    await mkdir(dirname(target), { recursive:true })
    await writeFile(target, contents)
  }
  function run(cmd, args, options = {}) {
    const res = spawnSync(cmd, args, { cwd:checkout, stdio:'inherit', timeout:240_000, ...options })
    if (res.error) throw res.error
    assert.equal(res.status, 0, cmd + ' ' + args.join(' '))
  }
  // Do not reuse checkout node_modules: install the extracted archive's lock.
  if (process.env.npm_execpath) run(process.execPath, [process.env.npm_execpath, 'ci', '--no-audit', '--no-fund'])
  else run('npm', ['ci', '--no-audit', '--no-fund'], { shell:process.platform === 'win32' })
  run(process.execPath, ['--test', 'tests/base-tile-atlas.test.js', 'tests/terrain-variety.test.js',
    'tests/style-family-production.test.js', 'tests/reference-formats.test.js'])
  // Existing acceptance fixture drives real scene export through compact MCP
  // and checks both packages plus pinned Phaser runtime and its license.
  run(process.execPath, ['scripts/fixtures/editable-terrain-scene/check-mcp.js', 'output/source-proof'])
  await writeFile(join(checkout,'verify-source-web.mjs'), `
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { testServer } from './scripts/test-server.js'
const studio = await testServer()
try {
  const source = await fetch(studio.url + '/')
  assert.equal(source.status, 200)
  const sample = await fetch(studio.url + '/style-family-example.svg')
  assert.equal(sample.status, 200)
  assert.match(sample.headers.get('content-type') ?? '', /^image\\/svg\\+xml/)
  assert.deepEqual(Buffer.from(await sample.arrayBuffer()), await readFile('public/style-family-example.svg'))
} finally { await studio.stop() }
`)
  run(process.execPath, ['verify-source-web.mjs'])
  run(process.execPath, ['scripts/release.js'])
  assert.ok((await readFile(join(checkout,'output','release',name + '-source.zip'))).equals(bytes), 'Repacking the extracted source ZIP should be byte-identical')
  console.log('PASS: clean extracted source ZIP, npm ci, fixture regressions, actual Phaser/Godot scene export, and served linked-style SVG.')
} finally {
  await rm(root, { recursive:true, force:true })
}
