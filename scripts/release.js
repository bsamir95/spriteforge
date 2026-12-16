import { readFileSync, mkdirSync, readdirSync, lstatSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync, unzipSync } from 'fflate'
import assert from 'node:assert/strict'
import pkg from '../package.json' with { type: 'json' }

// Package only project sources. Never walk the database, output or dependency trees.
const paths = [
  '.gitattributes',
  '.gitignore',
  '.github/workflows/ci.yml',
  'LICENSE',
  'README.md',
  'CONTRIBUTING.md',
  'package-lock.json',
  'package.json',
  'server.js',
  'cli.js',
  'mcp.js',
  'sdk.js',
  'sdk.d.ts',
  'public/spriteforge.svg',
  'public/touch-icon.png',
  'docs/images/banner.png',
  'sample/PROMPTS.md',
  'sample/cottage.png',
  'sample/woodland.png',
]
for (const [dir, pattern] of Object.entries({
  core: /^[\w-]+\.js$/,
  public: /^[\w-]+\.(?:css|html|js)$/,
  scripts: /^[\w-]+\.js$/,
  tests: /^[\w-]+\.test\.js$/,
  docs: /^[\w.-]+\.md$/,
  'docs/images': /^(?:compare|editor|guide|settings|styles)\.png$/,
})) {
  assert.ok(lstatSync(dir).isDirectory(), dir)
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && pattern.test(entry.name)) paths.push(dir + '/' + entry.name)
  }
}
const root = 'Spriteforge-' + pkg.version
const entries = {}
for (const path of paths.sort()) {
  assert.ok(lstatSync(path).isFile(), path)
  const isBin = Object.values(pkg.bin).includes(path)
  entries[root + '/' + path] = [
    readFileSync(path),
    { mtime: new Date(2020, 0, 1), os: 3, attrs: (isBin ? 0o100755 : 0o100644) << 16 },
  ]
}
const bytes = zipSync(entries)
const files = unzipSync(bytes)
for (const [name, [data]] of Object.entries(entries)) assert.ok(data.equals(files[name]), name)
const name = root + '-source.zip'
const hash = createHash('sha256').update(bytes).digest('hex')
mkdirSync('output/release', { recursive: true })
writeFileSync('output/release/' + name, bytes)
writeFileSync('output/release/' + name + '.sha256', hash + '  ' + name + '\n')
console.log(name, paths.length + ' files', hash)
