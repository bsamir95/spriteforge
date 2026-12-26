// Verify the reviewed native vendor source bytes against exact package-lock
// dependencies. --write regenerates from those same versions, never from an
// unreviewed newer release. No network calls or minification are needed.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const pins = Object.freeze([
  {
    name: 'lucide',
    version: '1.92.0',
    integrity: 'sha512-lrFI7fHp0kN2wwk2OUDIwNtXPT66m0skFX1f6HIfof6VoiVFad+Hg7cjykkZxg9NSx9kSdn9ekK9WxORXWJ9bA==',
    files: [
      ['dist/umd/lucide.min.js', 'lucide.min.js', '29856d7121d43d074cbf90a4f555bbf5a35b968792ee9f40d0070ee0414f26b8'],
      ['LICENSE', 'LICENSE.md', 'b495047bd93a9b06913511076f504daba17d5bbeb3e0650f3bb53a4220329c57'],
    ],
  },
  {
    name: 'phaser',
    version: '4.0.0',
    integrity: 'sha512-f9oYpu3/UymB5JJDZRqOsNQm5FkMMC7u8eL8yQuqGAa54wTbgE2QbTOn70vgvlOVuYeQcw2mOQ52PpJHBSBkfQ==',
    files: [
      ['dist/phaser.min.js', 'phaser.min.js', '84f08d1161b9b0adde36dd8bc89343eada10f57a90c0615ef9a1ffedb1c9be0b'],
      ['LICENSE.md', 'LICENSE.md', 'd59c20a9deb5dc240614b428dce5246ae561d15efeeebea0e069d73f0a78fbff'],
    ],
  },
])
export const vendorFiles = Object.freeze(pins.flatMap(pin => pin.files.map(([, file, sha256]) =>
  Object.freeze({path: 'core/vendor/' + pin.name + '/' + file, sha256}))))
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

export function verifyVendorRuntime({ write = false } = {}) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
  const sources = []
  for (const { name, version, integrity, files } of pins) {
    for (const declaration of [pkg, lock.packages['']]) {
      assert.equal(declaration.dependencies[name], undefined, 'Unneeded runtime dependency: ' + name)
      assert.equal(declaration.devDependencies[name], version, 'Non-pinned vendor dependency: ' + name)
    }
    const entry = lock.packages['node_modules/' + name]
    assert.equal(entry.version, version)
    assert.equal(entry.integrity, integrity)
    assert.equal(entry.resolved, 'https://registry.npmjs.org/' + name + '/-/' + name + '-' + version + '.tgz')
    assert.equal(entry.dev, true)
    const upstreamRoot = dirname(require.resolve(name + '/package.json'))
    assert.equal(JSON.parse(readFileSync(join(upstreamRoot, 'package.json'), 'utf8')).version, version)
    for (const [source, target, hash] of files) {
      const path = join(root, 'core', 'vendor', name, target)
      const bytes = readFileSync(join(upstreamRoot, source))
      assert.equal(sha256(bytes), hash, 'Unexpected upstream distribution bytes: ' + name + '/' + source)
      sources.push({path, bytes, hash})
    }
  }
  // Validate all sources before changing any vendor file.
  for (const {path, bytes, hash} of sources) {
    if (write) {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, bytes)
    }
    assert.equal(sha256(readFileSync(path)), hash, 'Vendor bytes differ: ' + path)
    assert.deepEqual(readFileSync(path), bytes)
  }
  return vendorFiles
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  assert.ok(process.argv.length === 2 || process.argv.length === 3 && process.argv[2] === '--write', 'Use vendor-runtime.js [--write]')
  const files = verifyVendorRuntime({ write: process.argv[2] === '--write' })
  console.log('PASS: ' + files.length + ' original vendor files, versions, licenses and lockfile integrity.')
}
