import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { unzipSync } from 'fflate'
import pkg from '../package.json' with { type: 'json' }
import { validateSourceInventory, sourcePreviewLimits } from './source-preview-policy.js'

const name = 'Spriteforge-' + pkg.version
const source = resolve(process.argv[2] ?? 'output/release/' + name + '-source.zip')
const root = await mkdtemp(join(tmpdir(), 'spriteforge-source-release-'))
const checkout = join(root, name)
try {
  const bytes = await readFile(source)
  const expected = (await readFile(source + '.sha256', 'utf8')).split(/\s+/)[0]
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, 'Source ZIP fingerprint')
  assert.ok(bytes.length <= sourcePreviewLimits.archiveBytes, 'Source preview exceeds compressed byte budget')
  const files = unzipSync(bytes)
  assert.ok(Object.values(files).reduce((total, contents) => total + contents.length, 0) <= sourcePreviewLimits.unpackedBytes,
    'Source preview exceeds unpacked byte budget')
  const inventory = name + '/SOURCE-FILES.json'
  const manifest = JSON.parse(Buffer.from(files[inventory]))
  validateSourceInventory(manifest)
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
  const npm = process.env.npm_execpath ? [process.execPath, [process.env.npm_execpath], {}]
    : ['npm', [], { shell:process.platform === 'win32' }]
  const npmArgs = args => [...npm[1], ...args]
  run(npm[0], npmArgs(['ci', '--no-audit', '--no-fund']), npm[2])
  // The curated ZIP must contain the same unmodified upstream browser
  // scripts and complete licenses as the verified source checkout.
  run(process.execPath, ['scripts/vendor-runtime.js'])
  // A preview cannot pass the complete Git regression because most historical
  // editable/pilot/research archives are intentionally not distributed here.
  const full = spawnSync(npm[0], npmArgs(['test']), {
    cwd:checkout, encoding:'utf8', timeout:30_000, ...npm[2],
  })
  if (full.error) throw full.error
  assert.equal(full.status, 1, 'Full test command must fail closed in an extracted source preview')
  assert.match(full.stderr + full.stdout, /Run npm run test:source.*full Git checkout/)
  run(npm[0], npmArgs(['run','test:source']), npm[2])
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
  console.log('PASS: clean curated source ZIP, npm ci, explicit npm run test:source, full-suite guard, actual Phaser/Godot scene export, served linked-style SVG and identical repack. Full npm test requires the Git checkout.')
} finally {
  await rm(root, { recursive:true, force:true })
}
