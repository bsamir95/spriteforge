import { readFileSync, mkdirSync, readdirSync, lstatSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync, unzipSync } from 'fflate'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import pkg from '../package.json' with { type: 'json' }
import { makeSourceInventory, validateSourceInventory, sourcePreviewSamples, sourcePreviewTests, sourcePreviewLimits } from './source-preview-policy.js'

// Scan only known source trees and safe file types. Never walk the checkout
// itself, dependencies, build outputs or symlinks. This also works from a
// clean source ZIP (which intentionally has no .git directory).
const paths = [
  '.gitattributes', '.gitignore', '.github/workflows/ci.yml', 'LICENSE',
  'README.md', 'CONTRIBUTING.md', 'package-lock.json', 'package.json',
  'server.js', 'cli.js', 'mcp.js', 'sdk.js', 'sdk.d.ts',
]
const inventory = 'SOURCE-FILES.json'
const fromCheckout = existsSync('.git')
let scope
if (fromCheckout) {
  const tracked = spawnSync('git', ['ls-files', '--cached', '-z'], { encoding:'utf8' })
  if (tracked.error) throw tracked.error
  assert.equal(tracked.status, 0, tracked.stderr)
  scope = new Set(tracked.stdout.split('\0').filter(Boolean))
} else {
  assert.ok(lstatSync(inventory).isFile(), 'Build from a Git checkout or a previously extracted Spriteforge source ZIP')
  scope = validateSourceInventory(JSON.parse(readFileSync(inventory,'utf8')))
}
const allowed = {
  core: /\.(?:js|mjs|html|md)$/,
  plugins: /\.(?:js|py|txt|md)$/,
  public: /\.(?:css|html|js|svg|png)$/,
  scripts: /\.(?:js|mjs|md|gd|tscn|tres|godot|json|svg|png|py)$/,
  tests: /\.(?:test\.js|js|json|svg|png|jpe?g|md)$/,
  docs: /\.(?:md|txt|png|gif|svg|webp)$/,
}
const ignored = /^(?:node_modules|output|data|dist|build|coverage|playwright-report|test-results|private|secrets?|credentials?|__pycache__)$/i
function walk(dir, pattern) {
  assert.ok(lstatSync(dir).isDirectory(), dir)
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(entry.name) ||
      ignored.test(entry.name) || ignored.test(entry.name.split('.')[0]) || entry.isSymbolicLink()) continue
    const path = dir + '/' + entry.name
    if (entry.isDirectory()) walk(path, pattern)
    else if (entry.isFile() && pattern.test(entry.name) && scope.has(path)) paths.push(path)
  }
}
for (const [dir, pattern] of Object.entries(allowed)) walk(dir, pattern)
// All sample files are explicitly reviewed, named inputs (including the few
// .spriteforge files the source test command actually reads). No recursive
// sample scan or research payloads. The existing per-file and parent checks
// below also reject symlinks and missing files.
paths.push(...sourcePreviewSamples)
for (const path of [...sourcePreviewSamples, ...sourcePreviewTests]) {
  assert.ok(scope.has(path), 'Required source preview fixture is untracked: ' + path)
  assert.ok(paths.includes(path), 'Required source preview fixture is outside release policy: ' + path)
}

paths.sort()
if (!fromCheckout) assert.deepEqual(paths, [...scope].sort(), 'Source inventory does not match files on disk')
const root = 'Spriteforge-' + pkg.version
const entries = {}
const stamp = (data, isBin = false) => [
  data,
  // DOS timestamps are local wall-clock values (not UTC offsets).
  { mtime: new Date(2020, 0, 1), os: 3, attrs: (isBin ? 0o100755 : 0o100644) << 16 },
]
let unpackedBytes = 0
for (const path of paths) {
  assert.ok(scope.has(path), 'Untracked release path: ' + path)
  const segments = path.split('/')
  for (let i = 1; i < segments.length; i++)
    assert.ok(lstatSync(segments.slice(0,i).join('/')).isDirectory(), 'Unsafe release parent: ' + path)
  const stat = lstatSync(path)
  assert.ok(stat.isFile(), path)
  unpackedBytes += stat.size
  assert.ok(unpackedBytes <= sourcePreviewLimits.unpackedBytes, 'Source preview exceeds unpacked byte budget')
  entries[root + '/' + path] = stamp(readFileSync(path), Object.values(pkg.bin).includes(path))
}
entries[root + '/' + inventory] = stamp(Buffer.from(JSON.stringify(makeSourceInventory(paths),null,2) + '\n'))
assert.ok(unpackedBytes + entries[root + '/' + inventory][0].length <= sourcePreviewLimits.unpackedBytes, 'Source preview exceeds unpacked byte budget')
const bytes = zipSync(entries)
assert.ok(bytes.length <= sourcePreviewLimits.archiveBytes, 'Source preview exceeds compressed byte budget')
const files = unzipSync(bytes)
for (const [name, [data]] of Object.entries(entries)) assert.ok(data.equals(files[name]), name)
const name = root + '-source.zip'
const hash = createHash('sha256').update(bytes).digest('hex')
mkdirSync('output/release', { recursive: true })
writeFileSync('output/release/' + name, bytes)
writeFileSync('output/release/' + name + '.sha256', hash + '  ' + name + '\n')
console.log(name, Object.keys(entries).length + ' files', hash)
