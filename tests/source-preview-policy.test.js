import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { makeSourceInventory, sourcePreviewSamples, sourcePreviewTests, validateSourceInventory } from '../scripts/source-preview-policy.js'

const paths = [...sourcePreviewSamples, ...sourcePreviewTests].sort()

test('curated source preview lists only reviewed sample paths and honest bundled test scope', () => {
  const inventory = makeSourceInventory(paths)
  assert.equal(inventory.fullRegression, false)
  assert.equal(inventory.testCommand, 'npm run test:source')
  assert.deepEqual([...validateSourceInventory(inventory)], paths)
  for (const path of paths) assert.ok(existsSync(new URL('../' + path, import.meta.url)), path)
  const extracted = new URL('../SOURCE-FILES.json', import.meta.url)
  if (existsSync(extracted)) validateSourceInventory(JSON.parse(readFileSync(extracted)))
})

test('source inventory refuses unreviewed assets, omitted required fixtures, duplicate or unsafe paths, and full-suite claims', () => {
  const cases = [
    () => makeSourceInventory([...paths, 'sample/research/raw-data.png'].sort()),
    () => makeSourceInventory([...paths, 'sample/additional.spriteforge'].sort()),
    () => makeSourceInventory([...paths, 'sample/source-archive.zip'].sort()),
    () => makeSourceInventory(paths.filter(path => path !== sourcePreviewSamples[0])),
    () => makeSourceInventory(paths.filter(path => path !== sourcePreviewTests[0])),
    () => makeSourceInventory([...paths, paths[0]].sort()),
    () => makeSourceInventory([...paths, 'docs/../private.txt'].sort()),
    () => validateSourceInventory({ ...makeSourceInventory(paths), fullRegression: true }),
    () => validateSourceInventory({ ...makeSourceInventory(paths), tests: [] }),
  ]
  for (const attempt of cases) assert.throws(attempt)
})

test('full-suite guard does not substitute reduced tests and leaves full Git checkout command intact', () => {
  const directory = mkdtempSync(join(tmpdir(), 'spriteforge-source-scope-'))
  const script = fileURLToPath(new URL('../scripts/check-full-test-scope.js', import.meta.url))
  const run = () => spawnSync(process.execPath, [script], { cwd:directory, encoding:'utf8' })
  try {
    assert.equal(run().status, 0)
    writeFileSync(join(directory, 'SOURCE-FILES.json'), JSON.stringify(makeSourceInventory(paths)))
    const preview = run()
    assert.equal(preview.status, 1)
    assert.match(preview.stderr, /npm run test:source.*full Git checkout/)
    mkdirSync(join(directory, '.git'))
    assert.equal(run().status, 0)
  } finally { rmSync(directory, { recursive:true, force:true }) }
})
